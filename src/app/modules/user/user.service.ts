import { Prisma } from "@prisma/client";
import {
  deleteImageFromS3,
  extractS3KeyFromUrl,
  IUploadOptions,
  replaceImage,
} from "../../utils/s3Uploader";
import prisma from "../../config/prisma";
import AppError from "../../errors/AppError";
import calculatePagination from "../../utils/paginationHelper";
import comparePassword from "../../utils/comparePassword";
import { sendAccountDeletionEmail } from "../../utils/emailSender";
import { redisClient } from "../../config/redis";
import { invalidateUserListCache, sortObject } from "./utiles";

interface AdminUserFilters {
  searchTerm?: string;
  creditRange?: string;
  accountType?: string;
  ratingRange?: string;
  status?: string;
}

interface AdminUserOptions {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

const PROFILE_IMAGE_OPTIONS: IUploadOptions = {
  folder: "profiles",
  resize: {
    width: 400,
    height: 400,
    fit: "cover",
  },
  quality: 85,
};

// Common select for profile responses
export const PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  profileImage: true,
  dateOfBirth: true,
  gender: true,
  address: true,
  about: true,
  skills: true,
  interests: true,
  creditBalance: true,
  role: true,
  isVerified: true,
  isIdentityVerified: true,
  country: true,
  language: true,
  pushNotificationsEnabled: true,
  videoCallAlertsEnabled: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const getProfile = async (userId: string) => {
  const cacheKey = `user:profile:${userId}`;
  const cachedData = await redisClient.get(cacheKey);

  if (cachedData) {
    console.log("Cache hit in getProfile", cachedData);
    return JSON.parse(cachedData);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PROFILE_SELECT,
  });

  if (!user) throw new AppError(404, "User not found");

  await redisClient.set(cacheKey, JSON.stringify(user), {
    EX: 3600 // 1 hour
  });

  return user;
};

const updateProfile = async (
  userId: string,
  payload: Partial<Prisma.UserUpdateInput>,
  file?: Express.Multer.File
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profileImage: true },
  });

  if (!user) throw new AppError(404, "User not found");

  const updateData: Prisma.UserUpdateInput = { ...payload };

  if (typeof payload.dateOfBirth === "string") {
    updateData.dateOfBirth = new Date(payload.dateOfBirth);
  }

  if (file) {
    const uploaded = await replaceImage(
      user.profileImage,
      file,
      PROFILE_IMAGE_OPTIONS
    );
    updateData.profileImage = uploaded.url;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: PROFILE_SELECT,
  });

  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return updatedUser;
};

const uploadProfileImage = async (
  userId: string,
  file: Express.Multer.File
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profileImage: true },
  });

  if (!user) throw new AppError(404, "User not found");

  const uploaded = await replaceImage(
    user.profileImage,
    file,
    PROFILE_IMAGE_OPTIONS
  );

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { profileImage: uploaded.url },
    select: PROFILE_SELECT,
  });

  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return updatedUser;
};

const deleteProfileImage = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profileImage: true },
  });

  if (!user) throw new AppError(404, "User not found");
  if (!user.profileImage) throw new AppError(400, "No profile image to delete");

  const imageKey = extractS3KeyFromUrl(user.profileImage);
  if (imageKey) {
    await deleteImageFromS3(imageKey);
  }

  await prisma.user.update({
    where: { id: userId },
    data: { profileImage: null },
  });

  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return { message: "Profile image deleted successfully" };
};

