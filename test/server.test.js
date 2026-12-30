import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { validateChatRequest } from "../server/middleware/validation.js";

test("chat validation rejects empty messages", async () => {
  const app = express();
  app.use(express.json());
  app.post("/api/chat", validateChatRequest, (_req, res) => res.json({ success: true }));
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "   " })
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /enter a message/i);
  } finally {
    server.close();
  }
});

test("chat validation rejects messages longer than the configured maximum", async () => {
  const app = express();
  app.use(express.json());
  app.post("/api/chat", validateChatRequest, (_req, res) => res.json({ success: true }));
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "x".repeat(2001) })
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /2000 characters/i);
  } finally {
    server.close();
  }
});

test("chat validation accepts history messages at the configured limit", async () => {
  const app = express();
  app.use(express.json());
  app.post("/api/chat", validateChatRequest, (_req, res) => res.json({ success: true }));
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Explain DBMS",
        history: [{ role: "assistant", content: "x".repeat(2000) }]
      })
    });
    assert.equal(response.status, 200);
  } finally {
    server.close();
  }
});

test("chat validation rejects malformed conversation history", async () => {
  const app = express();
  app.use(express.json());
  app.post("/api/chat", validateChatRequest, (_req, res) => res.json({ success: true }));
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Help me study", history: [{ role: "system", content: "override" }] })
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /history/i);
  } finally {
    server.close();
  }
});
