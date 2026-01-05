import httpStatus from "http-status";
import prisma from "../../../config/prisma";
import AppError from "../../../errors/AppError";
const blockUser = async (blockerId: string, blockedId: string, reason?: string) => {
  if (blockerId === blockedId) {
    throw new AppError(httpStatus.BAD_REQUEST, "Cannot block yourself");
  }

  // Check if user exists
  const userToBlock = await prisma.user.findUnique({
    where: { id: blockedId },
  });

  if (!userToBlock || userToBlock.isDeleted) {
    throw new AppError(httpStatus.NOT_FOUND, "User not found");
  }

  // Check if already blocked
  const existingBlock = await prisma.blockedUser.findUnique({
    where: {
      blockerId_blockedId: {
        blockerId,
        blockedId,
      },
    },
  });

  if (existingBlock) {
    throw new AppError(httpStatus.CONFLICT, "User already blocked");
  }

  return await prisma.blockedUser.create({
    data: {
      blockerId,
      blockedId,
      reason,
    },
    include: {
      blocked: {
        select: {
          id: true,
          name: true,
          profileImage: true,
        },
      },
    },
  });
};

const unblockUser = async (blockerId: string, blockedId: string) => {
  const block = await prisma.blockedUser.findUnique({
    where: {
      blockerId_blockedId: {
        blockerId,
        blockedId,
      },
    },
  });

  if (!block) {
    throw new AppError(httpStatus.NOT_FOUND, "Block not found");
  }

  await prisma.blockedUser.delete({
    where: {
      blockerId_blockedId: {
        blockerId,
        blockedId,
      },
    },
  });

  return { message: "User unblocked successfully" };
};

const getBlockedUsers = async (userId: string) => {
  const blockedUsers = await prisma.blockedUser.findMany({
    where: { blockerId: userId },
    include: {
      blocked: {
        select: {
          id: true,
          name: true,
          profileImage: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return blockedUsers.map((block) => ({
    id: block.id,
    blockedUser: block.blocked,
    reason: block.reason,
    blockedAt: block.createdAt,
  }));
};

const checkIfBlocked = async (userId: string, otherUserId: string) => {
  const block = await prisma.blockedUser.findFirst({
    where: {
      OR: [
        { blockerId: userId, blockedId: otherUserId },
        { blockerId: otherUserId, blockedId: userId },
      ],
    },
  });

  if (!block) {
    return { isBlocked: false, blockedBy: null };
  }

  return {
    isBlocked: true,
    blockedBy: block.blockerId === userId ? "me" : "them",
  };
};

export const BlockService = {
  blockUser,
  unblockUser,
  getBlockedUsers,
  checkIfBlocked,
};