import db from "../../../../db/db.config.js";
import { GoogleGenAI } from "@google/genai";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash-lite";

const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export const getRecentConversationRows = async (sessionId, limit = 10) => {
  const safeLimit = Math.min(
    100,
    Math.max(1, Number.parseInt(limit, 10) || 20),
  );

  const [rows] = await db.execute(
    `SELECT id, role, content, created
     FROM conversations
     WHERE session_id = ?
     ORDER BY id DESC
     LIMIT ${safeLimit}`,
    [sessionId],
  );

  return rows.reverse();
};

const generateAssistantAnswer = async ({ historyRows, question }) => {
  const formattedHistory = historyRows.map((row) => ({
    role: row.role === "assistant" ? "model" : "user",
    parts: [{ text: row.content }],
  }));

  const chat = geminiClient.chats.create({
    model: GEMINI_MODEL,
    config: {
      maxOutputTokens: 1024,
      systemInstruction:
        "Answer only questions about programming, software engineering, computer science, and IT. Politely redirect unrelated questions to those topics.",
    },
    history: formattedHistory,
  });

  const result = await chat.sendMessage({ message: question });

  if (!result.text?.trim()) {
    const error = new Error("Could not generate a response");
    error.status = 502;
    throw error;
  }

  return {
    text: result.text,
    totalTokens: result.usageMetadata?.totalTokenCount ?? 0,
  };
};

export async function createConversationService(sessionId, question) {
  if (
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 2000
  ) {
    const error = new Error("Please enter a question of 1 to 2000 characters.");
    error.status = 400;
    throw error;
  }

  question = question.trim();

  const historyRows = await getRecentConversationRows(sessionId, 10);

  const { text, totalTokens } = await generateAssistantAnswer({
    historyRows,
    question,
  });

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [userResult] = await connection.execute(
      "INSERT INTO conversations (session_id, content, role) VALUES (?, ?, ?)",
      [sessionId, question, "user"],
    );

    const [assistantResult] = await connection.execute(
      "INSERT INTO conversations (session_id, role, content, token_count) VALUES (?, ?, ?, ?)",
      [sessionId, "assistant", text, totalTokens],
    );

    await connection.commit();

    return {
      userConversation: {
        id: userResult.insertId,
        role: "user",
        content: question,
      },
      assistantConversation: {
        id: assistantResult.insertId,
        role: "assistant",
        content: text,
        tokenCount: totalTokens,
      },
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
