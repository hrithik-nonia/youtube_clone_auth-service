import redis from "./redis.js";

export async function cacheUser(userId, userData) {
  await redis.set(
    `user_cache:${userId}`,
    JSON.stringify(userData),
    "EX",
    900, // 15 minutes, access token jitna hi
  );
}
