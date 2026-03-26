# Traffic Frontend

Frontend is a React + Vite app.

## Local development

Install dependencies and run dev server:

```bash
npm ci
npm run dev
```

By default, API requests use `/api`, and Vite dev proxy forwards to `http://localhost:8080`.

## Production API configuration

This app reads API base from `VITE_API_BASE`.

- Development default: `/api`
- Vercel production: set `VITE_API_BASE` to your deployed backend URL ending with `/api`

Example:

```env
VITE_API_BASE=https://your-backend-domain.com/api
```

You can copy values from `.env.example`.

## Vercel deployment setup

This folder includes `vercel.json` configured for Vite build output and SPA routing fallback.

In Vercel project settings:

1. Root Directory: `client`
2. Build Command: `npm run build`
3. Output Directory: `dist`
4. Environment Variable: `VITE_API_BASE=https://your-backend-domain.com/api`

After this, deploy using Vercel dashboard or `vercel --prod`.

## Build and preview

```bash
npm run build
npm run preview
```
