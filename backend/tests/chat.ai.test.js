// Unit tests for the AI layer (no database, no network): redaction, history trimming,
// provider list, request shapes, and automatic fallback between providers.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { redact } = require("../services/ai/redact");
const { buildTargets, callTarget, ProviderError } = require("../services/ai/providers");
const { createRouter } = require("../services/ai/router");
const { trimHistory, systemPrompt } = require("../services/ai/prompt");

const KEYS = { groqApiKey: "g", geminiApiKey: "m", cloudflareAccountId: "acc", cloudflareApiToken: "c" };

test("redact removes phone numbers and emails", () => {
  for (const text of [
    "رقمي 0791234567 احكيلي",
    "call +962 79 123 4567",
    "٠٧٩١٢٣٤٥٦٧ هذا رقمي",
    "00962-7-9123-4567",
    "06 565 4321",
    "me@example.com",
    "+1 202 555 0143",
  ]) {
    const out = redact(text);
    assert.ok(!/\d{4}|[٠-٩]{4}|@example/.test(out), `${text} -> ${out}`);
  }
});

test("redact keeps budgets, guest counts and dates", () => {
  for (const text of [
    "ميزانيتي 1500 دينار",
    "من 10000 - 20000",
    "1500 2000 3000",
    "بتاريخ 2027-02-02 لـ 250 ضيف",
    "٣٠٠ معزوم",
  ]) {
    assert.equal(redact(text), text);
  }
});

