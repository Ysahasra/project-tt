import { useMemo, useEffect, useState } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

const USER_STORAGE_KEY = 'traffic_user'
const PASSWORD_MIN_LENGTH = 6

const defaultMarkerIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
})

function parseRouteCoordinates(geometry) {
  if (!Array.isArray(geometry)) {
    return []
  }

  return geometry
    .filter((point) => Array.isArray(point) && point.length === 2)
    .map(([lon, lat]) => [lat, lon])
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon))
}

function FitRouteBounds({ coordinates }) {
  const map = useMap()

  useEffect(() => {
    if (!coordinates.length) {
      return
    }

    if (coordinates.length === 1) {
      map.setView(coordinates[0], 12)
      return
    }

    map.fitBounds(coordinates, { padding: [30, 30] })
  }, [coordinates, map])

  return null
}

function RouteMap({ route, className }) {
  const routeCoordinates = useMemo(() => parseRouteCoordinates(route?.geometry), [route?.geometry])
  const sourcePoint = routeCoordinates[0] ?? null
  const destinationPoint = routeCoordinates.length > 1 ? routeCoordinates[routeCoordinates.length - 1] : sourcePoint

  if (!routeCoordinates.length || !sourcePoint) {
    return <p className="muted">Map unavailable for this route.</p>
  }

  return (
    <div className="map-panel">
      <MapContainer
        center={sourcePoint}
        zoom={11}
        scrollWheelZoom={true}
        className={className}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRouteBounds coordinates={routeCoordinates} />
        <Polyline positions={routeCoordinates} pathOptions={{ color: '#0d6efd', weight: 5 }} />
        {sourcePoint ? (
          <Marker position={sourcePoint} icon={defaultMarkerIcon}>
            <Popup>{route.source}</Popup>
          </Marker>
        ) : null}
        {destinationPoint ? (
          <Marker position={destinationPoint} icon={defaultMarkerIcon}>
            <Popup>{route.destination}</Popup>
          </Marker>
        ) : null}
      </MapContainer>
    </div>
  )
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function formatDurationMinutes(value) {
  const totalMinutes = Math.max(0, Math.round(Number(value) || 0))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) {
    return `${minutes} min`
  }

  if (minutes === 0) {
    return `${hours} hr`
  }

  return `${hours} hr ${minutes} min`
}

