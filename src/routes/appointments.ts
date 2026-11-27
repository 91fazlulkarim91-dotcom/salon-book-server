import { Router } from "express"
import type { UpdateQuery } from "mongoose"
import { asyncHandler } from "../middleware/async-handler.js"
import { authenticate, requireRole } from "../middleware/authenticate.js"
import { ApiError } from "../errors/api-error.js"
import { Appointment } from "../models/Appointment.js"
import type { AppointmentRecord } from "../models/Appointment.js"
import { Service } from "../models/Service.js"
import { appointmentStatusSchema, createAppointmentSchema } from "../schemas/appointment.js"
import { appointmentTimeSlots } from "../models/Appointment.js"
import { getAuthUsersCollection } from "../models/AuthUser.js"
import { parseObjectId } from "../utils/route-id.js"

export const appointmentsRouter = Router()
const adminOnly = [authenticate, requireRole("admin")]

appointmentsRouter.use(authenticate)

appointmentsRouter.get("/", requireRole("user"), asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const appointments = await Appointment.find({ customerId: user.id }).sort({ createdAt: -1 }).lean()
  res.json({ appointments })
}))

appointmentsRouter.post("/", requireRole("user"), asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const input = createAppointmentSchema.parse(req.body)
  const service = await Service.findOne({ _id: input.serviceId, status: "active" }).lean()
  if (!service) throw new ApiError(404, "This service is unavailable for booking.")

  const activeSlotKey = `${input.appointmentDate}:${input.timeSlot}`
  try {
    const appointment = await Appointment.create({
      serviceId: service._id,
      customerId: user.id,
      serviceName: service.serviceName,
      serviceCategory: service.category,
      serviceImageUrl: service.imageUrl,
      appointmentDate: new Date(`${input.appointmentDate}T00:00:00.000Z`),
      timeSlot: input.timeSlot,
      message: input.message,
      servicePrice: service.price,
      activeSlotKey,
    })
    res.status(201).json({ appointment })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new ApiError(409, "You already have an active appointment at this date and time.")
    }
    throw error
  }
}))

appointmentsRouter.get("/availability", requireRole("user"), asyncHandler(async (req, res) => {
  const query = createAppointmentSchema.pick({ serviceId: true, appointmentDate: true }).parse(req.query)
  const service = await Service.findOne({ _id: query.serviceId, status: "active" }).select("_id").lean()
  if (!service) throw new ApiError(404, "This service is unavailable for booking.")
  const booked = await Appointment.find({
    appointmentDate: new Date(`${query.appointmentDate}T00:00:00.000Z`),
    status: { $in: ["pending", "confirmed"] },
  }).distinct("timeSlot")
  const availableSlots = appointmentTimeSlots.filter((slot) => !booked.includes(slot))
  res.json({ date: query.appointmentDate, availableSlots })
}))

appointmentsRouter.get("/:id", requireRole("user"), asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const id = parseObjectId(req.params.id, "appointment")
  const appointment = await Appointment.findOne({ _id: id, customerId: user.id }).lean()
  if (!appointment) throw new ApiError(404, "Appointment not found.")
  res.json({ appointment })
}))

appointmentsRouter.patch("/:id/cancel", requireRole("user"), asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const id = parseObjectId(req.params.id, "appointment")
  const appointment = await Appointment.findOneAndUpdate(
    { _id: id, customerId: user.id, status: "pending" },
    { $set: { status: "cancelled" }, $unset: { activeSlotKey: 1 } },
    { new: true },
  ).lean()
  if (!appointment) throw new ApiError(409, "Only your own pending appointments can be cancelled.")
  res.json({ appointment })
}))

appointmentsRouter.get("/admin/all", ...adminOnly, asyncHandler(async (_req, res) => {
  const appointments = await Appointment.find().sort({ createdAt: -1 }).lean()
  const customerIds = [...new Set(appointments.map((appointment) => appointment.customerId))]
  const customers = await getAuthUsersCollection()
    .find({ _id: { $in: customerIds } }, { projection: { name: 1, email: 1 } })
    .toArray()
  const customerById = new Map(customers.map((customer) => [customer._id, { name: customer.name, email: customer.email }]))
  res.json({
    appointments: appointments.map((appointment) => ({
      ...appointment,
      customer: customerById.get(appointment.customerId) ?? null,
    })),
  })
}))

appointmentsRouter.patch("/admin/:id/status", ...adminOnly, asyncHandler(async (req, res) => {
  const id = parseObjectId(req.params.id, "appointment")
  const { status } = appointmentStatusSchema.parse(req.body)
  const allowedStatuses: AppointmentRecord["status"][] = status === "confirmed"
    ? ["pending"]
    : ["pending", "confirmed"]
  const update: UpdateQuery<AppointmentRecord> = status === "cancelled"
    ? { $set: { status }, $unset: { activeSlotKey: 1 } }
    : { $set: { status } }
  const appointment = await Appointment.findOneAndUpdate(
    { _id: id, status: { $in: allowedStatuses } },
    update,
    { new: true, runValidators: true },
  ).lean()
  if (!appointment) throw new ApiError(409, status === "confirmed" ? "Only pending appointments can be confirmed." : "This appointment cannot be cancelled.")
  res.json({ appointment })
}))
