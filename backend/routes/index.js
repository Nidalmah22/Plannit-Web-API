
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
const categoriesRoutes = require("./categories.routes");
const providerRoutes = require("./provider.routes");
const listingsRoutes = require("./listings.routes");
const adminRoutes = require("./admin.routes");
const bookingsRoutes = require("./bookings.routes");
const notificationsRoutes = require("./notifications.routes");
const chatRoutes = require("./chat.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/users", usersRoutes);

// Marketplace
router.use("/categories", categoriesRoutes); // public, read-only
router.use("/listings", listingsRoutes); // public, read-only (approved listings only)
router.use("/provider", providerRoutes); // PROVIDER role only
router.use("/admin", adminRoutes); // ADMIN role only
router.use("/bookings", bookingsRoutes); // CUSTOMER role only (providers: /provider/bookings)

// In-app notifications (any signed-in user; own notifications only)
router.use("/notifications", notificationsRoutes);

// AI planner chat (any signed-in user)
router.use("/chat", chatRoutes);

// Event sub-resources are mounted BEFORE /events so they are matched first
router.use("/events/:eventId/budget", budgetRoutes);
router.use("/events/:eventId/expenses", expensesRoutes);
router.use("/events/:eventId/tasks", tasksRoutes);
router.use("/events/:eventId/guests", guestsRoutes);
router.use("/events", eventsRoutes);

module.exports = router;
