import { Request, Response } from "express";
import status from "http-status";
import catchAsync from "../../utils/catchAsync";
import { PaymentService } from "./payment.service";
import sendResponse from "../../utils/sendResponse";

const createPaymentIntent = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.createPaymentIntent(
    req.user!.userId,
    req.body
  );

  sendResponse(res, {
    statusCode: status.CREATED,
    success: true,
    message: "Payment intent created successfully",
    data: result,
  });
});

const handleWebhook = catchAsync(async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"] as string;

  if (!signature) {
    return res.status(400).json({
      success: false,
      message: "Missing stripe signature",
    });
  }

  // The raw body is available on req.body when using express.raw()
  const rawBody = req.body as Buffer;

  const result = await PaymentService.handleWebhook(signature, rawBody);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: result.message,
  });
});

const getPaymentHistory = catchAsync(async (req: Request, res: Response) => {
  const { status: paymentStatus, fromDate, toDate } = req.query;

  const filters: any = {};
  if (paymentStatus) filters.status = paymentStatus as string;
  if (fromDate) filters.fromDate = new Date(fromDate as string);
  if (toDate) filters.toDate = new Date(toDate as string);

  const result = await PaymentService.getPaymentHistory(
    req.user!.userId,
    filters
  );

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Payment history retrieved successfully",
    data: result,
  });
});

const getPaymentById = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.getPaymentById(
    req.user!.userId,
    req.params.id
  );

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Payment details retrieved successfully",
    data: result,
  });
});

const getAllPayments = catchAsync(async (req: Request, res: Response) => {
  const { userId, status: paymentStatus, fromDate, toDate } = req.query;

  const filters: any = {};
  if (userId) filters.userId = userId as string;
  if (paymentStatus) filters.status = paymentStatus as string;
  if (fromDate) filters.fromDate = new Date(fromDate as string);
  if (toDate) filters.toDate = new Date(toDate as string);

  const result = await PaymentService.getAllPayments(filters);

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Payments retrieved successfully",
    data: result,
  });
});

const getPaymentStats = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.query;

  const result = await PaymentService.getPaymentStats(
    userId ? (userId as string) : undefined
  );

  sendResponse(res, {
    statusCode: status.OK,
    success: true,
    message: "Payment statistics retrieved successfully",
    data: result,
  });
});

export const PaymentController = {
  createPaymentIntent,
  handleWebhook,
  getPaymentHistory,
  getPaymentById,
  getAllPayments,
  getPaymentStats,
};