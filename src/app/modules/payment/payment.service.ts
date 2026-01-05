import status from "http-status";
import prisma from "../../config/prisma";
import AppError from "../../errors/AppError";
import {
  ICreatePaymentIntentRequest,
  IPaymentFilters,
} from "./payment.interface";
import { stripe } from "../../config/stripe";
import logger from "../../utils/logger";
import {
  isEventProcessed,
  markEventAsProcessed,
  processWebhookEvent,
  saveWebhookEvent,
  verifyWebhookSignature,
} from "../../utils/webhookHandler";

const createPaymentIntent = async (
  userId: string,
  payload: ICreatePaymentIntentRequest
) => {
  return prisma.$transaction(async (tx) => {
    // Get user
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        stripeCustomerId: true,
        isActive: true,
        isDeleted: true,
      },
    });

    if (!user) {
      throw new AppError(status.NOT_FOUND, "User not found");
    }

    if (user.isDeleted) {
      throw new AppError(status.GONE, "Account has been deleted");
    }

    if (!user.isActive) {
      throw new AppError(status.FORBIDDEN, "Account is suspended");
    }

    // Get plan
    const plan = await tx.plan.findUnique({
      where: { id: payload.planId },
    });

    if (!plan) {
      throw new AppError(status.NOT_FOUND, "Plan not found");
    }

    if (!plan.isActive) {
      throw new AppError(status.BAD_REQUEST, "This plan is not available");
    }

    // Create or retrieve Stripe customer
    let stripeCustomerId = user.stripeCustomerId;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: {
          userId: user.id,
        },
      });

      stripeCustomerId = customer.id;

      await tx.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customer.id },
      });
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(plan.price * 100), // Convert to cents
      currency: "usd",
      customer: stripeCustomerId,
      metadata: {
        userId: user.id,
        planId: plan.id,
        credits: plan.credits.toString(),
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Create pending payment record
    await tx.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        paymentIntentId: paymentIntent.id,
        stripeCustomerId,
        amount: plan.price,
        currency: "usd",
        credits: plan.credits,
        status: "PENDING",
      },
    });

    logger.info("Payment intent created:", {
      paymentIntentId: paymentIntent.id,
      userId: user.id,
      planId: plan.id,
      amount: plan.price,
      credits: plan.credits,
    });

    return {
      clientSecret: paymentIntent.client_secret!,
      paymentIntentId: paymentIntent.id,
      amount: plan.price,
      credits: plan.credits,
    };
  });
};

const handleWebhook = async (signature: string, rawBody: Buffer) => {
  // Verify webhook signature
  const event = verifyWebhookSignature(rawBody, signature);

  logger.info("Webhook received:", {
    eventId: event.id,
    eventType: event.type,
  });

  // Check if event already processed (idempotency)
  if (await isEventProcessed(event.id)) {
    logger.info("Event already processed:", event.id);
    return { message: "Event already processed" };
  }

  // Save event
  await saveWebhookEvent(event.id, event.type);

  try {
    // Process the event
    await processWebhookEvent(event);

    // Mark as processed
    await markEventAsProcessed(event.id);

    logger.info("Webhook processed successfully:", event.id);
    return { message: "Webhook processed successfully" };
  } catch (error: any) {
    logger.error("Webhook processing failed:", {
      eventId: event.id,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

const getPaymentHistory = async (userId: string, filters?: IPaymentFilters) => {
  const where: any = { userId };

  if (filters?.status) {
    where.status = filters.status;
  }

  if (filters?.fromDate || filters?.toDate) {
    where.createdAt = {};
    if (filters.fromDate) {
      where.createdAt.gte = filters.fromDate;
    }
    if (filters.toDate) {
      where.createdAt.lte = filters.toDate;
    }
  }

  const payments = await prisma.payment.findMany({
    where,
    include: {
      plan: {
        select: {
          id: true,
          name: true,
          description: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return payments;
};

const getPaymentById = async (userId: string, paymentId: string) => {
  const payment = await prisma.payment.findFirst({
    where: {
      id: paymentId,
      userId,
    },
    include: {
      plan: {
        select: {
          id: true,
          name: true,
          description: true,
          features: true,
        },
      }
    },
  });

  if (!payment) {
    throw new AppError(status.NOT_FOUND, "Payment not found");
  }

  return payment;
};

const getAllPayments = async (
  filters?: IPaymentFilters & { userId?: string }
) => {
  const where: any = {};

  if (filters?.userId) {
    where.userId = filters.userId;
  }

  if (filters?.status) {
    where.status = filters.status;
  }

  if (filters?.fromDate || filters?.toDate) {
    where.createdAt = {};
    if (filters.fromDate) {
      where.createdAt.gte = filters.fromDate;
    }
    if (filters.toDate) {
      where.createdAt.lte = filters.toDate;
    }
  }

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImage: true,
          },
        },
        plan: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    payments,
    total,
  };
};

const getPaymentStats = async (userId?: string) => {
  const where: any = {};
  if (userId) {
    where.userId = userId;
  }

  const [totalRevenue, totalPayments, successfulPayments, failedPayments] =
    await Promise.all([
      prisma.payment.aggregate({
        where: { ...where, status: "SUCCEEDED" },
        _sum: { amount: true },
      }),
      prisma.payment.count({ where }),
      prisma.payment.count({ where: { ...where, status: "SUCCEEDED" } }),
      prisma.payment.count({ where: { ...where, status: "FAILED" } }),
    ]);

  return {
    totalRevenue: totalRevenue._sum.amount || 0,
    totalPayments,
    successfulPayments,
    failedPayments,
    successRate:
      totalPayments > 0
        ? parseFloat(((successfulPayments / totalPayments) * 100).toFixed(2))
        : 0,
  };
};

export const PaymentService = {
  createPaymentIntent,
  handleWebhook,
  getPaymentHistory,
  getPaymentById,
  getAllPayments,
  getPaymentStats,
};
