// Behind a hosting proxy every visitor arrives from the proxy's address unless it is trusted.
process.env.TRUST_PROXY = "1";
require("dotenv").config({ quiet: true });

const { test } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");

test("the number of proxies in front of the server can be set", () => {
  assert.equal(app.get("trust proxy"), 1);
});
