import express from "express";
import helmet from "helmet";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./utils/db.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Auth service is running" });
});

let server;

async function startServer() {
  try {
    await prisma.$connect();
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
    server.close(() => {
      console.log("HTTP server closed");
    });
  }

  await prisma.$disconnect();
  console.log("Database disconnected");

  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
