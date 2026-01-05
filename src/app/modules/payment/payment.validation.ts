import { z } from "zod";

export const createPaymentIntentValidation = {
  body: z.object({
    planId: z
      .string({ required_error: "Plan ID is required" })
      .min(1, "Plan ID cannot be empty"),
  }),
};
