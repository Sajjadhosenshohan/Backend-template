import { Router } from "express";
import { ConversationController } from "./conversation.controller";
import auth from "../../middlewares/authMiddleware";

const router = Router();

// ==================== CONVERSATION ROUTES ====================

// Get My conversations
router.get("/my", auth(), ConversationController.getListOfConversations);

// Get Single conversation
router.get(
  "/chat/:id",
  auth(),
  ConversationController.getSingleConversationChat
);

// GET or CREATE conversation between logged user & :id
router.get("/:id", auth(), ConversationController.getOrCreateConversation);

// ==================== BLOCK ROUTES ====================

// Block a user
router.post(
  "/block",
  auth(),
  // validateRequest(convValidationSchema.blockUser),
  ConversationController.blockUser
);

// Unblock a user
router.post(
  "/unblock",
  auth(),
  // validateRequest(convValidationSchema.unblockUser),
  ConversationController.unblockUser
);

// Get blocked users list
router.get("/blocked", auth(), ConversationController.getBlockedUsers);

// Check if user is blocked
router.get(
  "/blocked/:otherUserId",
  auth(),
  ConversationController.checkIfBlocked
);

export const ConversationRoutes = router;