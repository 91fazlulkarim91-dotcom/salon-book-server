import { Router } from "express"
import type { SortOrder } from "mongoose"
import { z } from "zod"
import { asyncHandler } from "../middleware/async-handler.js"
import { authenticate, requireRole } from "../middleware/authenticate.js"
import { ApiError } from "../errors/api-error.js"
import { Service } from "../models/Service.js"
import type { ServiceRecord } from "../models/Service.js"
import { serviceInputSchema, serviceUpdateSchema } from "../schemas/service.js"
import { parseObjectId } from "../utils/route-id.js"

export const servicesRouter = Router()
const adminOnly = [authenticate, requireRole("admin")]

const listQuerySchema = z.object({
  q: z.string().trim().max(120).default(""),
  category: z.string().trim().max(80).default(""),
  sort: z.enum(["price_asc", "price_desc"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
})

async function listServices(includeInactive: boolean, query: unknown) {
  const { q, category, sort, page, limit } = listQuerySchema.parse(query)
  const filter: Partial<ServiceRecord> & { $text?: { $search: string } } = {}
  if (!includeInactive) filter.status = "active"
  if (category) filter.category = category
  if (q) filter.$text = { $search: q }

  const sortBy: Record<string, SortOrder> = sort === "price_asc"
    ? { price: 1 }
    : sort === "price_desc" ? { price: -1 } : { createdAt: -1 }
  const [services, total] = await Promise.all([
    Service.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
    Service.countDocuments(filter),
  ])
  return { services, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

servicesRouter.get("/", asyncHandler(async (req, res) => {
  res.json(await listServices(false, req.query))
}))

servicesRouter.get("/admin", ...adminOnly, asyncHandler(async (req, res) => {
  res.json(await listServices(true, req.query))
}))

servicesRouter.get("/:id", asyncHandler(async (req, res) => {
  const id = parseObjectId(req.params.id, "service")
  const service = await Service.findOne({ _id: id, status: "active" }).lean()
  if (!service) throw new ApiError(404, "Service not found.")
  res.json({ service })
}))

servicesRouter.post("/", ...adminOnly, asyncHandler(async (req, res) => {
  const input = serviceInputSchema.parse(req.body)
  const service = await Service.create(input)
  res.status(201).json({ service })
}))

servicesRouter.patch("/:id", ...adminOnly, asyncHandler(async (req, res) => {
  const id = parseObjectId(req.params.id, "service")
  const input = serviceUpdateSchema.parse(req.body)
  if (Object.keys(input).length === 0) throw new ApiError(400, "Provide at least one service field to update.")
  const service = await Service.findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true }).lean()
  if (!service) throw new ApiError(404, "Service not found.")
  res.json({ service })
}))

servicesRouter.delete("/:id", ...adminOnly, asyncHandler(async (req, res) => {
  const id = parseObjectId(req.params.id, "service")
  const service = await Service.findByIdAndDelete(id).lean()
  if (!service) throw new ApiError(404, "Service not found.")
  res.json({ message: "Service deleted." })
}))