test("targets are ordered Groq, then Gemini, then Cloudflare", () => {
  const groups = buildTargets(KEYS);
  assert.deepEqual(groups.map((g) => g[0].provider), ["groq", "gemini", "cloudflare"]);
  assert.deepEqual(groups[0].map((t) => t.model), ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"]);
});

test("providers without a key are skipped, Cloudflare needs both values", () => {
  assert.deepEqual(buildTargets({}), []);
  assert.deepEqual(buildTargets({ cloudflareApiToken: "c" }), []);
  assert.equal(buildTargets({ geminiApiKey: "m" }).length, 1);
});

test("model lists can be overridden", () => {
  const [groq] = buildTargets({ groqApiKey: "g", groqModels: "a, b ,," });
  assert.deepEqual(groq.map((t) => t.model), ["a", "b"]);
});

const reply = (content) => async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

test("callTarget sends each provider its own request and strips hidden reasoning", async () => {
  const sent = [];
  const fetchImpl = async (url, options) => {
    sent.push({ url, body: JSON.parse(options.body), auth: options.headers.Authorization });
    return reply("<think>secret</think>\nأهلين")();
  };
  for (const group of buildTargets(KEYS)) {
    for (const target of group) {
      assert.equal(await callTarget(target, [{ role: "user", content: "مرحبا" }], { fetchImpl, timeoutMs: 1000 }), "أهلين");
    }
  }
  const by = (model) => sent.find((s) => s.body.model === model);
  assert.equal(by("openai/gpt-oss-120b").url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(by("openai/gpt-oss-120b").body.reasoning_effort, "low");
  assert.equal(by("openai/gpt-oss-120b").body.include_reasoning, false);
  assert.equal(by("qwen/qwen3.8-27b").body.reasoning_effort, "none");
  for (const model of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "gemini-3.5-flash-lite"]) {
    assert.deepEqual(by(model).body.response_format, { type: "json_object" }, model);
  }
  assert.equal(by("gemini-3.5-flash-lite").url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  assert.equal(by("@cf/google/gemma-4-26b-a4b-it").url, "https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions");
  assert.equal(by("@cf/google/gemma-4-26b-a4b-it").auth, "Bearer c");
  // Thinking made Gemma take 8 to 12 seconds, longer than one attempt may last
  assert.deepEqual(by("@cf/google/gemma-4-26b-a4b-it").body.chat_template_kwargs, { enable_thinking: false });
});

test("callTarget reports HTTP errors, empty replies and bad bodies as ProviderError", async () => {
  const [[target]] = buildTargets(KEYS);
  const run = (fetchImpl) => callTarget(target, [], { fetchImpl, timeoutMs: 50 });
  await assert.rejects(run(async () => new Response("no", { status: 429, headers: { "retry-after": "7" } })), (e) => e instanceof ProviderError && e.status === 429 && e.retryAfterMs === 7000);
  await assert.rejects(run(reply("")), ProviderError);
  await assert.rejects(run(reply("<think>only thinking")), ProviderError);
  await assert.rejects(run(async () => new Response("<html>", { status: 200 })), ProviderError);
  await assert.rejects(run(async () => { throw new TypeError("network"); }), ProviderError);
  await assert.rejects(
    run((url, { signal }) => new Promise((_, rej) => {
      // A real request keeps the process alive; AbortSignal.timeout on its own does not
      const hold = setTimeout(() => {}, 1000);
      signal.addEventListener("abort", () => { clearTimeout(hold); rej(signal.reason); });
    })),
    (e) => e instanceof ProviderError && e.reason === "timeout"
  );
});

// A router over fake targets: `behave` decides what each model does
function setup(behave) {
  let now = 0;
  const calls = [];
  const groups = [
    [{ provider: "groq", model: "g1" }, { provider: "groq", model: "g2" }],
    [{ provider: "gemini", model: "m1" }],
    [{ provider: "cloudflare", model: "c1" }],
  ];
  const router = createRouter(groups, {
    now: () => now,
    log: () => {},
    call: async (target) => {
      calls.push(target.model);
      return behave(target.model);
    },
  });
  return { router, calls, tick: (ms) => (now += ms) };
}
const limit = (ms) => { throw new ProviderError("http 429", { status: 429, retryAfterMs: ms }); };

test("requests are spread across the Groq models", async () => {
  const { router, calls } = setup(() => "ok");
  for (let i = 0; i < 4; i++) await router.complete([]);
  assert.deepEqual(calls, ["g1", "g2", "g1", "g2"]);
});

test("the same message moves to the next model, then to Gemini, without failing", async () => {
  const { router, calls } = setup((m) => (m.startsWith("g") ? limit(60000) : "من جيمناي"));
  assert.deepEqual(await router.complete([]), { reply: "من جيمناي" });
  assert.deepEqual(calls, ["g1", "g2", "m1"]);
});

test("a limited model is left alone until its limit resets", async () => {
  let limited = true;
  const { router, calls, tick } = setup((m) => (limited && m.startsWith("g") ? limit(60000) : m));
  await router.complete([]);
  calls.length = 0;
  await router.complete([]);
  assert.deepEqual(calls, ["m1"]);
  limited = false;
  tick(61000);
  calls.length = 0;
  await router.complete([]);
  assert.ok(calls[0].startsWith("g"));
});

test("when everything fails the result is null, and a later request still tries", async () => {
  let down = true;
  const { router, calls } = setup((m) => {
    if (down) throw new ProviderError("http 500", { status: 500 });
    return m;
  });
  assert.equal(await router.complete([]), null);
  assert.equal(calls.length, 4);
  down = false;
  calls.length = 0;
  assert.ok((await router.complete([])).reply);
  assert.equal(calls.length, 1);
});

test("a rejected reply goes to the next model, which is not set aside", async () => {
  const { router, calls } = setup((m) => (m === "g1" ? "bad" : "good"));
  const accept = (reply) => reply !== "bad";
  assert.deepEqual(await router.complete([], { accept }), { reply: "good" });
  assert.deepEqual(calls, ["g1", "g2"]);
  calls.length = 0;
  await router.complete([]);
  assert.deepEqual(calls, ["g2"]);
});

test("when every reply is rejected the router says so", async () => {
  const { router } = setup(() => "bad");
  assert.deepEqual(await router.complete([], { accept: () => false }), { rejected: true });
});

test("no providers configured gives null", async () => {
  assert.equal(await createRouter([], { log: () => {} }).complete([]), null);
});

test("the router stops at its overall deadline", async () => {
  let now = 0;
  const calls = [];
  const router = createRouter([[{ model: "a" }, { model: "b" }, { model: "c" }]], {
    now: () => now,
    log: () => {},
    deadlineMs: 20000,
    call: async (t) => {
      calls.push(t.model);
      now += 12000;
      throw new ProviderError("timeout");
    },
  });
  assert.equal(await router.complete([]), null);
  assert.equal(calls.length, 2);
});

test("history is trimmed: recent messages only, redacted, starting with the user", () => {
  const long = "x".repeat(4000);
  const messages = [
    { role: "assistant", content: "greeting" },
    { role: "user", content: long },
    { role: "assistant", content: long },
    { role: "user", content: "رقمي 0791234567" },
  ];
  const out = trimHistory(messages);
  assert.equal(out[0].role, "user");
  assert.ok(out.reduce((n, m) => n + m.content.length, 0) <= 6000);
  assert.ok(!out.at(-1).content.includes("0791234567"));
  assert.equal(trimHistory([{ role: "assistant", content: "hi" }, { role: "user", content: "a" }]).length, 1);
});

test("the system prompt forbids inventing vendors and confirming bookings", () => {
  const prompt = systemPrompt({ language: "ar", now: new Date("2026-12-24T22:30:00Z") });
  assert.match(prompt, /never invent/i);
  assert.match(prompt, /cannot book/i);
  assert.match(prompt, /2026-12-25/); // Amman date, not UTC
});

test("when the ready models fail, ones resting after a passing fault are tried too, not rate-limited ones", async () => {
  let now = 0;
  const calls = [];
  const faults = { a: new ProviderError("http 500", { status: 500 }), b: new ProviderError("http 429", { status: 429 }) };
  const router = createRouter([[{ model: "a" }, { model: "b" }], [{ model: "c" }]], {
    now: () => now,
    log: () => {},
    call: async (t) => {
      calls.push(t.model);
      if (faults[t.model]) throw faults[t.model];
      return "ok";
    },
  });
  await router.complete([]); // a and b are set aside, c answers
  delete faults.a;
  faults.c = new ProviderError("timeout");
  calls.length = 0;
  now = 1000;
  assert.deepEqual(await router.complete([]), { reply: "ok" });
  assert.deepEqual(calls, ["c", "a"]);
});
