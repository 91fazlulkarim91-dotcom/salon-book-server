import mongoose from "mongoose"
import { connectDatabase } from "../config/database.js"

async function seedAdmin() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase()
  if (!email) throw new Error("Set BOOTSTRAP_ADMIN_EMAIL to an existing account before running this script.")

  await connectDatabase()
  const database = mongoose.connection.db
  if (!database) throw new Error("The database is not connected.")

  const result = await database.collection("user").updateOne(
    { email },
    { $set: { role: "admin", banned: false }, $unset: { banReason: 1, banExpires: 1 } },
  )
  if (!result.matchedCount) throw new Error(`No existing account was found for ${email}. Sign up that account first.`)
  console.info(`Granted administrator role to ${email}.`)
}

seedAdmin()
  .catch((error: unknown) => {
    console.error("Could not grant administrator access:", error)
    process.exitCode = 1
  })
  .finally(async () => mongoose.disconnect())
