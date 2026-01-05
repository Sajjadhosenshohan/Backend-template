import axios from "axios";
import config from "../../config";

const APP_ID = config.agora.app_id!;
const CUSTOMER_ID = config.agora.customer_id!;
const CUSTOMER_SECRET = config.agora.customer_secret!;
const AUTH = Buffer.from(`${CUSTOMER_ID}:${CUSTOMER_SECRET}`).toString("base64");

interface StartRTTParams {
   channelName: string;
   pubBotUid: string;
   pubBotToken: string;
   sourceLanguage: string;
   targetLanguages?: string[];
   enableTranslation: boolean;
}

export async function startAgoraRTT(params: StartRTTParams) {
   const endpoint = `https://api.agora.io/api/speech-to-text/v1/projects/${APP_ID}/join`;

   // Build payload exactly as per documentation
   const payload: any = {
      languages: [params.sourceLanguage],
      name: `agent_${Date.now()}`, // Unique agent name
      maxIdleTime: 300,
      rtcConfig: {
         channelName: params.channelName,
         pubBotUid: params.pubBotUid,
         pubBotToken: params.pubBotToken,
      },
   };

   // Only add translateConfig if translation is enabled
   if (params.enableTranslation && params.targetLanguages && params.targetLanguages.length > 0) {
      payload.translateConfig = {
         languages: [
            {
               source: params.sourceLanguage,
               target: params.targetLanguages,
            },
         ],
      };
   }

   try {
      console.log("🔐 Starting RTT with endpoint:", endpoint);
      console.log("📦 Payload:", JSON.stringify(payload, null, 2));

      const response = await axios.post(endpoint, payload, {
         headers: {
            "Content-Type": "application/json",
            "Authorization": `Basic ${AUTH}`,
         },
      });

      console.log("✅ RTT Started successfully:", response.data);

      return {
         agentId: response.data.agent_id,
         createTs: response.data.create_ts,
         status: response.data.status,
      };
   } catch (error: any) {
      console.error("❌ Agora RTT Full Error:", {
         status: error.response?.status,
         statusText: error.response?.statusText,
         data: error.response?.data,
         message: error.message,
         config: {
            url: error.config?.url,
            method: error.config?.method,
            data: error.config?.data,
         }
      });

      throw new Error(
         `Failed to start transcription: ${
            error.response?.data?.reason || 
            error.response?.data?.message || 
            error.response?.data?.detail ||
            error.message
         }`
      );
   }
}

export async function stopAgoraRTT(agentId: string) {
   // https://api.agora.io/api/speech-to-text/v1/projects/{appid}/agents/{agentId}/leave
   // const endpoint = `https://api.agora.io/api/speech-to-text/v1/projects/${APP_ID}/leave`;
   const endpoint = `https://api.agora.io/api/speech-to-text/v1/projects/${APP_ID}/agents/${agentId}/leave`;

   try {
      const response = await axios.post(
         endpoint,
         {
            agent_id: agentId,
         },
         {
            headers: {
               "Content-Type": "application/json",
               "Authorization": `Basic ${AUTH}`,
            },
         }
      );

      console.log("✅ RTT Stopped successfully:", response.data);
      return { success: true };
   } catch (error: any) {
      console.error("Agora RTT Stop Error:", error.response?.data || error.message);
      throw new Error(
         `Failed to stop transcription: ${
            error.response?.data?.message || error.message
         }`
      );
   }
}

export async function queryAgoraRTT(agentId: string) {
   const endpoint = `https://api.agora.io/api/speech-to-text/v1/projects/${APP_ID}/query`;

   try {
      const response = await axios.post(
         endpoint,
         {
            agent_id: agentId,
         },
         {
            headers: {
               "Content-Type": "application/json",
               "Authorization": `Basic ${AUTH}`,
            },
         }
      );

      return response.data;
   } catch (error: any) {
      console.error("Agora RTT Query Error:", error.response?.data || error.message);
      throw new Error(
         `Failed to query transcription: ${
            error.response?.data?.message || error.message
         }`
      );
   }
}