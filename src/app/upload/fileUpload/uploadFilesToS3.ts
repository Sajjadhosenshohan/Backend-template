// ==================== FILE TYPE CONFIGURATION ====================

import { MessageType } from "@prisma/client";

interface FileTypeConfig {
  supportsMultiple: boolean;
  requiresThumbnail: boolean;
  requiresDuration: boolean;
  requiresFileMetadata: boolean;
}

const FILE_TYPE_CONFIG: Record<MessageType, FileTypeConfig | null> = {
  [MessageType.TEXT]: null,
  [MessageType.IMAGE]: {
    supportsMultiple: true,
    requiresThumbnail: false, // Optional, can use first image
    requiresDuration: false,
    requiresFileMetadata: false,
  },
  [MessageType.VIDEO]: {
    supportsMultiple: false,
    requiresThumbnail: true,
    requiresDuration: true,
    requiresFileMetadata: true, // mimeType
  },
  [MessageType.AUDIO]: {
    supportsMultiple: false,
    requiresThumbnail: false,
    requiresDuration: true,
    requiresFileMetadata: true, // mimeType
  },
  [MessageType.DOCUMENT]: {
    supportsMultiple: true,
    requiresThumbnail: false,
    requiresDuration: false,
    requiresFileMetadata: true, // fileName, fileSize, mimeType
  },
  [MessageType.CALL]: null,
};

// ==================== VALIDATION HELPER ====================

export function validateMessageData(messageType: MessageType, data: any): string | null {
  const { receiverId, conversationId, content, mediaUrls, thumbnailUrl, duration, fileName, fileSize, mimeType } = data;

  if (!receiverId) return "Receiver ID is required";
  // if (!conversationId) return "Conversation ID is required";

  // Text message validation
  if (messageType === MessageType.TEXT) {
    if (!content || content.trim().length === 0) {
      return "Message content is required for text messages";
    }
    return null;
  }

  // File-based message validation
  const config = FILE_TYPE_CONFIG[messageType];
  if (!config) {
    return `Message type ${messageType} does not support media`;
  }

  // Check if mediaUrls is provided and valid
  if (!mediaUrls || !Array.isArray(mediaUrls) || mediaUrls.length === 0) {
    return `Media URLs are required for ${messageType.toLowerCase()} messages`;
  }

  // Validate each URL
  for (const url of mediaUrls) {
    if (typeof url !== "string" || !url.trim()) {
      return "Invalid media URL format. Each URL must be a non-empty string";
    }
    // Basic URL validation
    try {
      new URL(url);
    } catch {
      return `Invalid URL format: ${url}`;
    }
  }

  // Check multiple files support
  if (!config.supportsMultiple && mediaUrls.length > 1) {
    return `${messageType} messages only support single file`;
  }

  // Validate thumbnail for video
  if (config.requiresThumbnail && !thumbnailUrl) {
    return `${messageType} messages require a thumbnail URL`;
  }

  // Validate duration for audio/video
  if (config.requiresDuration && !duration) {
    return `${messageType} messages require duration (in seconds)`;
  }

  // Validate file metadata for documents, audio, video
  if (config.requiresFileMetadata) {
    if (messageType === MessageType.DOCUMENT) {
      if (!fileName) return "File name is required for document messages";
      if (!fileSize) return "File size is required for document messages";
      if (!mimeType) return "MIME type is required for document messages";
    } else if (messageType === MessageType.AUDIO || messageType === MessageType.VIDEO) {
      if (!mimeType) return `MIME type is required for ${messageType.toLowerCase()} messages`;
    }
  }

  return null;
}

// ==================== DYNAMIC MESSAGE PROCESSOR ====================

interface ProcessedMessageData {
  mediaUrls: string[];
  thumbnailUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  duration?: number;
}

export function processMessageData(messageType: MessageType, data: any): ProcessedMessageData {
  const config = FILE_TYPE_CONFIG[messageType];
  
  if (!config) {
    throw new Error(`Message type ${messageType} does not support media`);
  }

  const { mediaUrls, thumbnailUrl, fileName, fileSize, mimeType, duration } = data;
  const result: ProcessedMessageData = { mediaUrls };

  // Handle thumbnails
  if (messageType === MessageType.IMAGE) {
    // For images, use first image as thumbnail if not provided
    result.thumbnailUrl = thumbnailUrl || mediaUrls[0];
  } else if (messageType === MessageType.VIDEO) {
    result.thumbnailUrl = thumbnailUrl;
  }

  // Handle file metadata
  if (messageType === MessageType.DOCUMENT) {
    result.fileName = fileName;
    result.fileSize = fileSize;
    result.mimeType = mimeType;
  } else if (messageType === MessageType.AUDIO || messageType === MessageType.VIDEO) {
    result.mimeType = mimeType;
  }

  // Handle duration for audio/video
  if (messageType === MessageType.AUDIO || messageType === MessageType.VIDEO) {
    result.duration = duration;
  }

  return result;
}