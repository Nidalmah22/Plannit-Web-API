// The conversation is saved for each account: it survives a reload, "new chat" clears it,
// and no account can see another's. Provider calls are intercepted.
process.env.GROQ_API_KEY = "test-groq";
process.env.GEMINI_API_KEY = "";
process.env.CLOUDFLARE_ACCOUNT_ID = "";
process.env.CLOUDFLARE_API_TOKEN = "";
require("dotenv").config({ quiet: true });

const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PREFIX = `chat-history-${Date.now()}-${process.pid}`;
const realFetch = globalThis.fetch;
let behaviour;
let sent = [];
let server;
let baseUrl;
let counter = 0;

async function call(method, path, token, body) {
  const res = await realFetch(`${baseUrl}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}
const say = (token, message) => call("POST", "/chat", token, { message, language: "ar" });
const history = async (token) => (await call("GET", "/chat/history", token)).json.data.messages;
const contents = (messages) => messages.map((m) => [m.role, m.content]);
const ok = (content) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

async function newUser() {
  const res = await call("POST", "/auth/register", null, {
    name: "History Tester", email: `${PREFIX}-${++counter}@example.test`, password: "Chat12345",
  });
  assert.equal(res.status, 201);
  return res.json.data.token;
}

before(async () => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith(baseUrl)) return realFetch(url, options);
    sent.push(JSON.parse(options.body).messages);
    return behaviour();
  };
});
beforeEach(() => {
  sent = [];
  behaviour = () => ok("أهلين");
});
after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await new Promise((done) => server.close(done));
  await prisma.$disconnect();
});

test("history and clearing need a signed-in user", async () => {
  assert.equal((await call("GET", "/chat/history")).status, 401);
  assert.equal((await call("DELETE", "/chat/history")).status, 401);
});

test("messages are saved in order and sent to the model next time", async () => {
  const token = await newUser();
  await say(token, "بدي خطوبة");
  behaviour = () => ok("وين؟");
  await say(token, "200 معزوم");
  assert.deepEqual(contents(await history(token)), [
    ["user", "بدي خطوبة"], ["assistant", "أهلين"], ["user", "200 معزوم"], ["assistant", "وين؟"],
  ]);
  // Earlier answers go back in the format the model is asked to write
  assert.deepEqual(sent[1].slice(1).map((m) => m.content), ["بدي خطوبة", JSON.stringify({ reply: "أهلين", details: {} }), "200 معزوم"]);
});

test("a saved phone number is still removed before it reaches the model", async () => {
  const token = await newUser();
  await say(token, "رقمي 0791234567");
  await say(token, "تمام");
  assert.ok(!JSON.stringify(sent).includes("0791234567"));
});

test("each account sees only its own conversation", async () => {
  const first = await newUser();
  const second = await newUser();
  await say(first, "سر الأول");
  assert.deepEqual(await history(second), []);
  await say(second, "مرحبا");
  assert.ok(!JSON.stringify(sent[1]).includes("سر الأول"));
  await call("DELETE", "/chat/history", second);
  assert.equal((await history(first)).length, 2);
});

test("new chat clears the saved conversation", async () => {
  const token = await newUser();
  await say(token, "بدي خطوبة");
  assert.equal((await call("DELETE", "/chat/history", token)).status, 200);
  assert.deepEqual(await history(token), []);
});

test("nothing is saved when no model could answer, so a retry does not repeat it", async () => {
  const token = await newUser();
  behaviour = () => new Response("", { status: 500 });
  assert.equal((await say(token, "مرحبا")).json.data.mode, "unavailable");
  assert.deepEqual(await history(token), []);
});

test("only the latest 50 messages are returned", async () => {
  const token = await newUser();
  const { id } = (await call("GET", "/auth/me", token)).json.data.user;
  await prisma.chatMessage.createMany({
    data: Array.from({ length: 60 }, (_, i) => ({
      userId: id, role: "USER", content: `m${i}`, createdAt: new Date(Date.now() - (60 - i) * 1000),
    })),
  });
  const messages = await history(token);
  assert.equal(messages.length, 50);
  assert.equal(messages[0].content, "m10");
  assert.equal(messages.at(-1).content, "m59");
});

const json = (reply, details) => ok(JSON.stringify({ reply, details }));
const details = async (token) => (await call("GET", "/chat/history", token)).json.data.details;

test("event details are remembered, corrected, private and cleared with the chat", async () => {
  const token = await newUser();
  behaviour = () => json("مبروك! وين؟", { eventType: "engagement", guests: 200 });
  const first = await say(token, "خطوبة لميتين");
  assert.equal(first.json.data.reply, "مبروك! وين؟");
  assert.deepEqual(first.json.data.details, { eventType: "engagement", guests: 200 });
  behaviour = () => json("تمام", { city: "باربد", guests: 80 });
  await say(token, "باربد، وخليهم 80");
  assert.deepEqual(await details(token), { eventType: "engagement", guests: 80, city: "irbid" });
  assert.match(sent[1][0].content, /"guests":200/);
  assert.deepEqual(await details(await newUser()), {});
  await call("DELETE", "/chat/history", token);
  assert.deepEqual(await details(token), {});
});

test("a budget said in words can be repeated back as a number", async () => {
  const token = await newUser();
  behaviour = () => json("تمام، سقفك 1500 دينار. كم معزوم؟", { budget: 1500 });
  const res = await say(token, "معي الف ونص");
  assert.equal(res.json.data.reply, "تمام، سقفك 1500 دينار. كم معزوم؟");
});

test("raw or broken model output is never shown to the user", async () => {
  const token = await newUser();
  behaviour = () => ok('{"reply": "cut');
  const res = await say(token, "مرحبا");
  assert.ok(!String(res.json.data.reply).includes("{"));
});
