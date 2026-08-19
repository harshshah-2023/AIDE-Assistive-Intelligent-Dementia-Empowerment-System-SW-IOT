let latestMessage = null;

const ALLOWED_PRIORITIES = ["NORMAL", "INFO", "WARNING", "CRITICAL"];
const MAX_MESSAGE_CHARS = 60;

function saveMessage(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { success: false, message: "Payload must be a JSON object" };
  }

  const message = typeof payload.message === "string" ? payload.message.trim() : "";

  if (!message) {
    return { success: false, message: "message is required" };
  }

  if (message.length > MAX_MESSAGE_CHARS) {
    return { success: false, message: `message must be ${MAX_MESSAGE_CHARS} characters or fewer` };
  }

  const record = {
    message,
    line1: typeof payload.line1 === "string" ? payload.line1.trim() : "",
    line2: typeof payload.line2 === "string" ? payload.line2.trim() : "",
    priority: ALLOWED_PRIORITIES.includes(payload.priority) ? payload.priority : "NORMAL",
    durationSeconds: Number.isFinite(Number(payload.durationSeconds)) ? Number(payload.durationSeconds) : 10,
    createdAt: payload.createdAt || new Date().toISOString(),
    serverReceivedAt: new Date().toISOString(),
  };

  latestMessage = record;

  return { success: true, data: record };
}

function getLatestMessage() {
  return latestMessage;
}

module.exports = {
  saveMessage,
  getLatestMessage,
};
