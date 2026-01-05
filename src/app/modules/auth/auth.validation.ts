import { z } from "zod";

export const signupValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),

    password: z
      .string({ required_error: "Password is required" })
      .min(8, "Password must be at least 8 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),

    name: z
      .string({ required_error: "Name is required" })
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),
  }),
};

export const verifyOTPValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),

    otp: z
      .string({ required_error: "OTP code is required" })
      .length(4, "OTP must be exactly 4 digits")
      .regex(/^\d+$/, "OTP must contain only numbers"),
  }),
};

export const loginValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),

    password: z
      .string({ required_error: "Password is required" })
      .min(1, "Password cannot be empty"),
  }),
};

export const forgotPasswordValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),
  }),
};

export const verifyForgotPasswordOTPValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),

    otp: z
      .string({ required_error: "OTP code is required" })
      .length(4, "OTP must be exactly 4 digits")
      .regex(/^\d+$/, "OTP must contain only numbers"),
  }),
};

export const resetPasswordValidation = {
  body: z.object({
    resetToken: z
      .string({ required_error: "Reset token is required" })
      .min(1, "Reset token cannot be empty"),

    newPassword: z
      .string({ required_error: "New password is required" })
      .min(8, "Password must be at least 8 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
  }),
};

export const changePasswordValidation = {
  body: z.object({
    oldPassword: z
      .string({ required_error: "Current password is required" })
      .min(1, "Current password cannot be empty"),

    newPassword: z
      .string({ required_error: "New password is required" })
      .min(8, "Password must be at least 8 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
  }),
};

export const resendOTPValidation = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address"),
  }),
};
