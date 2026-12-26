// The AI planner chat (/api/chat on the PLANNIT backend, signed-in users only).
// The server keeps each account's conversation, so only the new message is sent.
import { apiRequest } from "./http";

/**
 * @returns {Promise<{ reply: string | null, mode: "live" | "unavailable" }>}
 * @throws {ApiError} when the request itself fails (offline, signed out, too many messages)
 */
export function sendChat(message, language) {
  return apiRequest("/chat", { method: "POST", body: { message, language }, timeout: 30000 });
}

/** @returns {Promise<{ messages: { id: string, role: "user" | "assistant", content: string, createdAt: string, suggestions?: object[] }[], details: object }>} */
export function getChatHistory() {
  return apiRequest("/chat/history");
}

export function clearChatHistory() {
  return apiRequest("/chat/history", { method: "DELETE" });
}

// Keeps the "request sent" line in the saved conversation
export function noteChatBooking(bookingId, language) {
  return apiRequest("/chat/booked", { method: "POST", body: { bookingId, language } });
}
