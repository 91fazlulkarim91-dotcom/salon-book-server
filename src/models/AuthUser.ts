import mongoose from "mongoose"
import { ApiError } from "../errors/api-error.js"

export interface AuthUserRecord {
  _id: string
  name: string
  email: string
  image?: string | null
  phone?: string
  role?: string
  banned?: boolean
  banReason?: string
  banExpires?: Date
  createdAt?: Date
}

export function getDatabase() {
  const database = mongoose.connection.db
  if (!database) throw new ApiError(503, "The database is not connected.")
  return database
}

export function getAuthUsersCollection() {
  return getDatabase().collection<AuthUserRecord>("user")
}
