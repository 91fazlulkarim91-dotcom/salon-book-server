import { app } from "./app.js"
import { connectDatabase } from "./config/database.js"
import { env } from "./config/env.js"

async function start() {
  await connectDatabase()
  const server = app.listen(env.PORT, () => {
    console.info(`SalonBook API listening on port ${env.PORT}`)
  })

  const shutdown = (signal: string) => {
    console.info(`${signal} received; closing server.`)
    server.close((error) => {
      if (error) {
        console.error("Failed to close the HTTP server cleanly:", error)
        process.exitCode = 1
      }
      void import("mongoose").then(({ default: mongoose }) => mongoose.disconnect())
    })
  }

  process.once("SIGINT", () => shutdown("SIGINT"))
  process.once("SIGTERM", () => shutdown("SIGTERM"))
}

start().catch((error: unknown) => {
  console.error("Could not start SalonBook API:", error)
  process.exitCode = 1
})
