// The AI providers. All three accept the same "chat completions" request shape.
// A provider is used only when its key is set; the order here is the fallback order.
const DEFAULT_MODELS = {
  groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
  // Flash-Lite answers in about a second; 3.8 Flash on the free tier timed out in tests
  gemini: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
  cloudflare: ["@cf/google/gemma-4-26b-a4b-it"],
};

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const cloudflareUrl = (accountId) =>
  `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`;

// Reasoning models spend tokens "thinking" before they answer: keep that small or off,
// otherwise a short reply limit can be used up and the reply comes back empty
function groqParams(model) {
  const base = { max_completion_tokens: 900, temperature: 0.6, response_format: { type: "json_object" } };
  if (model.startsWith("openai/gpt-oss")) return { ...base, reasoning_effort: "low", include_reasoning: false };
  if (model.startsWith("qwen/")) return { ...base, reasoning_effort: "none" };
  return base;
}

const list = (value, fallback) => {
  const items = (value || "").split(",").map((item) => item.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

/** @returns {object[][]} one group per configured provider, in fallback order */
function buildTargets(settings) {
  const groups = [];
  if (settings.groqApiKey) {
    groups.push(
      list(settings.groqModels, DEFAULT_MODELS.groq).map((model) => ({
        provider: "groq", model, url: GROQ_URL, key: settings.groqApiKey, params: groqParams(model),
      }))
    );
  }
  if (settings.geminiApiKey) {
    groups.push(
      list(settings.geminiModels, DEFAULT_MODELS.gemini).map((model) => ({
        provider: "gemini", model, url: GEMINI_URL, key: settings.geminiApiKey,
        params: { max_tokens: 900, reasoning_effort: "low", response_format: { type: "json_object" } },
      }))
    );
  }
  if (settings.cloudflareAccountId && settings.cloudflareApiToken) {
    groups.push(
      list(settings.cloudflareModels, DEFAULT_MODELS.cloudflare).map((model) => ({
        provider: "cloudflare", model, url: cloudflareUrl(settings.cloudflareAccountId),
        key: settings.cloudflareApiToken,
        params: { max_tokens: 900, temperature: 0.6, chat_template_kwargs: { enable_thinking: false } },
      }))
    );
  }
  return groups;
}

class ProviderError extends Error {
  constructor(reason, { status = 0, retryAfterMs = 0 } = {}) {
    super(reason);
    this.name = "ProviderError";
    this.reason = reason;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

// Drops reasoning that some models put inside the answer text
const visibleText = (content) =>
  String(content || "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/<think>[\s\S]*$/, "")
    .trim();

/** Calls one model. Returns the reply text or throws ProviderError (never the provider's body). */
async function callTarget(target, messages, { fetchImpl = fetch, timeoutMs }) {
  let response;
  let data;
  try {
    response = await fetchImpl(target.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${target.key}` },
      body: JSON.stringify({ model: target.model, messages, ...target.params }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) data = await response.json();
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new ProviderError("timeout");
    throw new ProviderError(response ? "unreadable response" : "network error");
  }
  if (!response.ok) {
    const seconds = Number(response.headers.get("retry-after"));
    throw new ProviderError(`http ${response.status}`, {
      status: response.status,
      retryAfterMs: Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0,
    });
  }
  const text = visibleText(data?.choices?.[0]?.message?.content);
  if (!text) throw new ProviderError("empty reply");
  return text;
}

module.exports = { buildTargets, callTarget, ProviderError, DEFAULT_MODELS };
