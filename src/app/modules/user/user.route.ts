import { Router } from "express";
import { z } from "zod";
import auth from "../../middlewares/authMiddleware";
import { UserController } from "./user.controller";
import { uploadSingle } from "../../middlewares/upload";
import validateRequest from "../../middlewares/validateRequest";

import { UserRole } from "@prisma/client";
import {
  deleteAccountValidation,
  getLoginActivitiesValidation,
  getUsersValidation,
  toggleIdentityVerificationValidation,
  updateUserValidation,
} from "./user.validation";

const router = Router();

// ==================== USER PROFILE ROUTES ====================

// Get own profile (Access: Authenticated)
router.get("/profile", auth(), UserController.getProfile);

// Update own profile (with optional image) (Access: Authenticated)
router.patch(
  "/profile",
  auth(),
  uploadSingle("profileImage"),
  validateRequest(updateUserValidation),
  UserController.updateProfile
);

// Upload/Update profile image (dedicated endpoint) (Access: Authenticated)
router.post(
  "/profile/image",
  auth(),
  uploadSingle("profileImage"),
  UserController.uploadProfileImage
);

// Delete profile image (Access: Authenticated)
router.delete("/profile/image", auth(), UserController.deleteProfileImage);

// Get login activities (user can see their own login history) (Access: Authenticated)
router.get(
  "/profile/login-activities",
  auth(),
  validateRequest(getLoginActivitiesValidation),
  UserController.getLoginActivities
);

// Delete own account (self-service) (Access: Authenticated)
router.delete(
  "/profile",
  auth(),
  validateRequest(deleteAccountValidation),
  UserController.deleteAccount
);

// ==================== PUBLIC ROUTES ====================

// Public profile by user ID (Access: Public)
router.get("/:id/public", UserController.getPublicProfile);

// ==================== ADMIN ROUTES ====================

// Admin: Get all users (basic) (Access: Admin/SuperAdmin)
router.get(
  "/",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validateRequest(getUsersValidation),
  UserController.getAllUsers
);

// Admin: Toggle identity verification (Access: Admin/SuperAdmin)
router.patch(
  "/:id/identity-verified",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validateRequest(toggleIdentityVerificationValidation),
  UserController.toggleIdentityVerified
);

// Admin: Ban / Activate user (Access: Admin/SuperAdmin)
router.patch(
  "/:id/status",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validateRequest({
    body: z.object({
      isActive: z.boolean(),
    }),
  }),
  UserController.toggleUserStatus
);
// ==================== SUPER ADMIN ONLY ====================

// Super admin: Delete user (hard delete for admin purposes) (Access: Admin/SuperAdmin)
router.delete(
  "/:id",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  UserController.deleteUser
);

export const UserRoutes = router;
