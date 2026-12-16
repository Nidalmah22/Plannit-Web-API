
const { z } = require("zod");
const { idSchema } = require("./budget.validators");
const { eventDateSchema } = require("./events.validators");

const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];
const DEFAULT_PRIORITY = "MEDIUM";

const titleSchema = z
  .string({ error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(200, "Title must be at most 200 characters");

const descriptionSchema = z
  .string({ error: "Description must be text" })
  .trim()
  .max(1000, "Description must be at most 1000 characters")
  .transform((value) => (value === "" ? null : value));

const prioritySchema = z.enum(TASK_PRIORITIES, {
  error: `Priority must be one of: ${TASK_PRIORITIES.join(", ")}`,
});

const isCompletedSchema = z.boolean({
  error: "isCompleted must be true or false",
});

const taskListParamsSchema = z.object({
  eventId: idSchema("event id"),
});

const taskParamsSchema = z.object({
  eventId: idSchema("event id"),
  taskId: idSchema("task id"),
});

const listTasksQuerySchema = z.object({
  status: z
    .enum(["completed", "pending"], {
      error: "status must be 'completed' or 'pending'",
    })
    .optional(),
  priority: prioritySchema.optional(),
});

const createTaskSchema = z.object({
  title: titleSchema,
  description: descriptionSchema.nullable().optional(),
  priority: prioritySchema.default(DEFAULT_PRIORITY),
  dueDate: eventDateSchema.nullable().optional(),
});

const updateTaskSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.nullable().optional(),
    priority: prioritySchema.optional(),
    dueDate: eventDateSchema.nullable().optional(),
    isCompleted: isCompletedSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  TASK_PRIORITIES,
  DEFAULT_PRIORITY,
  taskListParamsSchema,
  taskParamsSchema,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
};
