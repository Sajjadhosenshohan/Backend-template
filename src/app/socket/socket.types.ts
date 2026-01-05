import { MessageType, MessageStatus } from "@prisma/client";

// ==================== MESSAGE TYPES ====================

export interface SendTextMessagePayload {
  receiverId: string;
  content: string;
  conversationId?: string;
}

export interface SendImageMessagePayload {
  receiverId: string;
  mediaUrls: string[];
  thumbnailUrl?: string;
  conversationId?: string;
}

export interface SendDocumentMessagePayload {
  receiverId: string;
  mediaUrls: string[];
  fileName: string;
  fileSize: number;
  mimeType: string;
  conversationId?: string;
}

export interface SendAudioMessagePayload {
  receiverId: string;
  mediaUrls: string[];
  duration: number;
  mimeType: string;
  conversationId?: string;
}

export interface MessageResponse {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content?: string;
  messageType: MessageType;
  messageStatus: MessageStatus;
  mediaUrls?: string[];
  thumbnailUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  duration?: number;
  isRead: boolean;
  deliveredAt?: Date;
  readAt?: Date;
  createdAt: Date;
  sender: UserBasic;
  receiver: UserBasic;
}

export interface UserBasic {
  id: string;
  name: string;
  profileImage?: string;
}

// ==================== STATUS TYPES ====================

export interface MessageDeliveredPayload {
  messageId: string;
}

export interface MessageReadPayload {
  messageId: string;
}

export interface ConversationMarkReadPayload {
  conversationId: string;
}

export interface MessageStatusUpdate {
  messageId: string;
  deliveredAt?: Date;
  readAt?: Date;
}

// ==================== CONVERSATION TYPES ====================

export interface DeleteMessagePayload {
  messageId: string;
}

export interface ClearConversationPayload {
  conversationId: string;
}

export interface GetConversationMessagesPayload {
  conversationId: string;
  limit?: number;
  skip?: number;
}

export interface ConversationClearedEvent {
  conversationId: string;
}

export interface MessageDeletedEvent {
  messageId: string;
}

// ==================== TYPING TYPES ====================

export interface TypingPayload {
  receiverId: string;
}

export interface TypingEvent {
  userId: string;
}

// ==================== BLOCK TYPES ====================

export interface BlockUserPayload {
  userId: string;
  reason?: string;
}

export interface UnblockUserPayload {
  userId: string;
}

export interface BlockedEvent {
  userId: string;
  blockedAt?: Date;
}

export interface BlockedByEvent {
  userId: string;
}

export interface UnblockedEvent {
  userId: string;
}

// ==================== ONLINE STATUS TYPES ====================

export interface UserOnlineEvent {
  userId: string;
}

export interface UserOfflineEvent {
  userId: string;
}

// ==================== CALLBACK TYPES ====================

export interface SocketCallback<T = any> {
  success?: boolean;
  error?: string;
  message?: MessageResponse;
  messages?: MessageResponse[];
  result?: T;
}

// ==================== CLIENT TO SERVER EVENTS ====================

export interface ClientToServerEvents {
  // Message events
  "message:send": (
    data: SendTextMessagePayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "message:send:image": (
    data: SendImageMessagePayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "message:send:document": (
    data: SendDocumentMessagePayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "message:send:audio": (
    data: SendAudioMessagePayload,
    callback: (response: SocketCallback) => void
  ) => void;

  // Status events
  "message:delivered": (
    data: MessageDeliveredPayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "message:read": (
    data: MessageReadPayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "conversation:mark:read": (
    data: ConversationMarkReadPayload,
    callback: (response: SocketCallback) => void
  ) => void;

  // Conversation management
  "message:delete": (
    data: DeleteMessagePayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "conversation:clear": (
    data: ClearConversationPayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "conversation:messages": (
    data: GetConversationMessagesPayload,
    callback: (response: SocketCallback) => void
  ) => void;

  // Typing events
  "typing:start": (data: TypingPayload) => void;
  "typing:stop": (data: TypingPayload) => void;

  // Block events
  "user:block": (
    data: BlockUserPayload,
    callback: (response: SocketCallback) => void
  ) => void;
  "user:unblock": (
    data: UnblockUserPayload,
    callback: (response: SocketCallback) => void
  ) => void;
}

// ==================== SERVER TO CLIENT EVENTS ====================

export interface ServerToClientEvents {
  // Message events
  "message:sent": (message: MessageResponse) => void;
  "message:receive": (message: MessageResponse) => void;

  // Status events
  "message:status:delivered": (data: MessageStatusUpdate) => void;
  "message:status:read": (data: MessageStatusUpdate) => void;

  // Conversation events
  "message:deleted": (data: MessageDeletedEvent) => void;
  "conversation:cleared": (data: ConversationClearedEvent) => void;

  // Typing events
  "typing:start": (data: TypingEvent) => void;
  "typing:stop": (data: TypingEvent) => void;

  // Block events
  "user:blocked": (data: BlockedEvent) => void;
  "user:blocked:by": (data: BlockedByEvent) => void;
  "user:unblocked": (data: UnblockedEvent) => void;
  "user:unblocked:by": (data: BlockedByEvent) => void;

  // Online status
  "user:online": (data: UserOnlineEvent) => void;
  "user:offline": (data: UserOfflineEvent) => void;
}

// ==================== SOCKET DATA ====================

export interface SocketData {
  userId?: string;
  user?: {
    id: string;
    email: string;
    name: string;
    profileImage?: string;
  };
}

// ==================== TYPED SOCKET ====================

import { Socket } from "socket.io";

export type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  {},
  SocketData
>;