function safeParseJson(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

async function parseError(response) {
  try {
    const body = await response.json()
    if (body?.message) return body.message
    if (body?.error) return body.error
  } catch {
    // fall through to text parser
  }

  try {
    const text = await response.text()
    return text || `Request failed with status ${response.status}`
  } catch {
    return `Request failed with status ${response.status}`
  }
}

function App() {
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [routeForm, setRouteForm] = useState({ source: '', destination: '' })
  const [history, setHistory] = useState([])
  const [expandedHistoryRouteId, setExpandedHistoryRouteId] = useState(null)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const [isPlanning, setIsPlanning] = useState(false)
  const [isHistoryLoading, setIsHistoryLoading] = useState(false)

  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? safeParseJson(raw) : null
  })

  const [activeDashboard, setActiveDashboard] = useState(() => {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? 'overview' : 'auth'
  })

  const authValidation = useMemo(() => {
    const name = authForm.name.trim()
    const email = authForm.email.trim()
    const password = authForm.password
    const issues = {
      name: '',
      email: '',
      password: '',
      form: '',
    }

    if (authMode === 'register' && !name) {
      issues.name = 'Name is required to create an account.'
    }

    if (!email) {
      issues.email = 'Email is required.'
    } else if (!isValidEmail(email)) {
      issues.email = 'Enter a valid email address (example: you@example.com).'
    }

    if (!password) {
      issues.password = `Password is required (min ${PASSWORD_MIN_LENGTH} characters).`
    } else if (password.length < PASSWORD_MIN_LENGTH) {
      issues.password = `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
    }

    issues.form = issues.name || issues.email || issues.password

    return {
      ...issues,
      canSubmit: !issues.form,
    }
  }, [authForm, authMode])

  const routeValidation = useMemo(() => {
    const source = routeForm.source.trim()
    const destination = routeForm.destination.trim()
    let form = ''

    if (!user?.userId) {
      form = 'Login or register first to plan a route.'
    } else if (!source || !destination) {
      form = 'Enter both source and destination.'
    } else if (source.toLowerCase() === destination.toLowerCase()) {
      form = 'Source and destination cannot be the same.'
    }

    return {
      form,
      canSubmit: !form,
    }
  }, [routeForm, user])

  const canSubmitAuth = authValidation.canSubmit

  const canPlan = routeValidation.canSubmit

  const showToast = (type, message) => {
    setToast({
      type,
      message,
      id: Date.now(),
    })
  }

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  const setSuccess = (message) => {
    showToast('ok', message)
  }

  const setFailure = (message) => {
    showToast('error', message)
  }

  const persistUser = (nextUser) => {
    setUser(nextUser)
    setActiveDashboard('overview')
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
  }

  const clearUser = () => {
    setUser(null)
    setActiveDashboard('auth')
    setHistory([])
    setExpandedHistoryRouteId(null)
    localStorage.removeItem(USER_STORAGE_KEY)
  }

  const updateAuthField = (event) => {
    const { name, value } = event.target
    setAuthForm((current) => ({ ...current, [name]: value }))
  }

  const updateRouteField = (event) => {
    const { name, value } = event.target
    setRouteForm((current) => ({ ...current, [name]: value }))
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    if (!canSubmitAuth) return

    const endpoint = authMode === 'register' ? 'register' : 'login'
    const payload = {
      email: authForm.email.trim(),
      password: authForm.password,
      ...(authMode === 'register' ? { name: authForm.name.trim() } : {}),
    }

    setBusy(true)

    try {
      const response = await fetch(`${API_BASE}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        throw new Error(await parseError(response))
      }

      const auth = await response.json()
      persistUser(auth)
      setSuccess(auth.message || `${authMode === 'register' ? 'Registered' : 'Logged in'} successfully.`)
      setAuthForm((current) => ({ ...current, password: '' }))
    } catch (error) {
      setFailure(error.message || 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const planRoute = async (event) => {
    event.preventDefault()
    if (!canPlan) return

    setBusy(true)
    setIsPlanning(true)

    try {
      const response = await fetch(`${API_BASE}/routes/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.userId,
          source: routeForm.source.trim(),
          destination: routeForm.destination.trim(),
        }),
      })

      if (!response.ok) {
        const serverError = await parseError(response)

        if (response.status === 400 && /user not found|session|invalid user/i.test(serverError)) {
          clearUser()
          setFailure('Session expired. Please login again.')
          return
        }

        throw new Error(serverError)
      }

      const route = await response.json()
      setHistory((current) => [route, ...current])
      await fetchHistory(user.userId, false)
      setSuccess('Route planned and stored successfully.')
    } catch (error) {
      setFailure(error.message || 'Unable to plan route.')
    } finally {
      setBusy(false)
      setIsPlanning(false)
    }
  }

  const fetchHistory = async (userId, notify = true) => {
    if (!userId) return

    try {
      const response = await fetch(`${API_BASE}/routes/history/${userId}`)
      if (!response.ok) {
        const serverError = await parseError(response)

        if (response.status === 400 && /user not found|session|invalid user/i.test(serverError)) {
          clearUser()
          setFailure('Session expired. Please login again.')
          return
        }

        throw new Error(serverError)
      }

      const items = await response.json()
      setHistory(Array.isArray(items) ? items : [])
      setExpandedHistoryRouteId(null)
      if (notify) {
        setSuccess('History refreshed.')
      }
    } catch (error) {
      setFailure(error.message || 'Unable to load history.')
    }
  }

  const loadHistory = async () => {
    if (!user?.userId) return

    setBusy(true)
    setIsHistoryLoading(true)
    try {
      await fetchHistory(user.userId, true)
    } finally {
      setBusy(false)
      setIsHistoryLoading(false)
    }
  }

  const routePreview = history[0]
  const totalTrips = history.length
  const totalDistance = useMemo(
    () => history.reduce((sum, item) => sum + (Number(item.distanceKm) || 0), 0),
    [history],
  )
  const averageDuration = useMemo(
    () => (history.length ? history.reduce((sum, item) => sum + (Number(item.durationMinutes) || 0), 0) / history.length : 0),
    [history],
  )

  const toggleHistoryMap = (routeId) => {
    setExpandedHistoryRouteId((current) => (current === routeId ? null : routeId))
  }

  const dashboardItems = [
    { key: 'overview', label: 'Overview' },
    { key: 'auth', label: 'Auth Dashboard' },
    { key: 'planner', label: 'Route Planner' },
    { key: 'history', label: 'History Dashboard' },
  ]

  const plannerLocked = !user

  const renderAuthDashboard = () => (
    <section className="grid auth-grid">
      <article className="card">
      <h2>Account</h2>
      <div className="switch-row">
        <button
          type="button"
          className={authMode === 'login' ? 'active' : ''}
          onClick={() => setAuthMode('login')}
        >
          Login
        </button>
        <button
          type="button"
          className={authMode === 'register' ? 'active' : ''}
          onClick={() => setAuthMode('register')}
        >
          Register
        </button>
      </div>

      <form onSubmit={submitAuth} className="form-stack">
        {authMode === 'register' ? (
          <label>
            Name
            <input
              name="name"
              value={authForm.name}
              onChange={updateAuthField}
              placeholder="Enter your name"
            />
            {authValidation.name ? <small className="field-hint error">{authValidation.name}</small> : null}
          </label>
        ) : null}

        <label>
          Email
          <input
            name="email"
            type="email"
            value={authForm.email}
            onChange={updateAuthField}
            placeholder="you@example.com"
          />
          {authValidation.email ? <small className="field-hint error">{authValidation.email}</small> : null}
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            value={authForm.password}
            onChange={updateAuthField}
            placeholder="At least 6 characters"
          />
          {authValidation.password ? <small className="field-hint error">{authValidation.password}</small> : null}
        </label>

        <button type="submit" disabled={!canSubmitAuth || busy}>
          {busy ? 'Please wait...' : authMode === 'register' ? 'Create account' : 'Login'}
        </button>
        {!busy && !canSubmitAuth ? <small className="field-hint">{authValidation.form}</small> : null}
      </form>
      </article>
      <article className="card auth-info-card">
        <h2>Welcome</h2>
        <p className="muted">Use this dashboard for login and registration.</p>
        <p className="muted">After successful login, use the Route Planner and History dashboards.</p>
      </article>
    </section>
  )

  const renderPlannerDashboard = () => {
    if (plannerLocked) {
      return (
        <section className="grid">
          <article className="card card-wide">
            <h2>Route Planner Locked</h2>
            <p className="muted">Please login first from the Auth Dashboard.</p>
            <button type="button" onClick={() => setActiveDashboard('auth')}>Go to Auth Dashboard</button>
          </article>
        </section>
      )
    }

    return (
      <section className="grid">
        <article className="card card-wide">
          <h2>Plan Route</h2>
          <form onSubmit={planRoute} className="form-stack">
            <label>
              Source
              <input
                name="source"
                value={routeForm.source}
                onChange={updateRouteField}
                placeholder="e.g., Chennai"
              />
            </label>

            <label>
              Destination
              <input
                name="destination"
                value={routeForm.destination}
                onChange={updateRouteField}
                placeholder="e.g., Bangalore"
              />
            </label>

            <button type="submit" disabled={!canPlan || busy}>Plan best route</button>
            {!busy && !canPlan ? <small className="field-hint">{routeValidation.form}</small> : null}
          </form>

          {routePreview ? (
            <div className="preview">
              <h3>Latest route</h3>
              <p><strong>{routePreview.source}</strong> to <strong>{routePreview.destination}</strong></p>
              <p>{routePreview.distanceKm} km • {formatDurationMinutes(routePreview.durationMinutes)}</p>
              <p>{routePreview.weatherSummary}, {routePreview.temperatureC} C</p>
              <RouteMap route={routePreview} className="route-map" />
            </div>
          ) : isPlanning ? (
            <div className="preview skeleton-wrap">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-map" />
            </div>
          ) : (
            <p className="muted">No route planned yet.</p>
          )}
        </article>
      </section>
    )
  }

  const renderHistoryDashboard = () => {
    if (plannerLocked) {
      return (
        <section className="grid">
          <article className="card card-wide">
            <h2>History Dashboard Locked</h2>
            <p className="muted">Please login first to view saved routes.</p>
            <button type="button" onClick={() => setActiveDashboard('auth')}>Go to Auth Dashboard</button>
          </article>
        </section>
      )
    }

    return (
      <section className="grid">
        <article className="card card-wide">
          <div className="history-head">
            <h2>History</h2>
            <button type="button" onClick={loadHistory} disabled={!user || busy}>Refresh</button>
          </div>

          {history.length === 0 ? (
            isHistoryLoading ? (
              <div className="skeleton-wrap">
                <div className="skeleton skeleton-card" />
                <div className="skeleton skeleton-card" />
              </div>
            ) : (
              <p className="muted">No saved route plans for this account.</p>
            )
          ) : (
            <ul className="history-list">
              {history.map((item) => (
                <li key={`${item.routeId}-${item.createdAt}`}>
                  <div className="history-title">{item.source} to {item.destination}</div>
                  <div className="history-meta">
                    {item.distanceKm} km • {formatDurationMinutes(item.durationMinutes)} • {item.weatherSummary} • {item.temperatureC} C
                  </div>
                  <div className="history-date">{new Date(item.createdAt).toLocaleString()}</div>
                  <div className="history-actions">
                    <button type="button" onClick={() => toggleHistoryMap(item.routeId)}>
                      {expandedHistoryRouteId === item.routeId ? 'Hide map' : 'Show map'}
                    </button>
                  </div>
                  {expandedHistoryRouteId === item.routeId ? (
                    <RouteMap route={item} className="route-map route-map-compact" />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    )
  }

  const renderOverviewDashboard = () => (
    <section className="grid">
      <article className="card card-wide">
        <h2>Platform Overview</h2>
        <p className="muted">Official-style control center for your traffic planning workflows.</p>
      </article>

      <article className="stat-card">
        <p className="stat-label">Signed In User</p>
        <h3>{user?.name ?? 'Guest'}</h3>
        <p className="stat-sub">{user ? user.email : 'Login to personalize routes'}</p>
      </article>

      <article className="stat-card">
        <p className="stat-label">Total Trips</p>
        <h3>{totalTrips}</h3>
        <p className="stat-sub">Saved route plans</p>
      </article>

      <article className="stat-card">
        <p className="stat-label">Distance Covered</p>
        <h3>{totalDistance.toFixed(2)} km</h3>
        <p className="stat-sub">Across all history items</p>
      </article>

      <article className="stat-card">
        <p className="stat-label">Avg Duration</p>
        <h3>{formatDurationMinutes(averageDuration)}</h3>
        <p className="stat-sub">Per planned trip</p>
      </article>

      <article className="card">
        <h2>Quick Actions</h2>
        <div className="quick-actions">
          <button type="button" onClick={() => setActiveDashboard('auth')}>Open Auth Dashboard</button>
          <button type="button" onClick={() => setActiveDashboard('planner')}>Open Route Planner</button>
          <button type="button" onClick={() => setActiveDashboard('history')}>Open History Dashboard</button>
        </div>
      </article>

      <article className="card">
        <h2>Latest Route Snapshot</h2>
        {routePreview ? (
          <div className="preview">
            <p><strong>{routePreview.source}</strong> to <strong>{routePreview.destination}</strong></p>
            <p>{routePreview.distanceKm} km • {formatDurationMinutes(routePreview.durationMinutes)}</p>
            <p>{routePreview.weatherSummary}, {routePreview.temperatureC} C</p>
          </div>
        ) : (
          <p className="muted">No recent route available yet.</p>
        )}
      </article>
    </section>
  )

  const renderActiveDashboard = () => {
    if (activeDashboard === 'auth') return renderAuthDashboard()
    if (activeDashboard === 'planner') return renderPlannerDashboard()
    if (activeDashboard === 'history') return renderHistoryDashboard()
    return renderOverviewDashboard()
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1>Traffic Route Planner</h1>
          <p>React frontend connected to Spring Boot APIs.</p>
        </div>
        <div className="user-chip">
          {user ? (
            <>
              <span>Signed in as {user.name}</span>
              <button type="button" onClick={clearUser}>Logout</button>
            </>
          ) : (
            <span>Not signed in</span>
          )}
        </div>
      </header>

      {toast ? <p className={`status toast ${toast.type === 'error' ? 'error' : 'ok'}`}>{toast.message}</p> : null}

      <section className="dashboard-layout">
        <aside className="dashboard-nav card">
          <h2>Dashboards</h2>
          <div className="dashboard-tabs dashboard-tabs-vertical">
            {dashboardItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={activeDashboard === item.key ? 'active' : ''}
                onClick={() => setActiveDashboard(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </aside>

        <div className="dashboard-content">
          {renderActiveDashboard()}
        </div>
      </section>
    </main>
  )
}

export default App
