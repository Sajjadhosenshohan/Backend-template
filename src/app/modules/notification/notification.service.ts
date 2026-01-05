// src/modules/notification/notification.service.ts

import prisma from "../../config/prisma";
import { NotificationType } from "@prisma/client";
import { notificationUtils } from "./notification.utils";
import calculatePagination from "../../utils/paginationHelper";
import { send } from "process";
import AppError from "../../errors/AppError";

const { fcm } = notificationUtils;

/**
 * Add FCM token for a user
 */
const addFcmToken = async (payload: {
  userId: string;
  token: string;
  platform?: string;
}) => {
  await prisma.deviceToken.upsert({
    where: { token: payload.token },
    update: {
      userId: payload.userId,
      platform: payload.platform || null,
    },
    create: {
      userId: payload.userId,
      token: payload.token,
      platform: payload.platform || null,
    },
  });

  return { success: true };
};

/**
 * Remove FCM token
 */
const removeFcmToken = async (token: string) => {
  await prisma.deviceToken.delete({
    where: { token },
  });
};

/**
 * Create a new notification in database
 */
const createNotification = async (data: {
  senderId?: string;
  receiverId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: any;
}) => {
  const notification = await prisma.notification.create({
    data: {
      senderId: data.senderId,
      receiverId: data.receiverId,
      type: data.type,
      title: data.title,
      message: data.message,
      data: data.data || null,
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          email: true,
          profileImage: true,
        },
      },
    },
  });

  return notification;
};

/**
 * Send FCM push notification
 */
const sendFcmPushNotification = async (
  tokens: string[],
  payload: {
    title: string;
    message: string;
    data?: any;
  }
) => {
  if (tokens.length === 0) return;

  try {
    const response = await fcm.sendEachForMulticast({
      tokens,
      notification: {
        title: payload.title,
        body: payload.message,
      },
      data: payload.data || {},
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "messages",
        },
      },
      apns: {
        payload: {
          aps: {
            sound: "default",
            badge: 1,
          },
        },
      },
    });

    // Remove invalid tokens
    response.responses.forEach(async (r: any, i: any) => {
      if (
        !r.success &&
        (r.error?.code === "messaging/registration-token-not-registered" ||
          r.error?.code === "messaging/invalid-registration-token")
      ) {
        await prisma.deviceToken.deleteMany({
          where: { token: tokens[i] },
        });
        console.log(`Removed invalid token: ${tokens[i]}`);
      }
    });

    console.log(`FCM sent successfully: ${response.successCount}/${tokens.length}`);
  } catch (err) {
    console.error("FCM Send Error:", err);
  }
};

/**
 * Create notification and send push to single user
 */
const sendNotificationToUserExpectCreator = async (data: {
  senderId?: string;
  receiverId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: any;
}) => {

  if (data.senderId == data.receiverId) {
    throw new AppError(403, "Sender cannot be same as Receiver");
  }
  // Create notification in database
  const notification = await createNotification(data);

  // Get user's device tokens
  const deviceTokens = await prisma.deviceToken.findMany({
    where: { userId: data.receiverId },
    select: { token: true },
  });

  const tokens = deviceTokens.map((dt) => dt.token);

  // Send push notification if tokens exist
  if (tokens.length > 0) {
    await sendFcmPushNotification(tokens, {
      title: data.title,
      message: data.message,
      data: {
        type: data.type,
        notificationId: notification.id,
        ...data.data,
      },
    });
  }

  return notification;
};
/**
 * Create notification and send push to single user
 */
const sendNotificationToUser = async (data: {
  senderId?: string;
  receiverId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: any;
}) => {
  // Create notification in database
  const notification = await createNotification(data);

  // Get user's device tokens
  const deviceTokens = await prisma.deviceToken.findMany({
    where: { userId: data.receiverId },
    select: { token: true },
  });

  const tokens = deviceTokens.map((dt) => dt.token);

  // Send push notification if tokens exist
  if (tokens.length > 0) {
    await sendFcmPushNotification(tokens, {
      title: data.title,
      message: data.message,
      data: {
        type: data.type,
        notificationId: notification.id,
        ...data.data,
      },
    });
  }

  return notification;
};

/**
 * Create message notification
 */
const createMessageNotification = async (
  senderId: string,
  receiverId: string,
  messageContent: string,
  conversationId: string
) => {
  const sender = await prisma.user.findUnique({
    where: { id: senderId },
    select: { name: true },
  });

  const title = `New Message from ${sender?.name || "Someone"}`;
  const message =
    messageContent.length > 100
      ? messageContent.substring(0, 100) + "..."
      : messageContent;

  return await sendNotificationToUser({
    senderId,
    receiverId,
    type: NotificationType.ANNOUNCEMENT,
    title,
    message,
    data: {
      conversationId,
      senderId,
    },
  });
};

