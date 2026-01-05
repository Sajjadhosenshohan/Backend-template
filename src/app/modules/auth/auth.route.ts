import { Router } from "express";
import validateRequest from "../../middlewares/validateRequest";
import {
  changePasswordValidation,
  forgotPasswordValidation,
  loginValidation,
  resendOTPValidation,
  resetPasswordValidation,
  signupValidation,
  verifyForgotPasswordOTPValidation,
  verifyOTPValidation,
} from "./auth.validation";
import { AuthController } from "./auth.controller";
import auth from "../../middlewares/authMiddleware";

const router = Router();

// Signup & Verification
// Register a new user account (Access: Public)
router.post(
  "/signup",
  validateRequest(signupValidation),
  AuthController.signup
);

// Verify user email with OTP (Access: Public)
router.post(
  "/verify-otp",
  validateRequest(verifyOTPValidation),
  AuthController.verifyOTP
);

// Resend verification OTP for signup (Access: Public)
router.post(
  "/resend-otp/signup",
  validateRequest(resendOTPValidation),
  AuthController.resendSignupOTP
);

// Login
// Login with email and password (Access: Public)
router.post("/login", validateRequest(loginValidation), AuthController.login);

// Forgot Password Flow (3 steps)
// Request a password reset OTP (Access: Public)
router.post(
  "/forgot-password",
  validateRequest(forgotPasswordValidation),
  AuthController.forgotPassword
);

// Verify forgot password OTP (Access: Public)
router.post(
  "/verify-forgot-password-otp",
  validateRequest(verifyForgotPasswordOTPValidation),
  AuthController.verifyForgotPasswordOTP
);

// Reset password using reset token (Access: Public)
router.post(
  "/reset-password",
  validateRequest(resetPasswordValidation),
  AuthController.resetPassword
);

// Resend password reset OTP (Access: Public)
router.post(
  "/resend-otp/forgot-password",
  validateRequest(resendOTPValidation),
  AuthController.resendForgotPasswordOTP
);

// Change Password (requires authentication)
// Change existing password (Access: Authenticated)
router.post(
  "/change-password",
  auth(),
  validateRequest(changePasswordValidation),
  AuthController.changePassword
);

export const AuthRoutes = router;
