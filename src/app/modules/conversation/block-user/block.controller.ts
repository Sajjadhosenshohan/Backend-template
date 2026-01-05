import { Request, Response } from "express";
import catchAsync from "../../../utils/catchAsync";
import sendResponse from "../../../utils/sendResponse";
import { BlockService } from "./block.service";

const unblockUser = catchAsync(async (req: Request, res: Response) => {
  const { blockedId } = req.params;

  const result = await BlockService.unblockUser(req.user!.userId, blockedId);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: result.message,
    data: null,
  });
});


export const BlockController = {
    unblockUser,
}