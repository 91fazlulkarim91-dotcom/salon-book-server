import "dotenv/config"
import { z } from "zod"

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  SERVER_URL: z.string().url().default("http://localhost:5000"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.preprocess(
    (value) => typeof value === "string" ? value : "",
    z.string().min(1, "Set MONGODB_URI in the server .env file."),
  ),
  MONGODB_DB: z.string().min(1).default("salonbook"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  IMGBB_API_KEY: z.string().optional(),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("; ")
  throw new Error(`Invalid server environment: ${issues}`)
}

export const env = parsed.data
