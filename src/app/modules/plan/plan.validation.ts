import { z } from "zod";

export const createPlanValidation = {
  body: z.object({
    name: z.string().min(3, "Name must be at least 3 characters"),
    description: z.string().optional(),
    price: z.number().positive("Price must be positive"),
    credits: z.number().int().positive("Credits must be a positive integer"),
    features: z.array(z.string()).optional(),
  }),
};

export const updatePlanValidation = {
  body: z.object({
    name: z.string().min(3, "Name must be at least 3 characters").optional(),
    description: z.string().optional(),
    price: z.number().positive("Price must be positive").optional(),
    credits: z.number().int().positive("Credits must be a positive integer").optional(),
    isActive: z.boolean().optional(),
    features: z.array(z.string()).optional(),
  }),
};