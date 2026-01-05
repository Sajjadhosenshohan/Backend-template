import z from "zod";

const getSingleConversation = z.object({
  body: z.object({
    otherUserId: z.string({ required_error: "otherUserId is required!" }),
  }),
});

const blockUser = z.object({
  body: z.object({
    blockedUserId: z
      .string({ required_error: "blockedUserId is required!" })
      .nonempty(),
    reason: z.string().optional(),
  }),
});

const unblockUser = z.object({
  body: z.object({
    blockedUserId: z
      .string({ required_error: "blockedUserId is required!" })
      .nonempty(),
  }),
});


const getAgoraToken = z.object({
   body: z.object({
      otherUserId: z
         .string({ required_error: "otherUserId is required!" })
         .nonempty(),
   }),
});


export const convValidationSchema = {
  getSingleConversation,
  blockUser,
  unblockUser,
  getAgoraToken,
};