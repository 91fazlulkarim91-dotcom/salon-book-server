import mongoose from "mongoose"
import { connectDatabase } from "../config/database.js"

connectDatabase()
  .then(() => console.info("SalonBook database indexes are ready."))
  .catch((error: unknown) => {
    console.error("Could not create database indexes:", error)
    process.exitCode = 1
  })
  .finally(async () => mongoose.disconnect())