const getAllUsers = async (options: any, filters: any) => {
  // Create cache key based on sorted options and filters
  const cacheKey = `users:list:${JSON.stringify(sortObject({ ...options, ...filters }))}`;
  console.log("cacheKey >>>>>>>>>", cacheKey);

  const cachedData = await redisClient.get(cacheKey);
  if (cachedData) {
    console.log("Cache hit", cachedData);
    return JSON.parse(cachedData);
  }

  const { page, limit, skip, sortBy, sortOrder } = calculatePagination(options);

  const where: Prisma.UserWhereInput = { isDeleted: false };

  if (filters.searchTerm) {
    where.OR = [
      { email: { contains: filters.searchTerm, mode: "insensitive" } },
      { name: { contains: filters.searchTerm, mode: "insensitive" } },
    ];
  }

  if (filters.role) where.role = filters.role;
  if (filters.gender) where.gender = filters.gender;

  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      email: true,
      name: true,
      profileImage: true,
      dateOfBirth: true,
      gender: true,
      address: true,
      about: true,
      skills: true,
      role: true,
      isVerified: true,
      createdAt: true,
    },
    skip,
    take: limit,
    orderBy: { [sortBy]: sortOrder },
  });

  const total = await prisma.user.count({ where });

  const result = {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    data: users,
  };

  await redisClient.set(cacheKey, JSON.stringify(result), {
    EX: 3600 // 1 hour
  });

  return result;
};

const deleteUser = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profileImage: true },
  });

  if (!user) throw new AppError(404, "User not found");

  if (user.profileImage) {
    const imageKey = extractS3KeyFromUrl(user.profileImage);
    if (imageKey) await deleteImageFromS3(imageKey);
  }

  await prisma.user.delete({ where: { id: userId } });

  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return { message: "User deleted successfully" };
};

const getPublicProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
      isActive: true,
      isDeleted: false,
    },
    select: {
      id: true,
      name: true,
      profileImage: true,
      about: true,
      gender: true,
      address: true,
      country: true,
      isIdentityVerified: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User not found or inactive");
  }



  return user;
};

const toggleIdentityVerified = async (userId: string, status: boolean) => {
  const result = await prisma.user.update({
    where: { id: userId },
    data: { isIdentityVerified: status },
    select: { id: true, isIdentityVerified: true },
  });
  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return result;
};

const toggleUserStatus = async (userId: string, isActive: boolean) => {
  const result = await prisma.user.update({
    where: { id: userId },
    data: { isActive },
    select: { id: true, name: true, isActive: true },
  });
  await redisClient.del(`user:profile:${userId}`);
  await invalidateUserListCache();

  return result;
};

// Get user's login activity
const getLoginActivities = async (userId: string, options: any) => {
  const { page, limit, skip } = calculatePagination(options);

  const activities = await prisma.loginActivity.findMany({
    where: { userId },
    skip,
    take: limit,
    orderBy: { loginAt: "desc" },
    select: {
      id: true,
      ipAddress: true,
      deviceType: true,
      browser: true,
      os: true,
      platform: true,
      location: true,
      loginAt: true,
      isSuccessful: true,
    },
  });

  const total = await prisma.loginActivity.count({ where: { userId } });

  return {
    meta: { page, limit, total },
    data: activities,
  };
};

// Delete user account (self-service)
const deleteAccount = async (userId: string, password: string) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        profileImage: true,
      },
    });

    if (!user) throw new AppError(404, "User not found");

    // Verify password
    const isValid = await comparePassword(password, user.password);
    if (!isValid) {
      throw new AppError(
        401,
        "Incorrect password. Account deletion cancelled."
      );
    }

    // Delete profile image from S3
    if (user.profileImage) {
      const imageKey = extractS3KeyFromUrl(user.profileImage);
      if (imageKey) {
        await deleteImageFromS3(imageKey).catch((err) =>
          console.error("Failed to delete profile image:", err)
        );
      }
    }

    // Soft delete: Mark as deleted instead of hard delete
    await tx.user.update({
      where: { id: userId },
      data: {
        isDeleted: true,
        isActive: false,
        email: `deleted_${Date.now()}_${user.email}`, // Prevent email conflicts
      },
    });

    await redisClient.del(`user:profile:${userId}`);
    await invalidateUserListCache();

    // Send confirmation email (async, don't wait)
    sendAccountDeletionEmail(user.email, user.name).catch((error) => {
      console.error("Failed to send account deletion email:", error);
    });

    return { message: "Account deleted successfully" };
  });
};
export const UserService = {
  getProfile,
  updateProfile,
  uploadProfileImage,
  deleteProfileImage,
  getAllUsers,
  deleteUser,
  getPublicProfile,
  toggleIdentityVerified,
  toggleUserStatus,
  getLoginActivities,
  deleteAccount,
  invalidateUserListCache,
};
