export type UserRole = "user" | "admin" | "salon" | "owner" | "professional"

export interface AuthenticatedUser {
  id: string
  email: string
  name: string
  role: UserRole
  isBlocked: boolean
  sessionId: string
}

declare module "express-serve-static-core" {
  interface Request {
    authUser?: AuthenticatedUser
  }
}
