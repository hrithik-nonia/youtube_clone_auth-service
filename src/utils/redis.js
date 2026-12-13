import Redis from "ioredis";

const redis = new Redis({
  host: "shared_redis",
  port: 6379,
  password: process.env.REDIS_PASSWORD,
});

redis.on("connect", () => console.log("Redis connected"));
redis.on("error", (err) => console.error("Redis error:", err));

export default redis;
