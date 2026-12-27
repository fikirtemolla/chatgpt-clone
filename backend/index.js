import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

import db from "./db/db.config.js";
import { errorHandler } from "./src/middleware/error.handler.js";
import mainRouter from "./src/api/main.routes.js";

const app = express();
const PORT = process.env.PORT || 5001;
const production = process.env.NODE_ENV === "production";

const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

const cookieName = production ? "__Host-fikirte_chat" : "fikirte_chat";

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");

  if (req.method === "POST" && !req.is("application/json")) {
    return res.status(415).json({
      message: "JSON content is required.",
    });
  }

  let sessionId = req.cookies[cookieName];

  if (
    typeof sessionId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      sessionId,
    )
  ) {
    sessionId = randomUUID();

    res.cookie(cookieName, sessionId, {
      httpOnly: true,
      secure: production,
      sameSite: "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  req.sessionId = sessionId;
  next();
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.sessionId,
  skip: (req) => req.method !== "POST",
  message: {
    message: "Too many requests. Please try again in a minute.",
  },
});

const dailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 100,
  keyGenerator: () => "global",
  skip: (req) => req.method !== "POST",
  message: {
    message: "The daily demo limit has been reached.",
  },
});

app.use("/api", dailyLimiter, chatLimiter, mainRouter);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "Not found" });
});

app.use(express.static(dist));

app.get(/.*/, (req, res) => {
  res.sendFile(path.join(dist, "index.html"));
});

app.use(errorHandler);

async function startServer() {
  try {
    const connection = await db.getConnection();
    connection.release();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Error starting server:", error.message);
    await db.end();
    process.exitCode = 1;
  }
}

startServer();
