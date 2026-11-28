import mongoose from "mongoose"
import { env } from "./env.js"
import { Appointment } from "../models/Appointment.js"
import { Service } from "../models/Service.js"
import { Transaction } from "../models/Transaction.js"

export async function connectDatabase() {
  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB,
    serverSelectionTimeoutMS: 10_000,
  })

  await ensureDatabaseIndexes()
}

export async function ensureDatabaseIndexes() {
  await Promise.all([
    Service.createIndexes(),
    Appointment.createIndexes(),
    Transaction.createIndexes(),
  ])
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1
}
