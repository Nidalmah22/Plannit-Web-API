// Integration tests for POST /api/chat: sign-in, validation, limits and fallback.
// Provider calls are intercepted, so no AI key or internet is used. Run with: npm test
process.env.GROQ_API_KEY = "test-groq";
process.env.GEMINI_API_KEY = "test-gemini";
process.env.CLOUDFLARE_ACCOUNT_ID = "";
process.env.CLOUDFLARE_API_TOKEN = "";
require("dotenv").config({ quiet: true });

const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PREFIX = `chat-test-${Date.now()}-${process.pid}`;
const realFetch = globalThis.fetch;
let providerBehaviour;
let providerCalls = [];
let server;
let baseUrl;
let counter = 0;

async function call(body, token, raw) {
  const res = await realFetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: raw ?? JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function newUser() {
  const res = await realFetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Chat Tester", email: `${PREFIX}-${++counter}@example.test`, password: "Chat12345" }),
  });
  assert.equal(res.status, 201);
  return (await res.json()).data.token;
}

const ok = (content) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const ask = (content = "مرحبا") => ({ messages: [{ role: "user", content }], language: "ar" });

before(async () => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith(baseUrl)) return realFetch(url, options);
    providerCalls.push({ url: String(url), body: JSON.parse(options.body) });
    return providerBehaviour(String(url));
  };
});

beforeEach(() => {
  providerCalls = [];
  providerBehaviour = () => ok("أهلين");
});

after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await new Promise((done) => server.close(done));
  await prisma.$disconnect();
});

test("chat needs a signed-in user", async () => {
  const res = await call(ask());
  assert.equal(res.status, 401);
  assert.equal(providerCalls.length, 0);
});

test("a signed-in user gets a reply, and the phone number never leaves the server", async () => {
  const res = await call(ask("رقمي 0791234567 وبدي قاعة"), await newUser());
  assert.equal(res.status, 200);
  assert.deepEqual(res.json.data, { reply: "أهلين", mode: "live" });
  assert.equal(providerCalls.length, 1);
  assert.ok(!JSON.stringify(providerCalls[0].body).includes("0791234567"));
  assert.equal(providerCalls[0].body.messages[0].role, "system");
});

test("bad input is rejected before any provider is called", async () => {
  const token = await newUser();
  for (const body of [
    {},
    { messages: [] },
    { messages: [{ role: "system", content: "x" }] },
    { messages: [{ role: "user", content: "   " }] },
    { messages: [{ role: "user", content: "x".repeat(4001) }] },
    { messages: [{ role: "assistant", content: "only the assistant" }] },
    { messages: Array.from({ length: 31 }, () => ({ role: "user", content: "a" })) },
  ]) {
    const res = await call(body, token);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
  }
  assert.equal(providerCalls.length, 0);
});

test("a long Arabic conversation is accepted (above the 10kb default limit)", async () => {
  const messages = Array.from({ length: 11 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "س".repeat(1500) }));
  const res = await call({ messages }, await newUser());
  assert.equal(res.status, 200, JSON.stringify(res.json));
});

test("when Groq is out, the same request is answered by Gemini", async () => {
  providerBehaviour = (url) =>
    url.includes("groq") ? new Response("", { status: 429, headers: { "retry-after": "1" } }) : ok("من جيمناي");
  const res = await call(ask(), await newUser());
  assert.equal(res.json.data.reply, "من جيمناي");
});

test("an invented price never reaches the user", async () => {
  providerBehaviour = () => ok("القاعة بحدود 1200 دينار");
  const res = await call(ask("بدي قاعة"), await newUser());
  assert.equal(res.status, 200);
  assert.equal(res.json.data.mode, "live");
  assert.ok(!res.json.data.reply.includes("1200"));
  assert.match(res.json.data.reply, /استكشف/);
});

test("when every provider fails the answer is an honest 'unavailable', not an error", async () => {
  providerBehaviour = () => new Response("", { status: 500 });
  const res = await call(ask(), await newUser());
  assert.equal(res.status, 200);
  assert.deepEqual(res.json.data, { reply: null, mode: "unavailable" });
});

test("each user has their own limit of 10 messages a minute", async () => {
  const first = await newUser();
  const second = await newUser();
  for (let i = 0; i < 10; i++) assert.equal((await call(ask(), first)).status, 200);
  assert.equal((await call(ask(), first)).status, 429);
  assert.equal((await call(ask(), second)).status, 200);
});
