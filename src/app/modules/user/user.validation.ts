import { z } from "zod";

const skillItem = z.object({
  category: z.string().min(1),
  subCategory: z.string().min(1),
});

const interestItem = z.object({
  category: z.string().min(1),
  subCategory: z.string().min(1),
});

export const updateUserValidation = {
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    dateOfBirth: z.string().optional(),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
    address: z.string().max(500).optional(),
    about: z.string().max(1000).optional(),
    skills: z.array(skillItem).max(30).optional(),
    interests: z.array(interestItem).max(30).optional(),
    country: z.string().max(100).optional(),
    language: z.string().min(2).max(10).optional(),
    pushNotificationsEnabled: z.boolean().optional(),
    videoCallAlertsEnabled: z.boolean().optional(),
  }),
};

export const getUsersValidation = {
  query: z.object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(10),
    sortBy: z.string().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
    searchTerm: z.string().optional(),
    role: z.string().optional(),
    gender: z.string().optional(),
  }),
};



export const adminGetUsersValidation = {
  query: z.object({
    // Pagination
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),

    // Sorting (3 options only)
    sortBy: z
      .enum([
        "createdAt",      // Newest Join User (default)
        "averageRating",  // Highest Ratings
        "creditBalance"   // Credit Amount
      ])
      .optional()
      .default("createdAt"),
    sortOrder: z
      .enum(["asc", "desc"])
      .optional()
      .default("desc"),

    // Search (optional)
    searchTerm: z
      .string()
      .optional()
      .describe("Search by user name or email"),

    // Filter 1: Credit Range
    creditRange: z
      .enum(["0-9", "10-19", "20-29", "30-39", "40-49", "50+"])
      .optional()
      .describe("Filter users by credit balance range"),

    // Filter 2: Account Type (Identity Verification)
    accountType: z
      .enum(["verified", "unverified"])
      .optional()
      .describe("Filter by identity verification status"),

    // Filter 3: Rating Range
    ratingRange: z
      .enum(["0-0.9", "1.0-1.9", "2.0-2.9", "3.0-3.9", "4.0-4.9", "5"])
      .optional()
      .describe("Filter users by average rating range"),

    // Filter 4: Status (Active/Inactive)
    status: z
      .enum(["active", "inactive"])
      .optional()
      .describe("Filter by account active status"),
  }),
};

export const adjustCreditValidation = {
  body: z.object({
    amount: z.number().int(),
  }),
};

export const toggleIdentityVerificationValidation = {
  body: z.object({
    isIdentityVerified: z.boolean(),
  }),
};

// UPDATED: Single validation for admin note (replaces createAdminNoteValidation and updateAdminNoteValidation)
export const adminNoteValidation = {
  body: z.object({
    note: z.string().min(1, "Note cannot be empty").max(1000, "Note too long"),
  }),
};

export const getLoginActivitiesValidation = {
  query: z.object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(50).optional().default(20),
  }),
};

export const deleteAccountValidation = {
  body: z.object({
    password: z.string().min(1, "Password is required for account deletion"),
    confirmation: z.literal(true, {
      errorMap: () => ({ message: "You must confirm account deletion" }),
    }),
  }),
};
