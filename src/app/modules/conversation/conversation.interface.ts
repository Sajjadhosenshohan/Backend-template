import z from "zod";
import { convValidationSchema } from "./conversation.validation";

export type TGetAgoraToken = z.infer<
   typeof convValidationSchema.getAgoraToken
>["body"];

export type TStartTranscription = {
   otherUserId: string;
   sourceLanguage?: string; // e.g., 'en-US', 'es-ES'
   targetLanguages?: string[]; // e.g., ['bn-BD', 'hi-IN']
   enableTranslation?: boolean;
};