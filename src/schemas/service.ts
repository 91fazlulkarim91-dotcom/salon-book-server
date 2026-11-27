import { z } from "zod"

const money = z.number()
  .finite()
  .positive()
  .refine((value) => Number.isInteger(value * 100), "Price can have no more than two decimal places.")

export const serviceInputSchema = z.object({
  serviceName: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  price: money,
  duration: z.number().int().positive().max(1440),
  imageUrl: z.string().url().max(2048),
  status: z.enum(["active", "inactive"]).default("active"),
})

export const serviceUpdateSchema = serviceInputSchema.partial()
