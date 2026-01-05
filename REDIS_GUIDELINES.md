# Redis Integration Guidelines

This project has been updated to include Redis for caching. Below are the steps to use it and an explanation of the current implementation in the User module.

## 1. Prerequisites

You must have a Redis server running.
- **Local Development**: You can install Redis locally or run it via Docker: `docker run -d -p 6379:6379 redis`
- **Configuration**: The application connects to Redis using the `REDIS_URL` environment variable.
  - Default: `redis://localhost:6379`
  - Update your `.env` file if your Redis instance is hosted elsewhere.

## 2. Server Configuration

- **Connection**: The Redis client is initialized in `src/app/config/redis.ts`.
- **Lifecycle**: The connection is established when the server starts and closed gracefully when the server shuts down (see `src/server.ts`).

## 3. How to Use Redis in Modules

We use the official `redis` (node-redis) client. It supports promises, so you can use `await`.

### Importing the Client
```typescript
import { redisClient } from "../../config/redis";
```

### Basic Operations

**1. Set a value with expiration (Caching)**
```typescript
// Set key 'myKey' with value 'myValue' that expires in 3600 seconds (1 hour)
await redisClient.set('myKey', JSON.stringify(data), {
  EX: 3600
});
```
*Note: Redis stores strings. Always `JSON.stringify` objects before storing.*

**2. Get a value**
```typescript
const cachedData = await redisClient.get('myKey');
if (cachedData) {
  const data = JSON.parse(cachedData);
  return data;
}
```

**3. Delete a value (Invalidation)**
```typescript
await redisClient.del('myKey');
```

### Example: User Module Implementation

We have implemented caching for the **User Profile**.

**Pattern Used:** Cache-Aside
1.  **Read (`getProfile`)**:
    -   Check Redis for `user:profile:${userId}`.
    -   If found (Hit): Return cached data immediately.
    -   If not found (Miss): Query Database -> Store in Redis (1 hr TTL) -> Return data.

2.  **Write/Update (`updateProfile`, `uploadProfileImage`, etc.)**:
    -   Update the database.
    -   **Invalidate cache**: Delete `user:profile:${userId}` from Redis.
    -   Next read will fetch fresh data from DB and re-cache it.

### Example: Auth Module Implementation (OTPs)

We use Redis to store short-lived One-Time Passwords (OTPs) for Signup and Password Reset.

1.  **Generate & Store**:
    -   Generate a 6-digit OTP.
    -   Store in Redis with a short expiration (e.g., 5-10 minutes).
    -   Key format: `otp:{type}:{email}` (e.g., `otp:SIGNUP:user@example.com`).
    -   `SET otp:SIGNUP:user@example.com 123456 EX 300`

2.  **Verify**:
    -   Retrieve the OTP from Redis using the email and type.
    -   If it matches the user input, proceed.
    -   **Important**: Delete the OTP from Redis immediately after successful verification to prevent reuse.

### Best Practices

1.  **Key Naming**: Use a consistent naming convention using colons to separate namespaces (e.g., `module:entity:id`).
    -   Good: `user:123`, `product:details:456`
    -   Bad: `user123`, `mycache`
2.  **Expiration (TTL)**: Always set an expiration (`EX`) for cached data to prevent stale data persisting forever and to manage memory usage.
3.  **Invalidation**: Identify all points where data changes and ensure the corresponding cache keys are deleted.
4.  **Error Handling**: The Redis client is configured to log errors. In production, ensure your application can fallback to the database if Redis is down (the current implementation throws an error during startup if Redis fails, but runtime errors should be caught).
