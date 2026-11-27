import mongoose from "mongoose"
import { ApiError } from "../errors/api-error.js"

export function parseObjectId(value: string | string[] | undefined, label: string) {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw new ApiError(400, `Invalid ${label} ID.`)
  }
  return new mongoose.Types.ObjectId(value)
}
