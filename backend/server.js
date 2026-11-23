
const config = require("./config/env");
const app = require("./app");
const { disconnectPrisma } = require("./lib/prisma");

const server = app.listen(config.port, () => {
  console.log(
    `PLANNIT Server is running on port ${config.port} (${config.env})`
  );
});

// Handle server startup errors
server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${config.port} is already in use. Stop the other process or change PORT in .env.`
    );
  } else {
    console.error("Failed to start server:", error);
  }

  process.exit(1);
});

// Graceful shutdown
let isShuttingDown = false;

function shutdown(reason, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n${reason} - shutting down...`);

  const forceExit = setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);

  forceExit.unref();

  server.close(async () => {
    await disconnectPrisma();
    console.log("Server closed.");
    process.exit(exitCode);
  });
}

process.on("SIGINT", () => shutdown("SIGINT received"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  shutdown("Unhandled rejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  shutdown("Uncaught exception", 1);
});
