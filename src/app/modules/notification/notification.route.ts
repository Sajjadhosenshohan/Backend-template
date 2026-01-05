import { Router } from "express";
import { notificationController } from "./notification.controller";
import auth from "../../middlewares/authMiddleware";

const router = Router();

router.post("/fcm-token",auth(), notificationController.addFcmToken);

router.post("/send-notification", auth(), notificationController.sendNotificationToUserExpectCreator);

// Get all notifications for user
router.get('/', auth(), notificationController.getUserNotifications);

// Get unread count
router.get('/unread-count', auth(), notificationController.getUnreadCount);

// Mark single notification as read
router.patch('/:notificationId/read', auth(), notificationController.markAsRead);

// Mark all notifications as read
router.patch('/read-all', auth(), notificationController.markAllAsRead);

// Delete single notification
router.delete('/:notificationId', auth(), notificationController.deleteNotification);

// Delete all notifications
router.delete('/', auth(), notificationController.deleteAllNotifications);

export const notificationRoute = router;