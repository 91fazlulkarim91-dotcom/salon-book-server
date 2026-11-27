import { z } from "zod"

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  image: z.string().url().max(2048).nullable().optional(),
  phone: z.string().trim().max(30).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one profile field to update.")

export const blockUserSchema = z.object({
  blocked: z.boolean(),
})
