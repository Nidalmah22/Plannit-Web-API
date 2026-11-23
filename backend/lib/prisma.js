// lib/prisma.js
// One shared PrismaClient for the whole backend.
// Node caches modules, so every file that requires this one gets the same instance.

const { PrismaClient } = require("@prisma/client");
const config = require("../config/env");

const prisma = new PrismaClient({
  // Use the DATABASE_URL already validated in config/env.js
  datasourceUrl: config.databaseUrl,
  // Development: show warnings and errors. Production: errors only.
  log: config.isDevelopment ? ["warn", "error"] : ["error"],
});

// Close database connections cleanly (used on server shutdown).
async function disconnectPrisma() {
  try {
    await prisma.$disconnect();
  } catch (error) {
    console.error("Error while disconnecting Prisma:", error.message);
  }
}

module.exports = { prisma, disconnectPrisma };