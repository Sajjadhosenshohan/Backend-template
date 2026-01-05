import { redisClient } from "../../config/redis";

// Helper to sort object keys for consistent cache keys
export const sortObject = (obj: any) => {
    return Object.keys(obj)
        .sort()
        .reduce((result: any, key) => {
            result[key] = obj[key];
            return result;
        }, {});
};

// Helper to invalidate all user list cache keys
export const invalidateUserListCache = async () => {
    const keys = await redisClient.keys('users:list:*');
    console.log("keys >>>>>>>>>", keys);
    if (keys.length > 0) {
        await redisClient.del(keys);
    }
};




