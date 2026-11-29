import cors from "cors"
import express from "express"
import { rateLimit } from "express-rate-limit"
import { default as helmet } from "helmet"
import { env } from "./config/env.js"
import { isDatabaseReady } from "./config/database.js"
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js"
import { appointmentsRouter } from "./routes/appointments.js"
import { paymentsRouter, stripeWebhookHandler } from "./routes/payments.js"
import { servicesRouter } from "./routes/services.js"
import { uploadsRouter } from "./routes/uploads.js"
import { usersRouter } from "./routes/users.js"

export const app = express()

app.disable("x-powered-by")
app.use(helmet())
app.use(cors({
  origin: env.CLIENT_URL,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "Stripe-Signature"],
}))
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
}))

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" })
})

app.get("/api/ready", (_req, res) => {
  const ready = isDatabaseReady()
  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",
    database: ready ? "connected" : "disconnected",
  })
})

app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json", limit: "2mb" }),
  stripeWebhookHandler,
)

app.use(express.json({ limit: "1mb" }))
app.use("/api/services", servicesRouter)
app.use("/api/appointments", appointmentsRouter)
app.use("/api/users", usersRouter)
app.use("/api/payments", paymentsRouter)
app.use("/api/uploads", uploadsRouter)
app.use(notFoundHandler)
app.use(errorHandler)
