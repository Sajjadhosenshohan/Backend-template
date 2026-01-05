// controllers/notification.controller.ts
import { Request, Response } from 'express';
import { NotificationService } from './notification.service';
import sendResponse from '../../utils/sendResponse';
import catchAsync from '../../utils/catchAsync';

const addFcmToken = catchAsync(async (req: Request, res: Response) => {
    const data = {
        userId: req.user?.userId!,
        token: req.body?.token,
        platform: req.body?.platform || 'not specified'
    }
    const addFcmToken = await NotificationService.addFcmToken(data);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "FCM token added successfully!",
        data: addFcmToken,
    });
});

const getUserNotifications = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;

    const options = {
        page: req.query.page,
        limit: req.query.limit,
        sortBy: req.query.sortBy,
        sortOrder: req.query.sortOrder,
    };
    const result = await NotificationService.getUserNotifications(userId, options);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Notifications retrieved successfully!",
        data: result,
    });
});

const sendNotificationToUserExpectCreator = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;

    const data = {
        senderId: userId,
        receiverId: req.body.receiverId,
        type: req.body.type,
        title: req.body.title,
        message: req.body.message,
        data: req.body.data || {}
    }
    const result = await NotificationService.sendNotificationToUserExpectCreator(data);
    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: "Notification sent successfully!",
        data: result,
    });

});

const getUnreadCount = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;
    const unreadCount = await NotificationService.getUnreadCount(userId);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Unread count retrieved successfully!",
        data: { unreadCount },
    });
});

const markAsRead = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;
    const { notificationId } = req.params;

    const notification = await NotificationService.markAsRead(notificationId, userId);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Notification marked as read!",
        data: notification,
    });
});

const markAllAsRead = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;
    const result = await NotificationService.markAllAsRead(userId);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "All notifications marked as read!",
        data: result,
    });
});

const deleteNotification = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;
    const { notificationId } = req.params;

    await NotificationService.deleteNotification(notificationId, userId);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Notification deleted successfully!",
        data: null,
    });
});

const deleteAllNotifications = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId!;
    const result = await NotificationService.deleteAllNotifications(userId);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "All notifications deleted successfully!",
        data: result,
    });
});

export const notificationController = {
    addFcmToken,
    getUserNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,

    sendNotificationToUserExpectCreator
};