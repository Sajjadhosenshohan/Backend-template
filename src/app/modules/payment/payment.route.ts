import { Router } from "express";
import auth from "../../middlewares/authMiddleware";
import validateRequest from "../../middlewares/validateRequest";
import { createPaymentIntentValidation } from "./payment.validation";
import { PaymentController } from "./payment.controller";

const router = Router();

/* -------------------------------------------------------------------------- */
/*                            USER PAYMENT ROUTES                             */
/* -------------------------------------------------------------------------- */

// Create payment intent (authenticated users)
router.post(
  "/create-payment-intent",
  auth(),
  validateRequest(createPaymentIntentValidation),
  PaymentController.createPaymentIntent
);

// Get user's payment history (authenticated users)
router.get("/history", auth(), PaymentController.getPaymentHistory);

// Get specific payment details (authenticated users)
router.get("/:id", auth(), PaymentController.getPaymentById);

/* -------------------------------------------------------------------------- */
/*                            ADMIN PAYMENT ROUTES                            */
/* -------------------------------------------------------------------------- */

// Get all payments (admin only)
router.get(
  "/admin/all",
  auth("ADMIN", "SUPER_ADMIN"),
  PaymentController.getAllPayments
);

// Get payment statistics (admin only)
router.get(
  "/admin/stats",
  auth("ADMIN", "SUPER_ADMIN"),
  PaymentController.getPaymentStats
);

export const PaymentRoutes = router;