import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import { UserService } from "./user.service";
import sendResponse from "../../utils/sendResponse";

const getProfile = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.getProfile(req.user!.userId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile retrieved successfully",
    data: result,
  });
});

const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.updateProfile(
    req.user!.userId,
    req.body,
    req.file
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile updated successfully",
    data: result,
  });
});

const uploadProfileImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "No image file provided",
    });
  }

  const result = await UserService.uploadProfileImage(
    req.user!.userId,
    req.file
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile image uploaded successfully",
    data: result,
  });
});

const deleteProfileImage = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.deleteProfileImage(req.user!.userId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message,
  });
});

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const filters = {
    searchTerm: req.query.searchTerm as string,
    role: req.query.role as string,
  };
  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
  };
  const result = await UserService.getAllUsers(options, filters);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Users retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const deleteUser = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.deleteUser(req.params.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message,
  });
});

const getPublicProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.params.id;
  const result = await UserService.getPublicProfile(userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Public profile retrieved successfully",
    data: result,
  });
});


const toggleIdentityVerified = catchAsync(
  async (req: Request, res: Response) => {
    const { isIdentityVerified } = req.body;
    const userId = req.params.id;

    const result = await UserService.toggleIdentityVerified(
      userId,
      isIdentityVerified
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: `Identity verification ${isIdentityVerified ? "approved" : "revoked"
        }`,
      data: result,
    });
  }
);

const toggleUserStatus = catchAsync(async (req: Request, res: Response) => {
  const { isActive } = req.body;
  const userId = req.params.id;

  const result = await UserService.toggleUserStatus(userId, isActive);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: `User ${isActive ? "activated" : "banned"}`,
    data: result,
  });
});

// Get login activities
const getLoginActivities = catchAsync(async (req: Request, res: Response) => {
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 20,
  };

  const result = await UserService.getLoginActivities(
    req.user!.userId,
    options
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login activities retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

// Delete account (self-service)
const deleteAccount = catchAsync(async (req: Request, res: Response) => {
  const { password } = req.body;

  const result = await UserService.deleteAccount(req.user!.userId, password);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message,
  });
});
export const UserController = {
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
};
