import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import prisma from "../../config/prisma";


const getListOfConversations = async (userId: string) => {
   console.log("Fetching conversations for user:", userId);
   const conversations = await prisma.conversation.findMany({
      where: {
         OR: [{ participantAId: userId }, { participantBId: userId }],
      },
      include: {
         participantA: {
            select: {
               id: true,
               name: true,
               profileImage: true,
            },
         },
         participantB: {
            select: {
               id: true,
               name: true,
               profileImage: true,
            },
         },
         messages: {
            take: 1,
            orderBy: { createdAt: "desc" },

            select: {
               id: true,
               content: true,
               messageType: true,
               senderId: true,
               receiverId: true,
               isRead: true,
               messageStatus: true,
               deliveredAt: true,
               createdAt: true,
               mediaUrls: true,
               fileName: true,
            },
         },
      },
      orderBy: { lastMessageAt: "desc" },
   });

   // Get blocked users
   const blockedUsers = await prisma.blockedUser.findMany({
      where: {
         OR: [
            { blockerId: userId },
            { blockedId: userId },
         ],
      },
      select: {
         blockerId: true,
         blockedId: true,
      },
   });

   const blockedUserIds = new Set(
      blockedUsers.flatMap(b => [b.blockerId, b.blockedId])
   );

   const conversationIds = conversations.map((c) => c.id);

   // Batch unread counts
   const unreadCounts = await prisma.message.groupBy({
      by: ["conversationId"],
      where: {
         conversationId: { in: conversationIds },
         receiverId: userId,
         isRead: false,
         NOT: {
            deletedFor: { has: userId }
         }


      },
      _count: true,
   });

   const unreadMap = new Map(unreadCounts.map((u) => [u.conversationId, u._count]));

   // Format result
   return conversations
      .map((conv) => {
         const isUserA = conv.participantAId === userId;
         const other = isUserA ? conv.participantB : conv.participantA;
         const lastMessage = conv.messages[0];
         const isCleared = isUserA ? conv.isACleared : conv.isBCleared;
         const clearedAt = isUserA ? conv.aClearedAt : conv.bClearedAt;

         return {
            conversationId: conv.id,
            participant: {
               id: other.id,
               name: other.name,
               profileImage: other.profileImage,
            },
            lastMessage: lastMessage
               ? {
                  id: lastMessage.id,
                  content: lastMessage.content,
                  type: lastMessage.messageType,
                  isRead: lastMessage.isRead,
                  status: lastMessage.messageStatus,
                  deliveredAt: lastMessage.deliveredAt,
                  createdAt: lastMessage.createdAt,
                  sentByMe: lastMessage.senderId === userId,
                  mediaUrls: lastMessage.mediaUrls,
                  fileName: lastMessage.fileName,
               }
               : null,
            unreadCount: unreadMap.get(conv.id) || 0,
            lastMessageAt: conv.lastMessageAt,
            isCleared,
            clearedAt,
            isBlocked: blockedUserIds.has(other.id),
         };
      })
      .filter(conv => !conv.isCleared || conv.lastMessage); // Hide cleared empty conversations
};


const getSingleConversationChat = async (payload: {
   userId: string;
   otherUserId: string;
}) => {
   const { userId, otherUserId } = payload;

   const otherUser = await prisma.user.findUnique({
      where: { id: otherUserId },
      select: {
         id: true,
         name: true,
         profileImage: true,
         isActive: true,
         isDeleted: true,
      },
   });

   if (!otherUser || otherUser.isDeleted) {
      throw new AppError(httpStatus.NOT_FOUND, "User not found!");
   }

   // Check if blocked
   const isBlocked = await prisma.blockedUser.findFirst({
      where: {
         OR: [
            { blockerId: userId, blockedId: otherUserId },
            { blockerId: otherUserId, blockedId: userId },
         ],
      },
   });

   // Normalize participant order
   const [a, b] = userId < otherUserId ? [userId, otherUserId] : [otherUserId, userId];

   // Find conversation
   const conversation = await prisma.conversation.findFirst({
      where: { participantAId: a, participantBId: b },
      include: {
         participantA: {
            select: {
               id: true,
               name: true,
               profileImage: true,
            },
         },
         participantB: {
            select: {
               id: true,
               name: true,
               profileImage: true,
            },
         },
      },
   });

   if (!conversation) {
      return {
         conversationId: null,
         participant: {
            id: otherUser.id,
            name: otherUser.name,
            profileImage: otherUser.profileImage,
         },
         messages: [],
         isBlocked: !!isBlocked,
         blockedBy: isBlocked ? (isBlocked.blockerId === userId ? "me" : "them") : null,
      };
   }

   // Determine which participant
   const isUserA = conversation.participantAId === userId;
   const other = isUserA ? conversation.participantB : conversation.participantA;
   const clearedAt = isUserA ? conversation.aClearedAt : conversation.bClearedAt;

   // Mark messages as read
   await prisma.message.updateMany({
      where: {
         conversationId: conversation.id,
         receiverId: userId,
         isRead: false,
      },
      data: {
         isRead: true,
         readAt: new Date(),
         messageStatus: "READ",
      },
   });

   // Get messages
   const messages = await prisma.message.findMany({
      where: {
         conversationId: conversation.id,
         // deletedFor: {
         //   none: {
         //     equals: userId,
         //   },
         // },
         // NOT: {
         //   deletedFor: { has: userId }
         // }
         // ,
         ...(clearedAt && { createdAt: { gte: clearedAt } }),
      },
      orderBy: { createdAt: "asc" },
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

   return {
      conversationId: conversation.id,
      participant: {
         id: other.id,
         name: other.name,
         profileImage: other.profileImage,
      },
      messages: messages.map((msg) => ({
         id: msg.id,
         content: msg.content,
         type: msg.messageType,
         status: msg.messageStatus,
         mediaUrls: msg.mediaUrls,
         fileName: msg.fileName,
         fileSize: msg.fileSize,
         mimeType: msg.mimeType,
         duration: msg.duration,
         isRead: msg.isRead,
         deliveredAt: msg.deliveredAt,
         readAt: msg.readAt,
         createdAt: msg.createdAt,
         sentByMe: msg.senderId === userId,
         sender: msg.sender,
      })),
      isBlocked: !!isBlocked,
      blockedBy: isBlocked ? (isBlocked.blockerId === userId ? "me" : "them") : null,
   };
};

const getOrCreateConversation = async (userA: string, userB: string) => {
   // Prevent self conversation
   if (userA === userB) {
      throw new Error('A user cannot start a conversation with themselves');
   }

   // Normalize ordering to avoid duplicates
   const [a, b] = userA < userB ? [userA, userB] : [userB, userA];

   const existing = await prisma.conversation.findFirst({
      where: {
         participantAId: a,
         participantBId: b,
      },
   });

   if (existing) return existing;

   return prisma.conversation.create({
      data: {
         participantAId: a,
         participantBId: b,
      },
   });
};


export const ConversationService = {
   getListOfConversations,
   getSingleConversationChat,
   getOrCreateConversation,
};