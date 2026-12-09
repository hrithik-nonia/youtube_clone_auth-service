import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import prisma from "./utils/db.js";
import authRoutes from "./routes/auth.routes.js";
import cookieParser from "cookie-parser";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());
app.use(cookieParser());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Auth service is running" });
});

app.use("/api/auth", authRoutes);

let server;

async function connectWithRetry(retries = 5, delayMs = 3000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await prisma.$connect();
      return;
    } catch (error) {
      if (attempt === retries) throw error;
      console.warn(
        `DB connect failed (attempt ${attempt}/${retries}), retrying in ${delayMs / 1000}s...`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function startServer() {
  try {
    await connectWithRetry();
    console.log("Database connected");

    server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to database:", error);
    process.exit(1);
  }
}

async function shutdown() {
  console.log("\nShutting down gracefully...");

  if (server) {
    await new Promise((resolve) => server.close(resolve));
    console.log("HTTP server closed");
  }

  await prisma.$disconnect();
  console.log("Database disconnected");

  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
