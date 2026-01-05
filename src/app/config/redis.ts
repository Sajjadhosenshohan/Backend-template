import { createClient } from 'redis';
import config from './index';

const redisClient = createClient({
    url: config.redis.url
});

redisClient.on('error', (err) => console.log('Redis Client Error', err));
redisClient.on('connect', () => console.log('Redis Client Connected'));

const connectRedis = async () => {
    if (!redisClient.isOpen) {
        await redisClient.connect();
    }
};

const disconnectRedis = async () => {
    if (redisClient.isOpen) {
        await redisClient.disconnect();
    }
};

export { redisClient, connectRedis, disconnectRedis };
