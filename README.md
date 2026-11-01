# KORA

The storefront for KORA, a fit-first denim business with ready fits and made-to-measure options.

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
- `POST /api/v1/newsletter/signups`
- `GET /api/v1/admin/overview` (authorized administrators only)
- `PUT /api/v1/admin/products/:productId` and `PUT /api/v1/admin/discounts/:code` (authorized administrators only)
- `POST /api/v1/checkout/estimate` (signed-in customers; checkout settings required)

Create both production builds from the repository root with:

```bash
npm run build:all
```

Start the production frontend with `npm --prefix frontend run start`. Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` if the API is not running at `http://localhost:4000`.
Copy `backend/.env.example` to `backend/.env`, then add your rotated MongoDB connection string and database name before using authentication.

## Commerce setup

The launch market is India and Razorpay is the selected payment provider. The [commerce plan](COMMERCE_PLAN.md) tracks the implementation, and the [launch decisions worksheet](LAUNCH_DECISIONS.md) lists the business information still required. Payment collection, order placement and discount redemption are not yet implemented; do not use the current demo catalog for live sales.

The `/admin` page stores product, stock, supplier, quality and discount setup records in MongoDB and lists recent custom quotes. These records do not yet update the public storefront or make discounts redeemable. Sign in with the intended account, obtain its MongoDB user ID from `GET /api/v1/auth/me`, configure that ID in the API's `ADMIN_USER_IDS` environment variable, and restart the API. Multiple IDs can be separated with commas. There is no default admin account.

The bag links to an estimate page. The API calculates estimates using the configured product records and checks per-size stock. Configure the five `CHECKOUT_*` values only after confirming the flat shipping charge, coverage and tax treatment. The current calculator supports a single uniform rate for the whole bag, with a separately configurable choice of whether shipping is taxable; it must be replaced or expanded if KORA's actual tax rules differ. Estimates do not reserve stock, apply discounts, collect full addresses or create orders.

Razorpay test-mode API and signature helpers are included but are not connected to checkout or webhooks. They cannot create customer orders or confirm payments yet and reject live keys.

Custom quotes require an account and are disabled until all four `CUSTOM_FIT_*` settings in `backend/.env.example` have been confirmed and configured. Quote measurements are stored against the account in MongoDB and visible to authorized administrators; a customer quote history is still needed. Set a retention policy before launch.

Newsletter signup requests are saved as pending records in MongoDB. Email confirmation, unsubscribe handling and sending are not configured. Set `NEXT_PUBLIC_SUPPORT_EMAIL` only after the support inbox has been established and verified; Next.js public environment variables are embedded at build time.

## Included in this version

- Responsive Fit Guide workspace based on the current visual concept
- Selectable waist, thigh, rise, and length fit issues
- Straight, Relaxed, and Wide silhouette selection
- Live seat, thigh, rise, and length adjustments
- Made-to-measure quote flow with measurements and adjustment values
- Account signup/login and session handling
- Bag drawer with quantity controls

The storefront catalog and pricing remain demo content. Payment and order persistence are still pending.
