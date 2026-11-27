import type { ErrorRequestHandler, RequestHandler } from "express"
import { ZodError } from "zod"
import { ApiError } from "../errors/api-error.js"

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.path} was not found.`))
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  void _next
  void _next
  if (error instanceof ZodError) {
    res.status(400).json({ message: "Request validation failed.", issues: error.issues })
    return
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message })
    return
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    res.status(409).json({ message: "A conflicting record already exists." })
    return
  }

  console.error("Unhandled API error:", error)
  res.status(500).json({ message: "An unexpected server error occurred." })
}
