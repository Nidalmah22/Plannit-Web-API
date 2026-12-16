
// routes/index.js
// Central API router, mounted at /api in app.js.
// Each feature adds one line here.

const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const eventsRoutes = require("./events.routes");
const budgetRoutes = require("./budget.routes");
const expensesRoutes = require("./expenses.routes");
const tasksRoutes = require("./tasks.routes");
const guestsRoutes = require("./guests.routes");
const dashboardRoutes = require("./dashboard.routes");
const usersRoutes = require("./users.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/users", usersRoutes);

// Event sub-resources are mounted BEFORE /events so they are matched first
router.use("/events/:eventId/budget", budgetRoutes);
router.use("/events/:eventId/expenses", expensesRoutes);
router.use("/events/:eventId/tasks", tasksRoutes);
router.use("/events/:eventId/guests", guestsRoutes);
router.use("/events", eventsRoutes);

module.exports = router;
