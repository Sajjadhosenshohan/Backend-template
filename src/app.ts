import express, { Application } from "express";
import corsHandler from "./app/middlewares/corsHandler";
import securityHeaders from "./app/middlewares/securityHeaders";
import requestLogger from "./app/middlewares/requestLogger";
import config from "./app/config";
import { healthRoutes } from "./app/modules/health/health.route";
import router from "./app/routes";
import notFoundHandler from "./app/middlewares/notFoundHandler";
import globalErrorHandler from "./app/middlewares/globalErrorHandler";


const app: Application = express();

// === STRIPE WEBHOOK RAW BODY (MUST BE BEFORE JSON PARSER) ===
// This route must be defined BEFORE express.json() middleware
app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  async (req, res, next) => {
    try {
      const { PaymentController } = await import("./app/modules/payment/payment.controller");
      return PaymentController.handleWebhook(req, res, next);
    } catch (error) {
      next(error);
    }
  }
);

// === BODY PARSERS ===
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// === GLOBAL MIDDLEWARES ===
app.use(corsHandler);
app.use(securityHeaders);
app.use(requestLogger);

// === ROOT ===
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Your API",
    version: "1.0.0",
    health: `${config.backend_url}/health`,
    server: `${config.backend_url}`,
  });
});

// === HEALTH CHECK ===
app.use("/health", healthRoutes);

// === API ROUTES ===
app.use("/api/v1", router);

// === ERROR HANDLERS ===
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;