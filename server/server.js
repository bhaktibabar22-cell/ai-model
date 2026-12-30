import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chatRateLimiter } from "./middleware/rateLimiter.js";
import { validateChatRequest } from "./middleware/validation.js";
import { generateReply } from "./gemini.js";

const app = express();
const port = Number.parseInt(process.env.PORT ?? "3000", 10) || 3000;
const bodyLimit = process.env.MAX_BODY_SIZE || "10kb";
const currentDir = path.dirname(fileURLToPath(import.meta.url));

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
app.use(express.json({ limit: bodyLimit }));

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    status: "ok",
    mode: process.env.GEMINI_API_KEY
      ? "gemini"
      : process.env.NODE_ENV === "production"
        ? "unconfigured"
        : "demo",
    maxInputLength: Number.parseInt(process.env.MAX_INPUT_LENGTH ?? "2000", 10) || 2000
  });
});

app.get("/api/sample-data", async (_req, res, next) => {
  try {
    const sampleData = await readFile(path.resolve(currentDir, "../data/sample-data.json"), "utf8");
    res.type("application/json").send(sampleData);
  } catch (error) {
    next(error);
  }
});

app.post("/api/chat", chatRateLimiter, validateChatRequest, async (req, res) => {
  try {
    const result = await generateReply(req.body.message, req.body.history ?? []);
    res.json({ success: true, reply: result.reply, ...(result.demo ? { demo: true } : {}) });
  } catch (error) {
    const knownErrors = {
      MISSING_API_KEY: [503, "AI assistant is not configured. Please contact the site administrator."],
      INVALID_API_KEY: [503, "The AI service is not configured correctly. Please contact the site administrator."],
      AI_QUOTA: [429, "AI usage limit reached. Please try again later."],
      AI_TIMEOUT: [504, "The AI service took too long to respond. Please try again."],
      INVALID_AI_RESPONSE: [502, "The AI service returned an unusable response. Please try again."],
      AI_UNAVAILABLE: [502, "The AI service is temporarily unavailable. Please try again."]
    };
    const [status, message] = knownErrors[error.code] ?? [
      500,
      "Something went wrong. Please try again later."
    ];
    console.error("Chat request failed:", error.code || "UNEXPECTED_ERROR");
    res.status(status).json({ success: false, error: message });
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, error: "API endpoint not found." });
});

app.use(express.static(path.resolve(currentDir, "../public")));

app.use((error, _req, res, _next) => {
  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      error: "Request is too large. Please shorten your message and try again."
    });
  }
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ success: false, error: "Request body must be valid JSON." });
  }
  console.error("Request failed:", error.type || "UNEXPECTED_ERROR");
  return res.status(500).json({ success: false, error: "Something went wrong. Please try again." });
});

app.listen(port, () => {
  console.log(`Student AI Assistant is running at http://localhost:${port}`);
  if (!process.env.GEMINI_API_KEY && process.env.NODE_ENV !== "production") {
    console.log("Gemini API key not set; chat is running in clearly labeled demo mode.");
  }
});
