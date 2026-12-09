import jwt from "jsonwebtoken";

export function generateAccessToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_ACCESS_SECRET, {
    algorithm: process.env.ALGORITHM || "HS256",
    expiresIn: process.env.ACCESS_TOKEN_EXPIRATION || "15m",
  });
}

export function generateRefreshToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    algorithm: process.env.ALGORITHM || "HS256",
    expiresIn: process.env.REFRESH_TOKEN_EXPIRATION || "7d",
  });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    algorithms: [process.env.ALGORITHM || "HS256"],
  });
}
