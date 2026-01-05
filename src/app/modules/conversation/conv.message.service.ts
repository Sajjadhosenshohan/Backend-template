import { MessageType, MessageStatus } from "@prisma/client";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import prisma from "../../config/prisma";

interface CreateMessagePayload {
  conversationId?: string;
  senderId: string;
  receiverId: string;
  content?: string;
  messageType?: MessageType;
  mediaUrls?: string[];
  thumbnailUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  duration?: number;
}

const createMessage = async (payload: CreateMessagePayload) => {
  console.log("createMessage - payload:", payload);
  const { conversationId, senderId, receiverId, ...messageData } = payload;

  // Check if sender blocked the receiver or vice versa
  const isBlocked = await prisma.blockedUser.findFirst({
    where: {
      OR: [
        { blockerId: senderId, blockedId: receiverId },
        { blockerId: receiverId, blockedId: senderId },
      ],
    },
  });

  if (isBlocked) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "Cannot send message to blocked user"
    );
  }

  // Normalize participant order
  const [a, b] =
    senderId < receiverId ? [senderId, receiverId] : [receiverId, senderId];

  console.log("Normalized participants - a:", a, "b:", b);

  // Find or create conversation
  let convId: string;

  if (conversationId) {
    // Use provided conversation ID
    convId = conversationId;
    console.log("createMessage - using provided conversation ID:", convId);
  } else {
    // Try to find existing conversation
    const existing = await prisma.conversation.findFirst({
      where: {
        participantAId: a,
        participantBId: b
      },
    });

    console.log("createMessage - existing conversation:", existing);

    if (existing) {
      convId = existing.id;
      console.log("createMessage - found existing conversation ID:", convId);
    } else {
      // Create new conversation
      const created = await prisma.conversation.create({
        data: {
          participantAId: a,
          participantBId: b,
          lastMessageAt: new Date(),
        },
      });
      convId = created.id;
      console.log("createMessage - created new conversation ID:", convId);
    }
  }

  console.log("createMessage - final convId before transaction:", convId);

  // Create message and update conversation
  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId: convId,
        senderId,
        receiverId,
        deletedFor: [],
        messageStatus: MessageStatus.SENT,
        ...messageData,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            profileImage: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            profileImage: true,
          },
        },
      },
    }),
    prisma.conversation.update({
      where: { id: convId },
      data: {
        lastMessageAt: new Date(),
        isACleared: false,
        isBCleared: false,
      },
    }),
  ]);

  console.log("createMessage - message created successfully:", message.id);
  return message;
};
const markMessageDelivered = async (messageId: string, userId: string) => {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  // console.log("markMessageDelivered - found message:", message, userId);
  if (!message || message.receiverId !== userId) {
    throw new AppError(httpStatus.FORBIDDEN, "Unauthorized");
  }

  if (message.messageStatus === MessageStatus.SENT) {
    return await prisma.message.update({
      where: { id: messageId },
      data: {
        messageStatus: MessageStatus.DELIVERED,
        deliveredAt: new Date(),
      },
    });
  }

  return message;
};

const markMessageRead = async (messageId: string, userId: string) => {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message || message.receiverId !== userId) {
    throw new AppError(httpStatus.FORBIDDEN, "Unauthorized");
  }

  return await prisma.message.update({
    where: { id: messageId },
    data: {
      messageStatus: MessageStatus.READ,
      isRead: true,
      readAt: new Date(),
    },
  });
};

const markConversationMessagesRead = async (
  conversationId: string,
  userId: string
) => {
  return await prisma.message.updateMany({
    where: {
      conversationId,
      receiverId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
      messageStatus: MessageStatus.READ,
    },
  });
};

const deleteMessageForUser = async (messageId: string, userId: string) => {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw new AppError(httpStatus.NOT_FOUND, "Message not found");
  }

  if (message.senderId !== userId && message.receiverId !== userId) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "You are not authorized to delete this message"
    );
  }

  // Add user to deletedFor array
  return await prisma.message.update({
    where: { id: messageId },
    data: {
      deletedFor: {
        push: userId,
      },
      deletedAt: new Date(),
    },
  });
};

const clearConversationForUser = async (
  conversationId: string,
  userId: string
) => {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });

  if (!conversation) {
    throw new AppError(httpStatus.NOT_FOUND, "Conversation not found");
  }

  if (
    conversation.participantAId !== userId &&
    conversation.participantBId !== userId
  ) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "You are not authorized to clear this conversation"
    );
  }

  // Determine which participant is clearing
  const isParticipantA = conversation.participantAId === userId;

  return await prisma.conversation.update({
    where: { id: conversationId },
    data: isParticipantA
      ? { isACleared: true, aClearedAt: new Date() }
      : { isBCleared: true, bClearedAt: new Date() },
  });
};

const getConversationMessages = async (
  conversationId: string,
  userId: string,
  limit = 50,
  skip = 0
) => {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });

  if (!conversation) {
    throw new AppError(httpStatus.NOT_FOUND, "Conversation not found");
  }

  if (
    conversation.participantAId !== userId &&
    conversation.participantBId !== userId
  ) {
    throw new AppError(httpStatus.FORBIDDEN, "Unauthorized");
  }

  // Get cleared timestamp for this user
  const isParticipantA = conversation.participantAId === userId;
  const clearedAt = isParticipantA
    ? conversation.aClearedAt
    : conversation.bClearedAt;

  const whereConditions = {
    conversationId,

    //  SAFELY HANDLE deletedFor (null + empty + user specific)
    OR: [
      { deletedFor: { equals: [] } }, // never deleted by anyone
      { deletedFor: { isEmpty: true } }, // prisma-safe empty check
      // { deletedFor: { not: { has: userId } } }, // not deleted by this user
    ],

    // OPTIONAL: only after clear time
    ...(clearedAt && { createdAt: { gte: clearedAt } }),
  };
  const messages = await prisma.message.findMany({
    where: whereConditions,
    orderBy: { createdAt: "asc" },
    take: Number(limit),
    skip: Number(skip),

    include: {
      sender: {
        select: {
          id: true,
          name: true,
          profileImage: true,
        },
      },
    },
  });

  const totalMessages = await prisma.message.count({ where: whereConditions });

  return { messages, totalMessages };
};

export const MessageService = {
  createMessage,
  markMessageDelivered,
  markMessageRead,
  markConversationMessagesRead,
  deleteMessageForUser,
  clearConversationForUser,
  getConversationMessages,
};
