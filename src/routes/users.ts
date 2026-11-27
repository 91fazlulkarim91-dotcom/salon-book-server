import { Router } from "express"
import { z } from "zod"
import { ApiError } from "../errors/api-error.js"
import { asyncHandler } from "../middleware/async-handler.js"
import { authenticate, requireRole } from "../middleware/authenticate.js"
import { Appointment } from "../models/Appointment.js"
import { Service } from "../models/Service.js"
import { Transaction } from "../models/Transaction.js"
import { getAuthUsersCollection, getDatabase, type AuthUserRecord } from "../models/AuthUser.js"
import { blockUserSchema, profileUpdateSchema } from "../schemas/user.js"
import type { Filter } from "mongodb"

export const usersRouter = Router()
const adminOnly = [authenticate, requireRole("admin")]

usersRouter.get("/me", authenticate, asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const profile = await getAuthUsersCollection().findOne(
    { _id: user.id },
    { projection: { _id: 1, name: 1, email: 1, image: 1, phone: 1, role: 1, banned: 1, createdAt: 1 } },
  )
  if (!profile) throw new ApiError(404, "User profile not found.")
  res.json({ user: { ...profile, id: profile._id, isBlocked: Boolean(profile.banned) } })
}))

usersRouter.patch("/me", authenticate, asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const input = profileUpdateSchema.parse(req.body)
  const userCollection = getAuthUsersCollection()
  const result = await userCollection.updateOne({ _id: user.id }, { $set: input })
  if (!result.matchedCount) throw new ApiError(404, "User profile not found.")
  const profile = await userCollection.findOne(
    { _id: user.id },
    { projection: { _id: 1, name: 1, email: 1, image: 1, phone: 1, role: 1, banned: 1 } },
  )
  res.json({ user: profile ? { ...profile, id: profile._id, isBlocked: Boolean(profile.banned) } : null })
}))

usersRouter.get("/", ...adminOnly, asyncHandler(async (req, res) => {
  const query = z.object({
    q: z.string().trim().max(120).default(""),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }).parse(req.query)
  const userCollection = getAuthUsersCollection()
  const filter: Filter<AuthUserRecord> = { role: "user" }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ]
  }
  const [userEntries, total] = await Promise.all([
    userCollection
      .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, banned: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    userCollection.countDocuments(filter),
  ])
  res.json({
    users: userEntries.map((entry) => ({ ...entry, id: entry._id, isBlocked: Boolean(entry.banned) })),
    pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
  })
}))

usersRouter.patch("/:id/block", ...adminOnly, asyncHandler(async (req, res) => {
  const userId = req.params.id
  const adminUser = req.authUser
  if (!adminUser) throw new ApiError(401, "Authentication is required.")
  if (userId === adminUser.id) throw new ApiError(400, "You cannot block your own account.")
  const { blocked } = blockUserSchema.parse(req.body)
  const result = await getAuthUsersCollection().updateOne(
    { _id: userId, role: "user" },
    blocked
      ? { $set: { banned: true, banReason: "Blocked by an administrator." } }
      : { $set: { banned: false }, $unset: { banReason: 1, banExpires: 1 } },
  )
  if (!result.matchedCount) throw new ApiError(404, "Customer not found.")
  res.json({ message: blocked ? "Customer blocked." : "Customer unblocked." })
}))

usersRouter.get("/admin/dashboard", ...adminOnly, asyncHandler(async (_req, res) => {
  const authUsers = getAuthUsersCollection()
  const [
    customers,
    activeServices,
    totalAppointments,
    pendingAppointments,
    confirmedAppointments,
    successfulPayments,
    paidAmount,
  ] = await Promise.all([
    authUsers.countDocuments({ role: "user" }),
    Service.countDocuments({ status: "active" }),
    Appointment.countDocuments(),
    Appointment.countDocuments({ status: "pending" }),
    Appointment.countDocuments({ status: "confirmed" }),
    Transaction.countDocuments({ status: "paid" }),
    Transaction.aggregate<{ _id: null; amount: number }>([
      { $match: { status: "paid" } },
      { $group: { _id: null, amount: { $sum: "$amount" } } },
    ]),
  ])
  res.json({
    stats: {
      customers,
      activeServices,
      totalAppointments,
      pendingAppointments,
      confirmedAppointments,
      successfulPayments,
      paidAmount: paidAmount[0]?.amount ?? 0,
    },
  })
}))

usersRouter.get("/admin/transactions", ...adminOnly, asyncHandler(async (req, res) => {
  const page = z.coerce.number().int().min(1).default(1).parse(req.query.page)
  const limit = z.coerce.number().int().min(1).max(100).default(20).parse(req.query.limit)
  const [transactions, total] = await Promise.all([
    Transaction.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Transaction.countDocuments(),
  ])
  const database = getDatabase()
  const customerIds = [...new Set(transactions.map((entry) => entry.customerId))]
  const customers = await database.collection<{ _id: string; name: string; email: string }>("user")
    .find({ _id: { $in: customerIds } }, { projection: { name: 1, email: 1 } })
    .toArray()
  const customerById = new Map(customers.map((customer) => [customer._id, { name: customer.name, email: customer.email }]))
  res.json({
    transactions: transactions.map((entry) => ({
      ...entry,
      customer: customerById.get(entry.customerId) ?? null,
      stripeReference: `${entry.stripeSessionId.slice(0, 14)}…`,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  })
}))
