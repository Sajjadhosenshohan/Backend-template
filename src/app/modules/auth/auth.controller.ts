import { Request, Response } from "express";
import status from "http-status";
import catchAsync from "../../utils/catchAsync";
import { AuthService } from "./auth.service";
import sendResponse from "../../utils/sendResponse";

const signup = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.signup(req.body);

  sendResponse(res, {
    statusCode: result.message.includes("new OTP") ? status.OK : status.CREATED,
    success: true,
    message: result.message,
    data: { email: result.email },
  });
});

const verifyOTP = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.verifyOTP(req.body);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Account verified successfully",
    data: result,
  });
});

const login = catchAsync(async (req: Request, res: Response) => {
  // Extract metadata for login tracking
  const metadata = {
    ipAddress:
      (req.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      req.socket.remoteAddress ||
      req.ip,
    userAgent: req.headers["user-agent"],
  };

  const result = await AuthService.login(req.body, metadata);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Login successful",
    data: result,
  });
});

const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.forgotPassword(req.body.email);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: result.message,
    data: { email: result.email },
  });
});

const verifyForgotPasswordOTP = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.verifyForgotPasswordOTP(
      req.body.email,
      req.body.otp
    );

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message:
        "OTP verified successfully. Use the reset token to change your password.",
      data: result,
    });
  }
);

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  await AuthService.resetPassword(req.body.resetToken, req.body.newPassword);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message:
      "Password reset successful. You can now log in with your new password.",
  });
});

const changePassword = catchAsync(async (req: Request, res: Response) => {
  await AuthService.changePassword(
    req.user!.userId,
    req.body.oldPassword,
    req.body.newPassword
  );

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Password changed successfully. Please log in again.",
  });
});

const resendSignupOTP = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.resendOTP(req.body.email, "SIGNUP");

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: result.message,
    data: { email: result.email },
  });
});

const resendForgotPasswordOTP = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.resendOTP(
      req.body.email,
      "FORGOT_PASSWORD"
    );

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: result.message,
      data: { email: result.email },
    });
  }
);

export const AuthController = {
  signup,
  verifyOTP,
  login,
  forgotPassword,
  verifyForgotPasswordOTP,
  resetPassword,
  changePassword,
  resendSignupOTP,
  resendForgotPasswordOTP,
};
