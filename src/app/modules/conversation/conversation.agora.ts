import { RtcTokenBuilder, RtcRole } from "agora-access-token";
import config from "../../config";

const APP_ID = config.agora.app_id!;
const APP_CERT = config.agora.app_certificate!;

// Convert MongoDB ObjectId to a valid Agora integer UID
export function objectIdToUid(objectId: string): number {
   // Take first 8 characters of ObjectId and convert to integer
   // This ensures it fits within 32-bit unsigned integer range
   const uid = parseInt(objectId.substring(0, 8), 16);
   return uid;
}

export function generateAgoraToken(
   channelName: string,
   uid: number,
   expiresInSeconds = 3600
) {
   const role = RtcRole.PUBLISHER;
   const currentTimestamp = Math.floor(Date.now() / 1000);
   const privilegeExpiredTs = currentTimestamp + expiresInSeconds;

   // Use buildTokenWithUid for integer UIDs
   const token = RtcTokenBuilder.buildTokenWithUid(
      APP_ID,
      APP_CERT,
      channelName,
      uid,
      role,
      privilegeExpiredTs
   );

   return token;
}