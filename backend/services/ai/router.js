// Picks which model answers. Requests are spread across the models of the first provider;
// a model that fails or hits its limit is set aside for a while, and the same message
// moves straight on to the next one.
const { callTarget } = require("./providers");

const DEADLINE_MS = 20000; // the browser gives up at 30s
const ATTEMPT_MS = 9000;

function cooldownMs(error) {
  if (error.status === 429) return Math.min(error.retryAfterMs || 60000, 60 * 60 * 1000);
  // Wrong key or model name: it will not fix itself soon
  if ([401, 403, 404].includes(error.status)) return 10 * 60 * 1000;
  return 30000;
}

function createRouter(groups, { call, now = Date.now, log = console.warn, deadlineMs = DEADLINE_MS } = {}) {
  const callOne = call || ((target, messages, options) => callTarget(target, messages, options));
  const all = groups.flat();
  const readyAt = new Map();
  const turn = groups.map(() => 0);

  function candidates() {
    const ordered = [];
    groups.forEach((group, index) => {
      const ready = group.filter((target) => (readyAt.get(target) || 0) <= now());
      if (!ready.length) return;
      const start = turn[index] % ready.length;
      ordered.push({ index, targets: [...ready.slice(start), ...ready.slice(0, start)] });
    });
    return ordered;
  }

  return {
    /** @returns {Promise<{reply: string} | null>} null when no model could answer */
    async complete(messages) {
      const started = now();
      let queue = candidates().flatMap(({ index, targets }) => targets.map((target) => ({ index, target })));
      // Everything is set aside: still try the one closest to being ready, instead of giving up
      if (!queue.length && all.length) {
        const target = [...all].sort((a, b) => readyAt.get(a) - readyAt.get(b))[0];
        queue = [{ index: groups.findIndex((g) => g.includes(target)), target }];
      }
      const counted = new Set();

      for (const { index, target } of queue) {
        const left = deadlineMs - (now() - started);
        if (left < 1000) break;
        if (!counted.has(index)) {
          counted.add(index);
          turn[index] += 1;
        }
        try {
          const reply = await callOne(target, messages, { timeoutMs: Math.min(ATTEMPT_MS, left) });
          readyAt.delete(target);
          return { reply };
        } catch (error) {
          readyAt.set(target, now() + cooldownMs(error));
          // Names only: never the conversation or the provider's answer
          log(`[ai] ${target.provider}/${target.model} failed: ${error.reason || error.message}`);
        }
      }
      return null;
    },
  };
}

module.exports = { createRouter };
