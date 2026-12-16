
const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { ensureEventOwned } = require("./events.service");

const taskSelect = {
  id: true,
  title: true,
  description: true,
  isCompleted: true,
  priority: true,
  dueDate: true,
  createdAt: true,
  updatedAt: true,
};

const taskOrderBy = [
  { isCompleted: "asc" },
  { dueDate: { sort: "asc", nulls: "last" } },
  { createdAt: "desc" },
  { id: "desc" },
];

function startOfTodayUtc() {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

async function buildTaskSummary(eventId) {
  const [total, completed, overdue] = await Promise.all([
    prisma.task.count({ where: { eventId } }),
    prisma.task.count({ where: { eventId, isCompleted: true } }),
    prisma.task.count({
      where: {
        eventId,
        isCompleted: false,
        dueDate: { lt: startOfTodayUtc() },
      },
    }),
  ]);

  return {
    total,
    completed,
    pending: total - completed,
    overdue,
  };
}

async function findTaskOrThrow(eventId, taskId) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, eventId },
    select: { id: true },
  });

  if (!task) {
    throw ApiError.notFound("Task not found");
  }

  return task;
}

async function listTasks(userId, eventId, { status, priority } = {}) {
  await ensureEventOwned(userId, eventId);

  const where = { eventId };

  if (status === "completed") where.isCompleted = true;
  if (status === "pending") where.isCompleted = false;
  if (priority) where.priority = priority;

  const [tasks, summary] = await Promise.all([
    prisma.task.findMany({
      where,
      select: taskSelect,
      orderBy: taskOrderBy,
    }),
    buildTaskSummary(eventId),
  ]);

  return { tasks, summary };
}

async function createTask(userId, eventId, data) {
  await ensureEventOwned(userId, eventId);

  const task = await prisma.task.create({
    data: {
      eventId,
      title: data.title,
      description: data.description ?? null,
      priority: data.priority,
      dueDate: data.dueDate ?? null,
    },
    select: taskSelect,
  });

  const summary = await buildTaskSummary(eventId);

  return { task, summary };
}

async function updateTask(userId, eventId, taskId, data) {
  await ensureEventOwned(userId, eventId);
  await findTaskOrThrow(eventId, taskId);

  const task = await prisma.task.update({
    where: { id: taskId },
    data,
    select: taskSelect,
  });

  const summary = await buildTaskSummary(eventId);

  return { task, summary };
}

async function deleteTask(userId, eventId, taskId) {
  await ensureEventOwned(userId, eventId);
  await findTaskOrThrow(eventId, taskId);

  await prisma.task.delete({
    where: { id: taskId },
  });

  const summary = await buildTaskSummary(eventId);

  return { summary };
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  buildTaskSummary,
};
