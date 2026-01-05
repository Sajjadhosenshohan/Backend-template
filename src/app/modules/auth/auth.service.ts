import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma";
import AppError from "../../errors/AppError";
import generateOTP from "../../utils/otpGenerator";
import config from "../../config";
import { sendOTPEmail } from "../../utils/emailSender";
import hashPassword from "../../utils/hashPassword";
import { generateAccessToken } from "../../utils/generateToken";
import comparePassword from "../../utils/comparePassword";
import jwt from "jsonwebtoken";
import { parseUserAgent } from "../../utils/userAgentParser";

import { redisClient } from "../../config/redis";
import { PROFILE_SELECT, UserService } from "../user/user.service";

type OTPType = "SIGNUP" | "FORGOT_PASSWORD";

// Reusable selects
const userBasicSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  isDeleted: true,
  isVerified: true,
} satisfies Prisma.UserSelect;

const userAuthSelect = {
  ...userBasicSelect,
  password: true,
} satisfies Prisma.UserSelect;

// Friendly context for messages
const getOTPContext = (type: OTPType): string => {
  const map: Record<OTPType, string> = {
    SIGNUP: "verification",
    FORGOT_PASSWORD: "password reset",
  };
  return map[type];
};

/* ============================= REUSABLE RESEND OTP ============================= */
const resendOTP = async (email: string, type: OTPType) => {
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: userBasicSelect,
    });

    if (!user) throw new AppError(404, "No account found with this email");
    if (user.isDeleted)
      throw new AppError(410, "This account has been deleted");
    if (!user.isActive) throw new AppError(403, "Your account is suspended");

    if (type === "SIGNUP" && user.isVerified) {
      throw new AppError(400, "Your account is already verified");
    }

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = config.otp_expiry_minutes * 60; // in seconds

    // Save to Redis
    await redisClient.set(`otp:${type}:${email}`, otp, {
      EX: expiresAt
    });

    return { email: user.email, otp };
  });

  sendOTPEmail(result.email, result.otp, type).catch((error) => {
    console.error("Failed to send OTP email:", error);
  });

  return {
    message: `New ${getOTPContext(type)} OTP sent to your email`,
    email: result.email,
  };
};

/* ============================= SIGNUP ============================= */
const signup = async (payload: Prisma.UserCreateInput) => {
  const result = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { email: payload.email },
      select: { id: true, isVerified: true, isDeleted: true },
    });

    if (existingUser?.isDeleted) {
      throw new AppError(
        410,
        "This account was previously deleted. Contact support."
      );
    }

    if (existingUser?.isVerified) {
      throw new AppError(409, "An account with this email already exists");
    }

    if (existingUser) {
      // User exists but not verified - generate new OTP
      const otp = generateOTP();
      const expiresAt = config.otp_expiry_minutes * 60;

      await redisClient.set(`otp:SIGNUP:${payload.email}`, otp, {
        EX: expiresAt
      });

      return { email: payload.email, otp, isNewUser: false };
    }

    // Create new user
    const hashedPassword = await hashPassword(payload.password as string);
    const user = await tx.user.create({
      data: {
        email: payload.email,
        password: hashedPassword,
        name: payload.name,
      },
    });

    const otp = generateOTP();
    const expiresAt = config.otp_expiry_minutes * 60;

    await redisClient.set(`otp:SIGNUP:${user.email}`, otp, {
      EX: expiresAt
    });

    // Invalidate user list cache since a new (unverified) user now exists
    await UserService.invalidateUserListCache();

    return { email: user.email, otp, isNewUser: true };
  });

  sendOTPEmail(result.email, result.otp, "SIGNUP").catch((error) => {
    console.error("Failed to send signup OTP email:", error);
  });

  return {
    message: result.isNewUser
      ? "Signup successful! Please check your email for verification OTP"
      : "New verification OTP sent to your email",
    email: result.email,
  };
};

/* ============================= VERIFY OTP ============================= */
const verifyOTP = async (payload: { email: string; otp: string }) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email: payload.email },
      select: userBasicSelect,
    });

    if (!user) throw new AppError(404, "User not found");
    if (user.isDeleted) throw new AppError(410, "Account deleted");
    if (!user.isActive) throw new AppError(403, "Account suspended");

    const savedOTP = await redisClient.get(`otp:SIGNUP:${payload.email}`);

    if (savedOTP !== payload.otp) {
      throw new AppError(400, "Invalid or expired OTP");
    }

    // Delete OTP after usage
    await redisClient.del(`otp:SIGNUP:${payload.email}`);

    // Invalidate user list cache so new verified user appears
    await UserService.invalidateUserListCache();

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: { isVerified: true },
    });

    // Proactively cache the profile for faster first load
    const fullProfile = await tx.user.findUnique({
      where: { id: user.id },
      select: PROFILE_SELECT,
    });

    // if (fullProfile) {
    //   await redisClient.set(`user:profile:${user.id}`, JSON.stringify(fullProfile), {
    //     EX: 3600
    //   });
    // }
    if (fullProfile) {
      await redisClient.set(`user:profile:${user.id}`, JSON.stringify(fullProfile), {
        EX: 3600
      })
    }

    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  });
};

