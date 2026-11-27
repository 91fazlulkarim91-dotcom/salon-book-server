import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { AddressInfo } from "node:net"
import type { Server } from "node:http"
import { app } from "../src/app.js"
import { profileUpdateSchema } from "../src/schemas/user.js"
import { createAppointmentSchema } from "../src/schemas/appointment.js"
import { serviceInputSchema } from "../src/schemas/service.js"

describe("API security and input validation", () => {
  let server: Server
  let baseUrl: string

  beforeAll(async () => {
    server = app.listen(0)
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    const address = server.address() as AddressInfo
    baseUrl = `http://127.0.0.1:${address.port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  })

  it("serves a public health check", async () => {
    const response = await fetch(`${baseUrl}/api/health`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "ok" })
  })

  it("rejects protected API calls without a Better Auth bearer token", async () => {
    const response = await fetch(`${baseUrl}/api/users/me`)
    expect(response.status).toBe(401)
  })

  it("does not allow a profile update to set the user's role", () => {
    const result = profileUpdateSchema.safeParse({ name: "Trusted User", role: "admin" })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data).toEqual({ name: "Trusted User" })
  })

  it("requires service prices and durations to be positive", () => {
    const result = serviceInputSchema.safeParse({
      serviceName: "Salon service",
      category: "Hair",
      description: "A salon service description.",
      price: 0,
      duration: 30,
      imageUrl: "https://example.com/image.jpg",
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid time slots and past appointment dates", () => {
    const common = { serviceId: "507f1f77bcf86cd799439011", message: "" }
    expect(createAppointmentSchema.safeParse({
      ...common,
      appointmentDate: "2099-01-01",
      timeSlot: "08:00",
    }).success).toBe(false)
    expect(createAppointmentSchema.safeParse({
      ...common,
      appointmentDate: "2000-01-01",
      timeSlot: "09:00",
    }).success).toBe(false)
  })
})
