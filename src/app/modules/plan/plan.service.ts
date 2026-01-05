import status from "http-status";
import { ICreatePlanRequest, IUpdatePlanRequest } from "./plan.interface";
import prisma from "../../config/prisma";
import { stripe } from "../../config/stripe";
import AppError from "../../errors/AppError";

const createPlan = async (payload: ICreatePlanRequest) => {
  return prisma.$transaction(async (tx) => {
    try {
      // Create Stripe Product
      const stripeProduct = await stripe.products.create({
        name: payload.name,
        description: payload.description || undefined,
      });

      // Create one-time (non-recurring) Stripe Price
      const stripePrice = await stripe.prices.create({
        product: stripeProduct.id,
        unit_amount: Math.round(payload.price * 100),
        currency: "usd",
        // No recurring object → one-time payment
      });

      // Save to DB
      const plan = await tx.plan.create({
        data: {
          name: payload.name,
          description: payload.description,
          price: payload.price,
          credits: payload.credits,
          stripePriceId: stripePrice.id,
          stripeProductId: stripeProduct.id,
          features: payload.features || [],
        },
      });

      return plan;
    } catch (error: any) {
      throw new AppError(
        status.INTERNAL_SERVER_ERROR,
        `Failed to create plan: ${error.message}`
      );
    }
  });
};

const getAllPlans = async (filters?: { isActive?: boolean }) => {
  const where: any = { isActive: true }; // Only active by default
  if (filters?.isActive !== undefined) {
    where.isActive = filters.isActive;
  }

  const plans = await prisma.plan.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  // Add calculated pricePerCredit
  return plans.map((plan) => ({
    ...plan,
    pricePerCredit: plan.credits > 0 ? plan.price / plan.credits : 0,
  }));
};

const getPlanById = async (id: string) => {
  const plan = await prisma.plan.findUnique({
    where: { id },
  });

  if (!plan) {
    throw new AppError(status.NOT_FOUND, "Plan not found");
  }

  return {
    ...plan,
    pricePerCredit: plan.credits > 0 ? plan.price / plan.credits : 0,
  };
};

const updatePlan = async (id: string, payload: IUpdatePlanRequest) => {
  return prisma.$transaction(async (tx) => {
    const existingPlan = await tx.plan.findUnique({ where: { id } });
    if (!existingPlan) {
      throw new AppError(status.NOT_FOUND, "Plan not found");
    }

    let newStripePriceId = existingPlan.stripePriceId;

    try {
      // Update product name/description if changed
      if (payload.name || payload.description !== undefined) {
        await stripe.products.update(existingPlan.stripeProductId, {
          name: payload.name || existingPlan.name,
          description:
            payload.description ?? existingPlan.description ?? undefined,
        });
      }

      // If price or credits change → archive old price and create new one-time price
      if (payload.price !== undefined) {
        // Archive old price
        await stripe.prices.update(existingPlan.stripePriceId, {
          active: false,
        });

        const newStripePrice = await stripe.prices.create({
          product: existingPlan.stripeProductId,
          unit_amount: Math.round((payload.price || existingPlan.price) * 100),
          currency: "usd",
        });

        newStripePriceId = newStripePrice.id;
      }

      const updatedPlan = await tx.plan.update({
        where: { id },
        data: {
          name: payload.name,
          description: payload.description,
          price: payload.price,
          credits: payload.credits,
          stripePriceId: newStripePriceId,
          isActive: payload.isActive,
          features: payload.features,
        },
      });

      return {
        ...updatedPlan,
        pricePerCredit:
          updatedPlan.credits > 0 ? updatedPlan.price / updatedPlan.credits : 0,
      };
    } catch (error: any) {
      throw new AppError(
        status.INTERNAL_SERVER_ERROR,
        `Failed to update plan: ${error.message}`
      );
    }
  });
};

const deletePlan = async (id: string) => {
  return prisma.$transaction(async (tx) => {
    const existingPlan = await tx.plan.findUnique({ where: { id } });
    if (!existingPlan) {
      throw new AppError(status.NOT_FOUND, "Plan not found");
    }

    try {
      // Just deactivate in Stripe (safer than delete)
      await stripe.products.update(existingPlan.stripeProductId, {
        active: false,
      });

      // Soft delete or deactivate in DB
      await tx.plan.update({
        where: { id },
        data: { isActive: false },
      });

      return { message: "Plan deactivated successfully" };
    } catch (error: any) {
      throw new AppError(
        status.INTERNAL_SERVER_ERROR,
        `Failed to deactivate plan: ${error.message}`
      );
    }
  });
};

export const PlanService = {
  createPlan,
  getAllPlans,
  getPlanById,
  updatePlan,
  deletePlan,
};
