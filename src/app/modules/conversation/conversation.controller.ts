import status from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { ConversationService } from "./conversation.service";
import { BlockService } from "./block-user/block.service";
import { Request, Response } from "express";


const getListOfConversations = catchAsync(async (req: Request, res: Response) => {

  const result = await ConversationService.getListOfConversations(
    req.user!.userId
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Conversations Fetched Successfully",
    data: result,
  });
});

const getSingleConversationChat = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId!;
  const otherUserId = req.params.id;

  const result = await ConversationService.getSingleConversationChat({
    userId,
    otherUserId,
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Successfully Get the conversation",
    data: result,
  });
});

const getOrCreateConversation = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.userId as string;
    const otherUserId = req.params.id as string;

    const result = await ConversationService.getOrCreateConversation(
      userId,
      otherUserId
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Conversation retrieved successfully",
      data: result,
    });
  }
);


// Block User Controller
const blockUser = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId!;
  const { blockedUserId, reason } = req.body;

  const result = await BlockService.blockUser(userId, blockedUserId, reason);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User blocked successfully",
    data: result,
  });
});

const unblockUser = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId!;
  const { blockedUserId } = req.body;

  const result = await BlockService.unblockUser(userId, blockedUserId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User unblocked successfully",
    data: result,
  });
});

const getBlockedUsers = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId!;

  const result = await BlockService.getBlockedUsers(userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blocked users fetched successfully",
    data: result,
  });
});

const checkIfBlocked = catchAsync(async (req: Request, res: Response) => {
  const userId = req?.user?.userId!;
  const { otherUserId } = req.params;

  const result = await BlockService.checkIfBlocked(userId, otherUserId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Block status checked",
    data: result,
  });
});

export const ConversationController = {
  getListOfConversations,
  getSingleConversationChat,
  getOrCreateConversation,
  blockUser,
  unblockUser,
  getBlockedUsers,
  checkIfBlocked
};