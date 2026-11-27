import { Router } from "express"
import multer from "multer"
import { z } from "zod"
import { env } from "../config/env.js"
import { ApiError } from "../errors/api-error.js"
import { asyncHandler } from "../middleware/async-handler.js"
import { authenticate, requireRole } from "../middleware/authenticate.js"

export const uploadsRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!file.mimetype.startsWith("image/")) {
      callback(new ApiError(400, "Only image files can be uploaded."))
      return
    }
    callback(null, true)
  },
})

uploadsRouter.post(
  "/images",
  authenticate,
  requireRole("admin"),
  upload.single("image"),
  asyncHandler(async (req, res) => {
    if (!env.IMGBB_API_KEY) throw new ApiError(503, "Image uploads are not configured.")
    if (!req.file) throw new ApiError(400, "Choose an image to upload.")

    const body = new FormData()
    body.set("image", req.file.buffer.toString("base64"))
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.IMGBB_API_KEY)}`, {
      method: "POST",
      body,
    })
    const result = await response.json() as { success?: boolean; data?: { url?: string }; error?: { message?: string } }
    if (!response.ok || !result.success || !result.data?.url) {
      throw new ApiError(502, result.error?.message ?? "The image hosting service rejected the upload.")
    }
    res.status(201).json({ imageUrl: z.string().url().parse(result.data.url) })
  }),
)
