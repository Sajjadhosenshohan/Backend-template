import Stripe from "stripe";
import { stripe } from "../config/stripe";
import config from "../config";
import logger from "./logger";
import AppError from "../errors/AppError";
import status from "http-status";
import prisma from "../config/prisma";

/**
 * Verify and construct Stripe webhook event
 */
export const verifyWebhookSignature = (
  rawBody: Buffer,
  signature: string
): Stripe.Event => {
  try {
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      config.stripe.stripe_webhook_secret
    );
    return event;
  } catch (err: any) {
    logger.error("Webhook signature verification failed:", err);
    throw new AppError(status.BAD_REQUEST, `Webhook Error: ${err.message}`);
  }
};

/**
 * Check if webhook event has already been processed (idempotency)
 */
export const isEventProcessed = async (eventId: string): Promise<boolean> => {
  const existingEvent = await prisma.webhookEvent.findUnique({
    where: { id: eventId },
  });

  return existingEvent?.processed || false;
};

/**
 * Save webhook event to database
 */
export const saveWebhookEvent = async (
  eventId: string,
  eventType: string
): Promise<void> => {
  await prisma.webhookEvent.upsert({
    where: { id: eventId },
    create: {
      id: eventId,
      type: eventType,
      processed: false,
    },
    update: {},
  });
};

/**
 * Mark webhook event as processed
 */
export const markEventAsProcessed = async (eventId: string): Promise<void> => {
  await prisma.webhookEvent.update({
    where: { id: eventId },
    data: {
      processed: true,
      processedAt: new Date(),
    },
  });
};

/**
 * Handle payment intent succeeded
 */
export const handlePaymentSuccess = async (
  paymentIntent: Stripe.PaymentIntent
): Promise<void> => {
  const { userId, planId, credits } = paymentIntent.metadata;

  if (!userId || !planId || !credits) {
    logger.error("Missing metadata in payment intent:", paymentIntent.id);
    throw new AppError(status.BAD_REQUEST, "Invalid payment intent metadata");
  }

  await prisma.$transaction(async (tx) => {
    // Check if payment already exists
    const existingPayment = await tx.payment.findUnique({
      where: { paymentIntentId: paymentIntent.id },
    });

    if (existingPayment && existingPayment.status === "SUCCEEDED") {
      logger.warn("Payment already processed:", paymentIntent.id);
      return;
    }

    // Get user
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, creditBalance: true, email: true, name: true },
    });

    if (!user) {
      throw new AppError(status.NOT_FOUND, "User not found");
    }

    // Get plan
    const plan = await tx.plan.findUnique({
      where: { id: planId },
      select: { id: true, name: true, price: true, description: true },
    });

    if (!plan) {
      throw new AppError(status.NOT_FOUND, "Plan not found");
    }

    // Fetch charge details for receipt URL
    let receiptUrl: string | null = null;
    let chargeId: string | null = null;

    try {
      const latestChargeId = paymentIntent.latest_charge;

      if (latestChargeId && typeof latestChargeId === "string") {
        const charge = await stripe.charges.retrieve(latestChargeId);
        receiptUrl = charge.receipt_url || null;
        chargeId = charge.id;
      }
    } catch (error) {
      logger.warn("Failed to retrieve charge details:", error);
    }

    // Create or update payment record
    let paymentRecord;
    if (existingPayment) {
      paymentRecord = await tx.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: "SUCCEEDED",
          paymentMethod: paymentIntent.payment_method_types[0] || null,
          receiptUrl,
          paidAt: new Date(paymentIntent.created * 1000),
          metadata: {
            chargeId,
            description: `Purchase of ${plan.name}`,
          },
        },
      });
    } else {
      paymentRecord = await tx.payment.create({
        data: {
          userId,
          planId,
          paymentIntentId: paymentIntent.id,
          stripeCustomerId: paymentIntent.customer as string,
          amount: paymentIntent.amount / 100,
          currency: paymentIntent.currency,
          credits: parseInt(credits),
          status: "SUCCEEDED",
          paymentMethod: paymentIntent.payment_method_types[0] || null,
          receiptUrl,
          paidAt: new Date(paymentIntent.created * 1000),
          metadata: {
            chargeId,
            description: `Purchase of ${plan.name}`,
          },
        },
      });
    }

    // Add credits to user balance
    await tx.user.update({
      where: { id: userId },
      data: {
        creditBalance: {
          increment: parseInt(credits),
        },
      },
    });



    logger.info("Payment processed successfully:", {
      paymentIntentId: paymentIntent.id,
      userId,
      credits,
      newBalance: user.creditBalance + parseInt(credits),
    });
  });
};

