import { z } from "zod"
import { appointmentTimeSlots } from "../models/Appointment.js"

export const createAppointmentSchema = z.object({
  serviceId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid service ID."),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date."),
  timeSlot: z.enum(appointmentTimeSlots),
  message: z.string().trim().max(1000).default(""),
}).refine(({ appointmentDate }) => {
  const parsed = new Date(`${appointmentDate}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === appointmentDate
}, { path: ["appointmentDate"], message: "Invalid appointment date." })
  .refine(({ appointmentDate }) => appointmentDate >= new Date().toISOString().slice(0, 10), {
    path: ["appointmentDate"],
    message: "Appointment date cannot be in the past.",
  })

export const appointmentStatusSchema = z.object({
  status: z.enum(["confirmed", "cancelled"]),
})
