import mongoose, { model, Schema, Types, type Model } from "mongoose"

export const appointmentStatuses = ["pending", "confirmed", "cancelled"] as const
export const paymentStatuses = ["unpaid", "paid"] as const
export const appointmentTimeSlots = [
  "09:00", "10:00", "11:00", "12:00", "13:00",
  "14:00", "15:00", "16:00", "17:00",
] as const

export interface AppointmentRecord {
  serviceId: Types.ObjectId
  customerId: string
  serviceName: string
  serviceCategory: string
  serviceImageUrl: string
  appointmentDate: Date
  timeSlot: (typeof appointmentTimeSlots)[number]
  message: string
  servicePrice: number
  status: (typeof appointmentStatuses)[number]
  paymentStatus: (typeof paymentStatuses)[number]
  activeSlotKey?: string
  stripeSessionId?: string
  checkoutAttempt: number
  createdAt: Date
  updatedAt: Date
}

const appointmentSchema = new Schema<AppointmentRecord>(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: "Service", required: true },
    customerId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    serviceCategory: { type: String, required: true },
    serviceImageUrl: { type: String, required: true },
    appointmentDate: { type: Date, required: true },
    timeSlot: { type: String, required: true, enum: appointmentTimeSlots },
    message: { type: String, maxlength: 1000, default: "" },
    servicePrice: { type: Number, required: true, min: 0.01 },
    status: { type: String, enum: appointmentStatuses, default: "pending", required: true },
    paymentStatus: { type: String, enum: paymentStatuses, default: "unpaid", required: true },
    activeSlotKey: { type: String },
    stripeSessionId: { type: String },
    checkoutAttempt: { type: Number, default: 0, required: true },
  },
  { timestamps: true, versionKey: false },
)

appointmentSchema.index({ activeSlotKey: 1 }, { unique: true, sparse: true })
appointmentSchema.index({ customerId: 1, createdAt: -1 })
appointmentSchema.index({ status: 1, appointmentDate: 1 })
appointmentSchema.index(
  { stripeSessionId: 1 },
  { unique: true, sparse: true },
)

export const Appointment = (mongoose.models.Appointment as Model<AppointmentRecord> | undefined)
  ?? model<AppointmentRecord>("Appointment", appointmentSchema, "appointments")
export type AppointmentId = Types.ObjectId
