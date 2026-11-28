# SalonBook API

Express and TypeScript API for the SalonBook appointment platform. It uses the same MongoDB database as the Next.js Better Auth app. Authentication is issued by Better Auth's JWT plugin and verified by this API against the auth server's public JWKS; protected requests also check the live user and session records so blocked, expired, and revoked sessions are denied.

## Requirements

- Node.js 20+
- MongoDB reachable by the server
- The SalonBook client with Better Auth JWT plugin enabled
- Stripe credentials for checkout and webhooks
- ImgBB API key for service image uploads

## Setup

```bash
npm install
Copy-Item .env.example .env
# Set MONGODB_URI in .env before starting the API
npm run dev
```

By default, the API listens on `http://localhost:5000`. The health check is `GET /api/health`.
The readiness endpoint `GET /api/ready` returns HTTP 503 until MongoDB is connected.

On startup, the API creates the declared indexes for the `services`, `appointments`, and `transactions` collections. Seed six sample active services into an empty database with:

```bash
npm run db:seed:services
```

The seed is safe to rerun: existing matching services are left unchanged. To create/check the indexes separately, run `npm run db:indexes`.

## Environment variables

Set these in `.env` locally and in the server deployment environment. Never commit actual credentials.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `PORT` | HTTP port (default `5000`) |
| `CLIENT_URL` | Exact client origin allowed by CORS and used for Stripe return URLs |
| `SERVER_URL` | Public base URL of this Express API |
| `BETTER_AUTH_URL` | Next.js app origin hosting Better Auth and its `/api/auth/jwks` endpoint (local default `http://localhost:3000`, not the Express port) |
| `MONGODB_URI` | **Required.** MongoDB connection string shared with Better Auth; no local default is used |
| `MONGODB_DB` | Database name shared with the Next.js Better Auth app (default `salonbook`) |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `IMGBB_API_KEY` | ImgBB image upload API key |
| `BOOTSTRAP_ADMIN_EMAIL` | Existing user email used only by the admin seed command |

Configure Better Auth in the Next.js app with the same `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `MONGODB_URI`, and `MONGODB_DB`. `BETTER_AUTH_URL` must be the Next.js origin because that app serves `/api/auth/jwks`; the Express API does not host Better Auth. The Express server does not need `BETTER_AUTH_SECRET` or a separate `JWT_SECRET`; it verifies Better Auth JWTs with the public JWKS endpoint.
Put `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` in the client environment and `STRIPE_SECRET_KEY` plus `STRIPE_WEBHOOK_SECRET` only in the server environment. The current payment flow uses hosted Stripe Checkout, so the client-side publishable key is not required by the existing checkout implementation.

## Create the first admin

First register the intended admin account through the normal sign-up screen. Then set `BOOTSTRAP_ADMIN_EMAIL` to that account's email in the server environment and run:

```bash
npm run seed:admin
```

This command changes the role of an existing account. Public sign-up never accepts an admin role.

## API overview

All responses are JSON. Protected endpoints require `Authorization: Bearer <Better Auth JWT>`. Get a token from the client using `authClient.token()`. Roles are loaded from the database for every request.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/services` | Public | Active service list; supports `q`, `category`, `sort=price_asc|price_desc`, `page`, `limit` |
| `GET` | `/api/services/:id` | Public | Active service details |
| `GET` | `/api/services/admin` | Admin | All services, including inactive |
| `POST` | `/api/services` | Admin | Create a service |
| `PATCH` | `/api/services/:id` | Admin | Update a service or its active status |
| `DELETE` | `/api/services/:id` | Admin | Delete a service |
| `POST` | `/api/uploads/images` | Admin | Upload an image to ImgBB (`multipart/form-data`, field `image`) |
| `GET` | `/api/appointments` | Customer | List the signed-in customer's appointments |
| `POST` | `/api/appointments` | Customer | Request an appointment |
| `GET` | `/api/appointments/availability?serviceId=…&appointmentDate=YYYY-MM-DD` | Customer | List open predefined time slots |
| `GET` | `/api/appointments/:id` | Owner customer | Read own appointment |
| `PATCH` | `/api/appointments/:id/cancel` | Owner customer | Cancel a pending appointment |
| `GET` | `/api/appointments/admin/all` | Admin | List appointments with customer info |
| `PATCH` | `/api/appointments/admin/:id/status` | Admin | Confirm a pending appointment or cancel a pending/confirmed one |
| `GET` | `/api/users/me` | Signed in | Read own profile |
| `PATCH` | `/api/users/me` | Signed in | Update permitted profile fields |
| `GET` | `/api/users` | Admin | Search and list customers |
| `PATCH` | `/api/users/:id/block` | Admin | Block or unblock a customer |
| `GET` | `/api/users/admin/dashboard` | Admin | Dashboard counts and successful payment totals |
| `GET` | `/api/users/admin/transactions` | Admin | Paginated transactions |
| `POST` | `/api/payments/checkout/:appointmentId` | Owner customer | Create/reuse Stripe Checkout for a confirmed unpaid appointment |
| `POST` | `/api/payments/webhook` | Stripe signature | Verify Stripe events and update payment records |

The Stripe webhook endpoint must receive the unmodified request body. Configure Stripe to send Checkout events to `/api/payments/webhook`. Only a signature-verified event with a matching appointment, amount, currency, and Checkout session can mark an appointment paid.

## Scripts

```bash
npm run dev       # Development server with reload
npm run typecheck # TypeScript check
npm run lint      # ESLint
npm test          # Tests
npm run build     # Compile to dist
npm start         # Run compiled server
```
