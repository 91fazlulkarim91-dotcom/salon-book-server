import { Router, type RequestHandler } from "express"
import mongoose from "mongoose"
import Stripe from "stripe"
import { env } from "../config/env.js"
import { ApiError } from "../errors/api-error.js"
import { asyncHandler } from "../middleware/async-handler.js"
import { authenticate, requireRole } from "../middleware/authenticate.js"
import { Appointment } from "../models/Appointment.js"
import { Transaction } from "../models/Transaction.js"

export const paymentsRouter = Router()
const customerOnly = [authenticate, requireRole("user")]
let stripeClient: Stripe | undefined

function getStripe() {
  if (!env.STRIPE_SECRET_KEY) throw new ApiError(503, "Online payments are not configured.")
  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY)
  return stripeClient
}

paymentsRouter.post("/checkout/:appointmentId", ...customerOnly, asyncHandler(async (req, res) => {
  const user = req.authUser
  if (!user) throw new ApiError(401, "Authentication is required.")
  const { appointmentId } = req.params
  if (!mongoose.isValidObjectId(appointmentId)) throw new ApiError(400, "Invalid appointment ID.")

  const appointment = await Appointment.findOne({
    _id: appointmentId,
    customerId: user.id,
    status: "confirmed",
    paymentStatus: "unpaid",
  }).lean()
  if (!appointment) throw new ApiError(404, "Only your confirmed, unpaid appointments can be paid.")

  const stripe = getStripe()
  if (appointment.stripeSessionId) {
    const existing = await stripe.checkout.sessions.retrieve(appointment.stripeSessionId)
    if (existing.status === "open" && existing.url) {
      res.json({ url: existing.url })
      return
    }
  }

  const amountInCents = Math.round(appointment.servicePrice * 100)
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: amountInCents,
        product_data: { name: appointment.serviceName },
      },
    }],
    success_url: `${env.CLIENT_ORIGIN}/dashboard?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_ORIGIN}/dashboard?payment=cancelled`,
    metadata: {
      appointmentId: appointment._id.toString(),
      customerId: user.id,
    },
  }, {
    idempotencyKey: `salonbook-appointment-${appointment._id}-${appointment.checkoutAttempt}`,
  })

  if (!session.url) throw new ApiError(502, "Stripe did not return a checkout URL.")
  const update = await Appointment.updateOne(
    { _id: appointment._id, status: "confirmed", paymentStatus: "unpaid" },
    { $set: { stripeSessionId: session.id }, $inc: { checkoutAttempt: 1 } },
  )
  if (!update.matchedCount) throw new ApiError(409, "The appointment changed while checkout was being created.")
  res.json({ url: session.url })
}))

async function saveTransaction(session: Stripe.Checkout.Session, status: "paid" | "failed") {
  const appointmentId = session.metadata?.appointmentId
  const customerId = session.metadata?.customerId
  if (!appointmentId || !customerId || !mongoose.isValidObjectId(appointmentId)) {
    throw new ApiError(400, "The Stripe event is missing valid appointment metadata.")
  }
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    customerId,
    stripeSessionId: session.id,
  }).lean()
  if (!appointment) throw new ApiError(404, "The Stripe event does not match an appointment checkout.")

  const currency = session.currency ?? "usd"
  const amount = (session.amount_total ?? Math.round(appointment.servicePrice * 100)) / 100
  if (status === "paid") {
    const expectedAmount = Math.round(appointment.servicePrice * 100)
    if (session.payment_status !== "paid" || session.amount_total !== expectedAmount || currency !== "usd") {
      throw new ApiError(400, "The completed Stripe payment does not match the appointment amount.")
    }
    await Appointment.updateOne(
      { _id: appointment._id, stripeSessionId: session.id, paymentStatus: "unpaid" },
      { $set: { paymentStatus: "paid" } },
    )
  } else {
    await Appointment.updateOne(
      { _id: appointment._id, stripeSessionId: session.id, paymentStatus: "unpaid" },
      { $unset: { stripeSessionId: 1 } },
    )
  }

  await Transaction.updateOne(
    { stripeSessionId: session.id },
    {
      $setOnInsert: {
        appointmentId: appointment._id,
        customerId,
        serviceName: appointment.serviceName,
        amount,
        currency,
        stripeSessionId: session.id,
        status,
      },
    },
    { upsert: true },
  )
}

export const stripeWebhookHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!env.STRIPE_WEBHOOK_SECRET) throw new ApiError(503, "Stripe webhooks are not configured.")
    if (!Buffer.isBuffer(req.body)) throw new ApiError(400, "A raw Stripe webhook payload is required.")
    const signature = req.header("stripe-signature")
    if (!signature) throw new ApiError(400, "Stripe signature header is missing.")

    const event = getStripe().webhooks.constructEvent(req.body, signature, env.STRIPE_WEBHOOK_SECRET)
    if (event.type === "checkout.session.completed") {
      await saveTransaction(event.data.object, "paid")
    } else if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      await saveTransaction(event.data.object, "failed")
    }
    res.json({ received: true })
  } catch (error) {
    next(error)
  }
}
