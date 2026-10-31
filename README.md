# MyBusiProd

The first working product for a fit-first, made-to-measure denim business.

## Repository structure

```text
frontend/   Next.js storefront
backend/    Fastify API and MongoDB-backed auth/data layer
```

## Stack

- `frontend`: Next.js App Router with React and TypeScript
- `frontend`: Tailwind CSS v4 with PostCSS, Motion, and Lucide React
- `backend`: Fastify with TypeScript and Zod request validation
- `backend`: MongoDB Node.js driver with secure cookie sessions
- `backend`: bcrypt password hashing and indexed user/session collections
- The frontend fetches catalog data from the backend and falls back to local seed data while the API is offline

## Run locally

```bash
npm run install:all
```

Start the frontend in one terminal:

```bash
npm run dev:frontend
```

The storefront runs at <http://localhost:3000>. Start the API in a second terminal:

```bash
npm run dev:backend
```

The API runs at <http://localhost:4000>.

Useful API endpoints:

- `GET /health`
- `GET /api/v1/catalog`
- `GET /api/v1/catalog/fits/:slug`
- `POST /api/v1/custom-orders/quote`
- `POST /api/v1/auth/signup`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`

Create both production builds from the repository root with:

```bash
npm run build:all
```

Start the production frontend with `npm --prefix frontend run start`. Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` if the API is not running at `http://localhost:4000`.
Copy `backend/.env.example` to `backend/.env`, then add your rotated MongoDB connection string and database name before using authentication.

## Included in this version

- Responsive fit-engine workspace based on the current visual concept
- Selectable waist, thigh, rise, and length fit issues
- Straight, Relaxed, and Wide silhouette selection
- Live seat, thigh, rise, and length adjustments
- Made-to-measure quote flow with measurements and adjustment values
- Account signup/login and session handling
- Bag drawer with quantity controls

Pricing, fulfilment, payments, inventory, and production data are intentionally demo content for now. Authentication is implemented, but order persistence and checkout are still pending.
