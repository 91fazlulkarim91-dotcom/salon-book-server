import mongoose, { model, Schema, type Model } from "mongoose"

export const serviceStatuses = ["active", "inactive"] as const
export type ServiceStatus = (typeof serviceStatuses)[number]

export interface ServiceRecord {
  serviceName: string
  category: string
  description: string
  price: number
  duration: number
  imageUrl: string
  status: ServiceStatus
  createdAt: Date
  updatedAt: Date
}

const serviceSchema = new Schema<ServiceRecord>(
  {
    serviceName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    price: { type: Number, required: true, min: 0.01 },
    duration: { type: Number, required: true, min: 1 },
    imageUrl: { type: String, required: true, trim: true },
    status: { type: String, enum: serviceStatuses, default: "active", required: true },
  },
  { timestamps: true, versionKey: false },
)

serviceSchema.index({ status: 1, category: 1, price: 1 })
serviceSchema.index({ serviceName: "text", description: "text" })

export const Service = (mongoose.models.Service as Model<ServiceRecord> | undefined)
  ?? model<ServiceRecord>("Service", serviceSchema, "services")
