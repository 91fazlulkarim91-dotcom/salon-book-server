import mongoose from "mongoose"
import { connectDatabase } from "../config/database.js"
import { Service } from "../models/Service.js"

const starterServices = [
  {
    serviceName: "Signature Haircut & Styling",
    category: "Haircut & Styling",
    description: "A personalized haircut finished with a professional wash and style.",
    price: 45,
    duration: 60,
    imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
  },
  {
    serviceName: "Gloss & Tone",
    category: "Hair Coloring",
    description: "Refresh your color with a glossy, customized salon toner.",
    price: 75,
    duration: 90,
    imageUrl: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80",
  },
  {
    serviceName: "Restorative Hair Treatment",
    category: "Hair Treatment",
    description: "A nourishing treatment to leave hair feeling softer and stronger.",
    price: 55,
    duration: 45,
    imageUrl: "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=80",
  },
  {
    serviceName: "Radiance Facial",
    category: "Facial & Skincare",
    description: "A relaxing facial tailored to cleanse, hydrate, and brighten your skin.",
    price: 85,
    duration: 60,
    imageUrl: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80",
  },
  {
    serviceName: "Classic Manicure",
    category: "Manicure & Pedicure",
    description: "Nail shaping, cuticle care, and your choice of classic polish.",
    price: 35,
    duration: 45,
    imageUrl: "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=900&q=80",
  },
  {
    serviceName: "Relaxing Massage",
    category: "Spa & Massage",
    description: "A full-body relaxation massage to unwind and reset.",
    price: 95,
    duration: 60,
    imageUrl: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80",
  },
] as const

async function seedServices() {
  await connectDatabase()
  const results = await Promise.all(starterServices.map((service) =>
    Service.updateOne(
      { serviceName: service.serviceName, category: service.category },
      { $setOnInsert: { ...service, status: "active" } },
      { upsert: true, runValidators: true },
    ),
  ))
  const inserted = results.filter((result) => result.upsertedCount > 0).length
  console.info(`Service seed complete: ${inserted} inserted, ${results.length - inserted} already present.`)
}

seedServices()
  .catch((error: unknown) => {
    console.error("Could not seed starter services:", error)
    process.exitCode = 1
  })
  .finally(async () => mongoose.disconnect())
