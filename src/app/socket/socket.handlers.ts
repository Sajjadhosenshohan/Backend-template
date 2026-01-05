import { Server } from "socket.io";
import { MessageType } from "@prisma/client";
import { activeUsers, AuthenticatedSocket } from "./initializeSocket";
import { MessageService } from "../modules/conversation/conv.message.service";
import { BlockService } from "../modules/conversation/block-user/block.service";
import { processMessageData, validateMessageData } from "../upload/fileUpload/uploadFilesToS3";
import prisma from "../config/prisma";
import { globalSocketErrorHandler } from "./socket.error";
import { NotificationService } from "../modules/notification/notification.service";

export const registerSocketHandlers = (io: Server) => {
  io.on("connection", (socket: AuthenticatedSocket) => {
    // Socket is already authenticated at this point - no need to check again
    console.log(`✅ User connected: ${socket.userId}`);

    // Store active user
    if (socket.userId) {
      activeUsers.set(socket.userId, socket.id);

      // Emit online status to all connected users
      io.emit("user:online", { userId: socket.userId });
    }

    // ==================== MESSAGE EVENTS ====================

    /**
     * Send a text message
     */
    // socket.on("message:send", async (data) => {
    //   try {
    //     const { receiverId, content, conversationId } = data;

    //     // No authentication check needed - socket is already authenticated
    //     const message = await MessageService.createMessage({
    //       conversationId,
    //       senderId: socket.userId!,
    //       receiverId,
    //       content,
    //       messageType: MessageType.TEXT,
    //     });

    //     // Emit to sender (confirmation)
    //     socket.emit("message:sent", message);

    //     // Emit to receiver if online
    //     const receiverSocketId = activeUsers.get(receiverId);
    //     if (receiverSocketId) {
    //       io.to(receiverSocketId).emit("message:receive", message);
    //     }

    //   } catch (error: any) {
    //     console.error("Error sending message:", error);      }
    // });

    // ==================== DYNAMIC MESSAGE SENDING ====================

    socket.on("message:send", async (data) => {
      try {
        // console.log("Received message data:", data);
        const {
          receiverId,
          conversationId,
          messageType = MessageType.TEXT,
          content,
          mediaUrls,
          thumbnailUrl,
          fileName,
          fileSize,
          mimeType,
          duration,
          replyToId,
        } = data;

        console.log(`Processing message of type: ${messageType} from ${socket.userId} to ${receiverId}`);
        // Validate basic data
        const validationError = validateMessageData(messageType, data);
        console.log("Validation result:", validationError);
        if (validationError) {
          const error = { error: validationError, statusCode: 400 };
          globalSocketErrorHandler(socket, error);
          return;
        }

        // Validate that sender and receiver exist in database
        const [sender, receiver] = await Promise.all([
          prisma.user.findUnique({ where: { id: socket.userId! } }),
          prisma.user.findUnique({ where: { id: receiverId } }),
        ]);

        if (!sender) {
          const error = { error: "Sender not found", statusCode: 404 };
          globalSocketErrorHandler(socket, error);
          return;
        }

        if (!receiver) {
          const error = { error: "Receiver not found. Please provide a valid receiver ID.", statusCode: 404 };
          globalSocketErrorHandler(socket, error);
          return;
        }

        // Prepare base message data
        const messageData: any = {
          conversationId: conversationId || null,
          senderId: socket.userId!,
          receiverId,
          messageType,
        };

        // Handle text messages
        if (messageType === MessageType.TEXT) {
          messageData.content = content;
        } else {
          // Handle media messages dynamically
          const mediaData = processMessageData(messageType, {
            mediaUrls,
            thumbnailUrl,
            fileName,
            fileSize,
            mimeType,
            duration,
          });


          // Merge media data into message data
          Object.assign(messageData, mediaData);
        }

        // Add optional reply reference
        if (replyToId) {
          messageData.replyToId = replyToId;
        }


        // Save message to database
        const message = await MessageService.createMessage(messageData);

        // Emit to sender (confirmation)
        socket.emit("message:sent", {
          success: true,
          message,
        });

        // Emit to receiver if online
        const receiverSocketId = activeUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("message:receive", message);
        }

        // Create notification content based on message type
        let notificationMessage = "";
        if (messageType === MessageType.TEXT) {
          notificationMessage = content;
        } else if (messageType === MessageType.IMAGE) {
          notificationMessage = "📷 Sent you an image";
        } else if (messageType === MessageType.DOCUMENT) {
          notificationMessage = `📄 Sent you a document: ${fileName}`;
        } else if (messageType === MessageType.AUDIO) {
          notificationMessage = "🎤 Sent you a voice message";
        } else if (messageType === MessageType.VIDEO) {
          notificationMessage = "🎥 Sent you a video";
        } else {
          notificationMessage = "Sent you a message";
        }

        // Create notification and send FCM push
        const notification = await NotificationService.createMessageNotification(
          socket.userId!,
          receiverId,
          notificationMessage,
          message.conversationId
        );
        // console.log("notification: ", notification);

        // Send notification to receiver via Socket.IO if online
        // await NotificationService.sendSocketNotification(io, receiverId, notification);
      } catch (error: any) {
        console.error("Error sending message:", error);
        const errorResponse = {
          error: error.message || "Failed to send message",
        };

        globalSocketErrorHandler(socket, errorResponse);
      }
    });


    /**
     * Send image message
     */
    socket.on("message:send:image", async (data) => {
      try {
        const { receiverId, mediaUrls, thumbnailUrl, conversationId } = data;

        // No authentication check needed
        const message = await MessageService.createMessage({
          conversationId,
          senderId: socket.userId!,
          receiverId,
          messageType: MessageType.IMAGE,
          mediaUrls,
          thumbnailUrl,
        });

        socket.emit("message:sent", message);

        const receiverSocketId = activeUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("message:receive", message);
        }

      } catch (error: any) {
        console.error("Error sending image:", error);
      }
    });

    /**
     * Send document message
     */
    socket.on("message:send:document", async (data, callback) => {
      try {
        const { receiverId, mediaUrls, fileName, fileSize, mimeType, conversationId } = data;

        // No authentication check needed
        const message = await MessageService.createMessage({
          conversationId,
          senderId: socket.userId!,
          receiverId,
          messageType: MessageType.DOCUMENT,
          mediaUrls,
          fileName,
          fileSize,
          mimeType,
        });

        socket.emit("message:sent", message);

        const receiverSocketId = activeUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("message:receive", message);
        }

        callback({ success: true, message });
      } catch (error: any) {
        console.error("Error sending document:", error);
        callback({ error: error.message || "Failed to send document" });
      }
    });

    /**
     * Send audio/voice message
     */
    socket.on("message:send:audio", async (data, callback) => {
      try {
        const { receiverId, mediaUrls, duration, mimeType, conversationId } = data;

        // No authentication check needed
        const message = await MessageService.createMessage({
          conversationId,
          senderId: socket.userId!,
          receiverId,
          messageType: MessageType.AUDIO,
          mediaUrls,
          duration,
          mimeType,
        });

        socket.emit("message:sent", message);

        const receiverSocketId = activeUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("message:receive", message);
        }

        callback({ success: true, message });
      } catch (error: any) {
        console.error("Error sending audio:", error);
        callback({ error: error.message || "Failed to send audio" });
      }
    });

    /**
     * Mark message as delivered
     */
    socket.on("message:delivered", async (data) => {
      try {
        const { messageId } = data;

        // No authentication check needed
        const message = await MessageService.markMessageDelivered(messageId, socket.userId!);

        // Notify sender
        const senderSocketId = activeUsers.get(message.senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message:status:delivered", {
            messageId: message.id,
            deliveredAt: message.deliveredAt,
          });
        }

      } catch (error: any) {
        console.error("Error marking delivered:", error);
        globalSocketErrorHandler(socket, error);
      }
    });

    /**
     * Mark message as read
     */
    socket.on("message:read", async (data) => {
      try {
        const { messageId } = data;

        // No authentication check needed
        const message = await MessageService.markMessageRead(messageId, socket.userId!);

        // Notify sender
        const senderSocketId = activeUsers.get(message.senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message:status:read", {
            messageId: message.id,
            readAt: message.readAt,
          });
        }

      } catch (error: any) {
        console.error("Error marking read:", error)
      }
    });

    /**
     * Mark all conversation messages as read
     */
    socket.on("conversation:mark:read", async (data) => {
      try {
        const { conversationId } = data;

        // No authentication check needed
        await MessageService.markConversationMessagesRead(conversationId, socket.userId!);

      } catch (error: any) {
        console.error("Error marking conversation read:", error);
      }
    });

    /**
 *  Delete Message
 */
    socket.on("message:delete", async (data) => {
      try {
        const { messageId } = data;

        await MessageService.deleteMessageForUser(messageId, socket.userId!);

        socket.emit("message:deleted", { messageId });
      } catch (error: any) {
        globalSocketErrorHandler(socket, error)
      }
    });

    // ==================== CONVERSATION EVENTS ====================

    /**
 *  Clear Conversation
 */
    socket.on("conversation:clear", async (data) => {
      try {
        const { conversationId } = data;

        await MessageService.clearConversationForUser(conversationId, socket.userId!);

        socket.emit("conversation:cleared", { conversationId });
      } catch (error: any) {
        console.error("Error clearing conversation:", error.message);
        globalSocketErrorHandler(socket, error)
      }
    });


    /**
 * Get Conversation Messages
 */
    socket.on("conversation:messages", async (data) => {
      try {
        const { conversationId, limit, skip } = data;

        const result = await MessageService.getConversationMessages(
          conversationId,
          socket.userId!,
          limit,
          skip
        );

        socket.emit("conversation:messages:result", { ...result });
      } catch (error: any) {
        console.error("Error fetching messages:", error.message);
        globalSocketErrorHandler(socket, error)
      }
    });

    // ==================== TYPING EVENTS ====================

    /**
     * User typing
     */
    socket.on("typing:start", (data) => {
      const { receiverId } = data;
      const receiverSocketId = activeUsers.get(receiverId);

      if (receiverSocketId && socket.userId) {
        io.to(receiverSocketId).emit("typing:start", {
          userId: socket.userId,
        });
      }
    });

    /**
     * User stopped typing
     */
    socket.on("typing:stop", (data) => {
      const { receiverId } = data;
      const receiverSocketId = activeUsers.get(receiverId);

      if (receiverSocketId && socket.userId) {
        io.to(receiverSocketId).emit("typing:stop", {
          userId: socket.userId,
        });
      }
    });

    // ==================== BLOCK EVENTS ====================

    /**
     * Block user
     */
    socket.on("user:block", async (data) => {
      try {
        const { userId, reason } = data;

        // No authentication check needed
        const result = await BlockService.blockUser(socket.userId!, userId, reason);

        socket.emit("user:blocked", { userId, blockedAt: result.createdAt });

        // Notify blocked user if online
        const blockedSocketId = activeUsers.get(userId);
        if (blockedSocketId) {
          io.to(blockedSocketId).emit("user:blocked:by", {
            userId: socket.userId,
          });
        }

      } catch (error: any) {
        console.error("Error blocking user:", error);
        globalSocketErrorHandler(socket, error)
      }
    });

    /**
     * Unblock user
     */
    socket.on("user:unblock", async (data) => {
      try {
        const { userId } = data;

        // No authentication check needed
        await BlockService.unblockUser(socket.userId!, userId);

        socket.emit("user:unblocked", { userId });

        // Notify unblocked user if online
        const unblockedSocketId = activeUsers.get(userId);
        if (unblockedSocketId) {
          io.to(unblockedSocketId).emit("user:unblocked:by", {
            userId: socket.userId,
          });
        }
      } catch (error: any) {
        console.error("Error unblocking user:", error);
        globalSocketErrorHandler(socket, error)
      }
    });

    // ==================== DISCONNECT ====================

    socket.on("disconnect", () => {
      console.log(`❌ User disconnected: ${socket.userId}`);

      if (socket.userId) {
        activeUsers.delete(socket.userId);

        // Emit offline status
        io.emit("user:offline", { userId: socket.userId });
      }
    });

    // ==================== ERROR HANDLING ====================

    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });
  });
};