/* ============================= LOGIN WITH TRACKING ============================= */
const login = async (
  payload: { email: string; password: string },
  metadata?: {
    ipAddress?: string;
    userAgent?: string;
  }
) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email: payload.email },
      select: userAuthSelect,
    });

    // Track failed login attempt
    if (!user || user.isDeleted) {
      if (user?.id) {
        await tx.loginActivity.create({
          data: {
            userId: user.id,
            ipAddress: metadata?.ipAddress,
            userAgent: metadata?.userAgent,
            isSuccessful: false,
            failureReason: "Invalid credentials",
          },
        });
      }
      throw new AppError(401, "Invalid email or password");
    }

    if (!user.isActive) {
      await tx.loginActivity.create({
        data: {
          userId: user.id,
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent,
          isSuccessful: false,
          failureReason: "Account suspended",
        },
      });
      throw new AppError(403, "Your account is suspended");
    }

    const isValid = await comparePassword(payload.password, user.password);
    if (!isValid) {
      await tx.loginActivity.create({
        data: {
          userId: user.id,
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent,
          isSuccessful: false,
          failureReason: "Invalid credentials",
        },
      });
      throw new AppError(401, "Invalid email or password");
    }

    if (!user.isVerified) {
      await tx.loginActivity.create({
        data: {
          userId: user.id,
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent,
          isSuccessful: false,
          failureReason: "Email not verified",
        },
      });
      throw new AppError(403, "Please verify your email first");
    }

    // Parse user agent for device info
    const deviceInfo = metadata?.userAgent
      ? parseUserAgent(metadata.userAgent)
      : {};

    // Track successful login
    await tx.loginActivity.create({
      data: {
        userId: user.id,
        ipAddress: metadata?.ipAddress,
        userAgent: metadata?.userAgent,
        deviceType: deviceInfo.deviceType,
        browser: deviceInfo.browser,
        os: deviceInfo.os,
        platform: deviceInfo.platform,
        isSuccessful: true,
      },
    });

    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  });
};

/* ============================= FORGOT PASSWORD - SEND OTP ============================= */
const forgotPassword = async (email: string) => {
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: userBasicSelect,
    });

    if (!user) throw new AppError(404, "No account found with this email");
    if (user.isDeleted)
      throw new AppError(410, "This account has been deleted");
    if (!user.isActive) throw new AppError(403, "Your account is suspended");

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = config.otp_expiry_minutes * 60;

    await redisClient.set(`otp:FORGOT_PASSWORD:${email}`, otp, {
      EX: expiresAt
    });

    return { email: user.email, otp };
  });

  sendOTPEmail(result.email, result.otp, "FORGOT_PASSWORD").catch((error) => {
    console.error("Failed to send forgot password OTP email:", error);
  });

  return {
    message: "Password reset OTP sent to your email",
    email: result.email,
  };
};

/* ============================= FORGOT PASSWORD - VERIFY OTP ============================= */
const verifyForgotPasswordOTP = async (email: string, otp: string) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!user) throw new AppError(404, "User not found");

    const savedOTP = await redisClient.get(`otp:FORGOT_PASSWORD:${email}`);

    if (savedOTP !== otp) {
      throw new AppError(400, "Invalid or expired OTP");
    }

    // Delete OTP after usage
    await redisClient.del(`otp:FORGOT_PASSWORD:${email}`);

    // Generate reset token (valid for 15 minutes)
    const resetToken = jwt.sign(
      { userId: user.id, email },
      config.jwt.access_secret,
      { expiresIn: "15m" }
    );

    return { resetToken };
  });
};

/* ============================= FORGOT PASSWORD - RESET PASSWORD ============================= */
const resetPassword = async (resetToken: string, newPassword: string) => {
  return prisma.$transaction(async (tx) => {
    let decoded: any;
    try {
      decoded = jwt.verify(resetToken, config.jwt.access_secret);
    } catch (error) {
      throw new AppError(401, "Invalid or expired reset token");
    }

    const user = await tx.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true },
    });

    if (!user) throw new AppError(404, "User not found");

    const hashed = await hashPassword(newPassword);
    await tx.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });
  });
};

/* ============================= CHANGE PASSWORD ============================= */
const changePassword = async (
  userId: string,
  oldPassword: string,
  newPassword: string
) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) throw new AppError(404, "User not found");

    const isValid = await comparePassword(oldPassword, user.password);
    if (!isValid) throw new AppError(401, "Current password is incorrect");

    const hashed = await hashPassword(newPassword);
    await tx.user.update({
      where: { id: userId },
      data: { password: hashed },
    });
  });
};

export const AuthService = {
  signup,
  verifyOTP,
  login,
  forgotPassword,
  verifyForgotPasswordOTP,
  resetPassword,
  changePassword,
  resendOTP,
};
