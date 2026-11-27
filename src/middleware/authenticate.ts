import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose"
import type { RequestHandler } from "express"
import { env } from "../config/env.js"
import { ApiError } from "../errors/api-error.js"
import type { AuthenticatedUser, UserRole } from "../types/auth.js"
import { getDatabase, type AuthUserRecord } from "../models/AuthUser.js"

const authOrigin = env.BETTER_AUTH_URL.replace(/\/+$/, "")
const jwks = createRemoteJWKSet(new URL(`${authOrigin}/api/auth/jwks`))

interface SalonBookToken extends JWTPayload {
  sessionId?: string
}

interface BetterAuthSession {
  userId: string
  expiresAt: Date
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.header("authorization")
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i)
    const token = match?.[1]
    if (!token) throw new ApiError(401, "A valid Bearer token is required.")

    const { payload } = await jwtVerify<SalonBookToken>(token, jwks, {
      issuer: authOrigin,
      audience: authOrigin,
      algorithms: ["EdDSA"],
    })
    const userId = payload.sub
    const sessionId = typeof payload.sessionId === "string" ? payload.sessionId : undefined
    if (!userId || !sessionId) {
      throw new ApiError(401, "The access token is missing required claims.")
    }

    const database = getDatabase()

    const [user, session] = await Promise.all([
      database.collection<AuthUserRecord>("user").findOne({ _id: userId }),
      database.collection<BetterAuthSession & { _id: string }>("session").findOne({
        _id: sessionId,
        userId,
        expiresAt: { $gt: new Date() },
      }),
    ])
    if (!user || !session) throw new ApiError(401, "Your session is no longer valid.")
    if (user.banned) throw new ApiError(403, "This account is blocked.")

    req.authUser = {
      id: userId,
      email: user.email,
      name: user.name,
      role: (user.role ?? "user") as UserRole,
      isBlocked: false,
      sessionId,
    } satisfies AuthenticatedUser
    next()
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(401, "The access token is invalid or expired."))
  }
}

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.authUser) return next(new ApiError(401, "Authentication is required."))
    if (!roles.includes(req.authUser.role)) {
      return next(new ApiError(403, "You do not have permission to perform this action."))
    }
    next()
  }
}
