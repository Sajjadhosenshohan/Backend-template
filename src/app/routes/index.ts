import { Router } from "express";
import { AuthRoutes } from "../modules/auth/auth.route";
import { UserRoutes } from "../modules/user/user.route";
import { PlanRoutes } from "../modules/plan/plan.route";
import { ConversationRoutes } from "../modules/conversation/conversation.routes";
import { MediaUploadRoutes } from "../modules/media-upload/media-upload.route";
import { notificationRoute } from "../modules/notification/notification.route";
import { PaymentRoutes } from "../modules/payment/payment.route";
import { blockRoutes } from "../modules/conversation/block-user/block.route";


const router = Router();

const moduleRoutes = [
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/users",
    route: UserRoutes,
  },
  {
    path: "/plans",
    route: PlanRoutes,
  },
  {
    path: "/conversations",
    route: ConversationRoutes,
  },
  {
    path: "/media-upload",
    route: MediaUploadRoutes,
  },
  {
    path: "/notifications",
    route: notificationRoute,
  },
  {
    path: "/payments",
    route: PaymentRoutes,
  },
  {
    path: "/block-users",
    route: blockRoutes,
  }
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
