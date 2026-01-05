// src/modules/notification/notification.validation.ts

import { z } from "zod";

const getFcmToken = z.object({
  body: z.object({
    fcmToken: z.string({
      required_error: "FCM token is required",
    }),
    platform: z.enum(["android", "ios", "web"]).optional(),
  }),
});

const sendNotification = z.object({
  body: z.object({
    receiverId: z.string({
      required_error: "Receiver ID is required",
    }),
    type: z.enum(["MESSAGE", "MATCH", "LIKE", "SUPER_LIKE", "PROFILE", "SYSTEM", "CALL"]),
    title: z.string({
      required_error: "Title is required",
    }),
    message: z.string({
      required_error: "Message is required",
    }),
    data: z.any().optional(),
  }),
});

export const notifyValidationSchema = {
  getFcmToken,
  sendNotification,
};