/**
 * Send notification via Socket.IO to online user
 */
const sendSocketNotification = async (
  io: any,
  receiverId: string,
  notification: any
) => {
  // Import your activeUsers map or pass it as parameter
  // Assuming you have access to activeUsers map
  const receiverSocketId = (io as any).activeUsers?.get(receiverId);

  if (receiverSocketId) {
    io.to(receiverSocketId).emit("notification:new", notification);
  }
};

/**
 * Get all notifications for a user
 */
const getUserNotifications = async (
  userId: string,
  options: any
) => {

  const { page, limit, skip, sortBy, sortOrder } = calculatePagination(options);

  const [notifications, totalCount, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: {
        receiverId: userId,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImage: true,
          },
        },
      },
      orderBy: {
        [sortBy]: sortOrder,
      },
      take: limit,
      skip: skip,
    }),
    prisma.notification.count({
      where: {
        receiverId: userId,
      },
    }),
    prisma.notification.count({
      where: {
        receiverId: userId,
        isRead: false,
      },
    }),
  ]);


  return {
    meta: { page, limit, total: totalCount, unread: unreadCount, hasMore: skip + notifications.length < totalCount },
    data: notifications,
  };

};

/**
 * Get unread notifications count
 */
const getUnreadCount = async (userId: string) => {
  return await prisma.notification.count({
    where: {
      receiverId: userId,
      isRead: false,
    },
  });
};

/**
 * Mark single notification as read
 */
const markAsRead = async (notificationId: string, userId: string) => {
  const notification = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      receiverId: userId,
    },
  });

  if (!notification) {
    throw new Error("Notification not found or unauthorized");
  }

  return await prisma.notification.update({
    where: {
      id: notificationId,
    },
    data: {
      isRead: true,
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          email: true,
          profileImage: true,
        },
      },
    },
  });
};

/**
 * Mark all notifications as read
 */
const markAllAsRead = async (userId: string) => {
  return await prisma.notification.updateMany({
    where: {
      receiverId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
    },
  });
};

/**
 * Delete a notification
 */
const deleteNotification = async (
  notificationId: string,
  userId: string
) => {
  const notification = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      receiverId: userId,
    },
  });

  if (!notification) {
    throw new Error("Notification not found or unauthorized");
  }

  return await prisma.notification.delete({
    where: {
      id: notificationId,
    },
  });
};

/**
 * Delete all notifications for a user
 */
const deleteAllNotifications = async (userId: string) => {
  return await prisma.notification.deleteMany({
    where: {
      receiverId: userId,
    },
  });
};


// Add this function to your existing notification.service.ts

/**
 * Create notification and send push to all users except creator
 */
const sendNotificationToAllUsers = async (data: {
  senderId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: any;
}) => {
  try {
    // Get all active users except the sender
    const allUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        isDeleted: false,
        id: { not: data.senderId },
      },
      select: {
        id: true,
      },
    });

    // Batch create all notifications
    await prisma.notification.createMany({
      data: allUsers.map((user) => ({
        senderId: data.senderId,
        receiverId: user.id,
        type: data.type,
        title: data.title,
        message: data.message,
        data: data.data || null,
      })),
    });

    // Get all device tokens for all users
    const deviceTokens = await prisma.deviceToken.findMany({
      where: {
        userId: { in: allUsers.map((u) => u.id) },
      },
      select: { token: true },
    });

    const tokens = deviceTokens.map((dt) => dt.token);

    // Send FCM push notification to all tokens
    if (tokens.length > 0) {
      await sendFcmPushNotification(tokens, {
        title: data.title,
        message: data.message,
        data: {
          type: data.type,
          ...data.data,
        },
      });
    }

    console.log(`📢 Notification sent to ${allUsers.length} users`);

    return {
      success: true,
      notifiedUsers: allUsers.length,
    };
  } catch (error) {
    console.error('Error sending notification to all users:', error);
    throw error;
  }
};


export const NotificationService = {
  addFcmToken,
  removeFcmToken,
  createNotification,
  sendFcmPushNotification,
  sendNotificationToUser,
  createMessageNotification,
  sendSocketNotification,
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,

  sendNotificationToAllUsers,
  sendNotificationToUserExpectCreator
};