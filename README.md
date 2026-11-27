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
npm run dev
```

By default, the API listens on `http://localhost:4000`. The health check is `GET /api/health`.

## Environment variables

Set these in `.env` locally and in the server deployment environment. Never commit actual credentials.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `PORT` | HTTP port (default `4000`) |
| `CLIENT_ORIGIN` | Exact client origin allowed by CORS |
| `BETTER_AUTH_URL` | Origin of the Next.js app hosting Better Auth and its `/api/auth/jwks` endpoint |
| `MONGODB_URI` | MongoDB connection string shared with Better Auth |
| `MONGODB_DB_NAME` | Database name (default `salonbookdb`) |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `IMGBB_API_KEY` | ImgBB image upload API key |
| `BOOTSTRAP_ADMIN_EMAIL` | Existing user email used only by the admin seed command |

Configure Better Auth in the client with the same `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, and `MONGODB_URI`. The server does not need the Better Auth secret; it verifies JWTs using the public JWKS endpoint.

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
