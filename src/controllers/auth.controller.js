import bcrypt from "bcrypt";
import prisma from "../utils/db.js";
import redis from "../utils/redis.js";
import { generateOtp } from "../utils/otp.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";
import {
  signupSchema,
  verifyOtpSchema,
  loginSchema,
  refreshSchema,
} from "../utils/validators.js";
import { sendOtpEmail } from "../utils/otp.js";
import { cacheUser } from "../utils/cache.js";

// Signup: create user in redis with OTP, send OTP to email (console for now)
export async function signup(req, res) {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { name, email, password } = parsed.data;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const otp = generateOtp();

  await redis.set(
    `signup:${email}`,
    JSON.stringify({ name, email, hashedPassword, otp }),
    "EX",
    300, // 5 minutes me expire
  );

  try {
    await sendOtpEmail({
      name,
      email,
      otp,
    });
  } catch (error) {
    console.error("OTP Email Sending Failed:", error);

    return res.status(502).json({
      error: "Unable to send OTP email. Please try again.",
    });
  }

  return res
    .status(200)
    .json({ message: "OTP sent. Please verify to complete signup." });
}

// verify OTP and create user
export async function verifyOtp(req, res) {
  const parsed = verifyOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { email, otp } = parsed.data;

  const raw = await redis.get(`signup:${email}`);
  if (!raw) {
    return res.status(400).json({ error: "OTP expired or signup not found" });
  }

  const data = JSON.parse(raw);
  if (data.otp !== otp) {
    return res.status(400).json({ error: "Invalid OTP" });
  }

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: data.hashedPassword,
      isVerified: true,
    },
  });

  await redis.del(`signup:${email}`);

  return res
    .status(201)
    .json({ message: "Account verified and created", userId: user.id });
}

// Login: verify user credentials, issue access and refresh tokens
export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await cacheUser(user.id, {
    userId: user.id,
    name: user.name,
    email: user.email,
    isVerified: user.isVerified,
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(200).json({ accessToken });
}

// Refresh: verify refresh token, issue new access and refresh tokens, rotate refresh token
export async function refresh(req, res) {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return res.status(401).json({ error: "Refresh token missing" });
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }

  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    include: { user: true },
  });

  if (!storedToken) {
    return res.status(401).json({
      error: "Refresh token not recognized (already used or revoked)",
    });
  }

  const newAccessToken = generateAccessToken(payload.userId);
  const newRefreshToken = generateRefreshToken(payload.userId);

  await prisma.refreshToken.update({
    where: { id: storedToken.id },
    data: {
      token: newRefreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await cacheUser(payload.userId, {
    userId: storedToken.user.id,
    name: storedToken.user.name,
    email: storedToken.user.email,
    isVerified: storedToken.user.isVerified,
  });

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(200).json({ accessToken: newAccessToken });
}

// ME: Get current user info based on access token
export async function getMe(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ user });
  } catch (error) {
    console.error("getMe error:", error);
    res.status(500).json({ message: "Something went wrong" });
  }
}
