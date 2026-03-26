import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

vi.mock('leaflet', () => ({
  default: {
    icon: () => ({}),
  },
}))

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, className }) => <div data-testid="route-map" className={className}>{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }) => <div>{children}</div>,
  Popup: ({ children }) => <div>{children}</div>,
  Polyline: () => null,
  useMap: () => ({
    setView: vi.fn(),
    fitBounds: vi.fn(),
  }),
}))

import App from './App'

describe('App', () => {
  it('shows route dashboard lock message before login', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /route dashboard/i }))

    expect(screen.getByText(/route dashboard locked/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /go to auth dashboard/i })).toBeInTheDocument()
  })

  it('submits register form successfully', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        userId: 10,
        name: 'Sahasra',
        email: 'sahasri479@gmail.com',
        message: 'Registered successfully.',
      }),
    })

    render(<App />)

    await user.click(screen.getByRole('button', { name: /register/i }))
    await user.type(screen.getByPlaceholderText(/enter your name/i), 'Sahasra')
    await user.type(screen.getByPlaceholderText(/you@example.com/i), 'sahasri479@gmail.com')
    await user.type(screen.getByPlaceholderText(/at least 6 characters/i), 'mypassword')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({ method: 'POST' }),
      )
    })

    expect(await screen.findByText(/registered successfully/i)).toBeInTheDocument()
  })

  it('loads history and expands a history map', async () => {
    localStorage.setItem('traffic_user', JSON.stringify({ userId: 5, name: 'User', email: 'user@example.com' }))
    const user = userEvent.setup()

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ([
        {
          routeId: 101,
          source: 'Warangal',
          destination: 'Hyderabad',
          distanceKm: 150.85,
          durationMinutes: 126.67,
          weatherSummary: 'Partly cloudy',
          temperatureC: 25,
          geometry: [[78.15, 17.98], [78.48, 17.38]],
          createdAt: '2026-03-25T21:14:44',
        },
      ]),
    })

    render(<App />)

    await user.click(screen.getByRole('button', { name: /refresh/i }))

    expect(await screen.findByText(/warangal to hyderabad/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /show map/i }))

    expect(screen.getByRole('button', { name: /hide map/i })).toBeInTheDocument()
    expect(screen.getAllByTestId('route-map').length).toBeGreaterThan(0)
  })
})
