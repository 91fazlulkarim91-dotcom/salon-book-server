import mongoose, { model, Schema, type Model } from "mongoose"

export interface TransactionRecord {
  appointmentId: Schema.Types.ObjectId
  customerId: string
  serviceName: string
  amount: number
  currency: string
  stripeSessionId: string
  status: "paid" | "failed"
  createdAt: Date
  updatedAt: Date
}

const transactionSchema = new Schema<TransactionRecord>(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment", required: true, index: true },
    customerId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, lowercase: true },
    stripeSessionId: { type: String, required: true, unique: true },
    status: { type: String, enum: ["paid", "failed"], required: true },
  },
  { timestamps: true, versionKey: false },
)

transactionSchema.index({ createdAt: -1 })

export const Transaction = (mongoose.models.Transaction as Model<TransactionRecord> | undefined)
  ?? model<TransactionRecord>("Transaction", transactionSchema, "transactions")