/**
 * Handle payment intent failed
 */
export const handlePaymentFailed = async (
  paymentIntent: Stripe.PaymentIntent
): Promise<void> => {
  const { userId, planId, credits } = paymentIntent.metadata;

  if (!userId || !planId || !credits) {
    logger.error(
      "Missing metadata in failed payment intent:",
      paymentIntent.id
    );
    return;
  }

  await prisma.$transaction(async (tx) => {
    // Check if payment record exists
    const existingPayment = await tx.payment.findUnique({
      where: { paymentIntentId: paymentIntent.id },
    });

    const failureData = {
      status: "FAILED" as const,
      failureReason:
        paymentIntent.last_payment_error?.message || "Payment failed",
    };

    if (existingPayment) {
      // Update existing payment record
      await tx.payment.update({
        where: { paymentIntentId: paymentIntent.id },
        data: failureData,
      });
    } else {
      // Create failed payment record
      await tx.payment.create({
        data: {
          userId,
          planId,
          paymentIntentId: paymentIntent.id,
          stripeCustomerId: paymentIntent.customer as string,
          amount: paymentIntent.amount / 100,
          currency: paymentIntent.currency,
          credits: parseInt(credits),
          paymentMethod: paymentIntent.payment_method_types[0] || null,
          ...failureData,
        },
      });
    }

    logger.warn("Payment failed:", {
      paymentIntentId: paymentIntent.id,
      userId,
      reason: paymentIntent.last_payment_error?.message,
    });
  });
};

/**
 * Handle charge refunded
 */
export const handleChargeRefunded = async (
  charge: Stripe.Charge
): Promise<void> => {
  const paymentIntentId = charge.payment_intent as string;

  if (!paymentIntentId) {
    logger.error("No payment intent ID in charge:", charge.id);
    return;
  }

  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { paymentIntentId },
      include: {
        user: {
          select: { id: true, creditBalance: true, name: true, email: true },
        },
        plan: {
          select: { name: true },
        },
      },
    });

    if (!payment) {
      logger.error("Payment not found for refund:", paymentIntentId);
      return;
    }

    // Update payment status
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "REFUNDED",
        refundedAt: new Date(),
      },
    });

    // Deduct credits from user if they still have enough
    if (payment.user.creditBalance >= payment.credits) {
      await tx.user.update({
        where: { id: payment.userId },
        data: {
          creditBalance: {
            decrement: payment.credits,
          },
        },
      });

      logger.info("Refund processed and credits deducted:", {
        paymentId: payment.id,
        userId: payment.userId,
        credits: payment.credits,
      });
    } else {
      logger.warn("User has insufficient credits for refund deduction:", {
        paymentId: payment.id,
        userId: payment.userId,
        requiredCredits: payment.credits,
        availableCredits: payment.user.creditBalance,
      });

      // Set balance to 0
      await tx.user.update({
        where: { id: payment.userId },
        data: { creditBalance: 0 },
      });
    }
  });
};

/**
 * Main webhook event router
 */
export const processWebhookEvent = async (
  event: Stripe.Event
): Promise<void> => {
  switch (event.type) {
    case "payment_intent.succeeded":
      await handlePaymentSuccess(event.data.object as Stripe.PaymentIntent);
      break;

    case "payment_intent.payment_failed":
      await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
      break;

    case "charge.refunded":
      await handleChargeRefunded(event.data.object as Stripe.Charge);
      break;

    default:
      logger.info("Unhandled webhook event type:", event.type);
  }
};
