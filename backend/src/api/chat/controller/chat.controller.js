import {
  createConversationService,
  getRecentConversationRows,
} from "../service/chat.service.js";

export async function createConversationController(req, res) {
  const { question } = req.body;

  const result = await createConversationService(req.sessionId, question);

  res.status(201).json({
    success: true,
    message: "Conversation posted successfully",
    data: result,
  });
}

export async function getConversationsController(req, res) {
  const result = await getRecentConversationRows(req.sessionId, 100);

  res.status(200).json({
    success: true,
    message: "Conversations fetched successfully",
    data: result,
  });
}
