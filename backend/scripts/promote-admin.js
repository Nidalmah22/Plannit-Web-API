#!/usr/bin/env node
// scripts/promote-admin.js
// LOCAL-ONLY procedure to give an EXISTING account the ADMIN role (or take it away).
// There is deliberately no API or registration option for this.
//
//   npm run admin:promote -- someone@example.com            (dry run: shows what would change)
//   npm run admin:promote -- someone@example.com --confirm  (applies it)
//   npm run admin:promote -- someone@example.com --demote --confirm   (ADMIN -> CUSTOMER)
//
// Safety:
// - Runs only against a database on this machine (localhost / 127.0.0.1 / ::1) and never
//   with NODE_ENV=production.
// - Never creates accounts and never reads or sets passwords: the person registers
//   normally first, then an operator with database access promotes the account.
// - Only a CUSTOMER can be promoted (a PROVIDER keeps their business profile and listings;
//   change such an account deliberately, not with this script).
// - The account's tokenVersion is increased, so existing sessions end and the next login
//   carries the new role.
// - Prints no secrets (no connection string, password hash or token).

require("dotenv").config({ quiet: true });

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fail(message, code = 1) {
  console.error(`promote-admin: ${message}`);
  process.exit(code);
}

function databaseHost() {
  try {
    return new URL(process.env.DATABASE_URL || "").hostname.toLowerCase();
  } catch {
    return "";
  }
}

async function main() {
  const args = process.argv.slice(2);
  const confirm = args.includes("--confirm");
  const demote = args.includes("--demote");
  const unknownFlags = args.filter((a) => a.startsWith("--") && !["--confirm", "--demote"].includes(a));
  const positional = args.filter((a) => !a.startsWith("--"));

  if (unknownFlags.length > 0) fail(`unknown option(s): ${unknownFlags.join(", ")}`);
  if (positional.length !== 1 || !EMAIL_RE.test(positional[0])) {
    fail("usage: npm run admin:promote -- <email> [--demote] [--confirm]");
  }
  const email = positional[0].trim().toLowerCase();

  if (process.env.NODE_ENV === "production") fail("refusing to run with NODE_ENV=production");
  const host = databaseHost();
  if (!LOCAL_HOSTS.has(host)) fail("refusing to run: DATABASE_URL must point to a database on this machine");

  // Loaded only after the checks, so nothing connects to a non-local database
  const { prisma } = require("../lib/prisma");
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, role: true },
    });
    if (!user) fail(`no account with email ${email} (the person must register first)`);

    const from = demote ? "ADMIN" : "CUSTOMER";
    const to = demote ? "CUSTOMER" : "ADMIN";
    if (user.role === to) {
      console.log(`promote-admin: ${email} is already ${to}; nothing to do`);
      return;
    }
    if (user.role !== from) fail(`${email} is ${user.role}; only a ${from} account can be changed to ${to}`);

    if (!confirm) {
      console.log(`promote-admin: DRY RUN: would change ${email} (${user.name}) from ${from} to ${to}.`);
      console.log("promote-admin: run again with --confirm to apply.");
      return;
    }

    const { count } = await prisma.user.updateMany({
      where: { id: user.id, role: from },
      data: { role: to, tokenVersion: { increment: 1 } },
    });
    if (count !== 1) fail("the account changed at the same time; nothing was updated");
    console.log(`promote-admin: ${email} is now ${to}. Existing sessions were signed out.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => fail(err.message || String(err)));
