// The AI planner chat (POST /api/chat on the PLANNIT backend, signed-in users only).
import { apiRequest } from "./http";

const MAX_MESSAGES = 12;
const MAX_CHARS = 4000;

/**
 * @param {{ role: "user" | "assistant", content: string }[]} messages
 * @param {"en" | "ar"} language
 * @returns {Promise<{ reply: string | null, mode: "live" | "unavailable" }>}
 * @throws {ApiError} when the request itself fails (offline, signed out, too many messages)
 */
export function sendChat(messages, language) {
  const recent = messages
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  return apiRequest("/chat", {
    method: "POST",
    body: { messages: recent, language },
    timeout: 30000,
  });
}
