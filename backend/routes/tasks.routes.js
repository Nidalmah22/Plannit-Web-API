
const express = require("express");
const tasksController = require("../controllers/tasks.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");

const {
  taskListParamsSchema,
  taskParamsSchema,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
} = require("../validators/tasks.validators");

const router = express.Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  validate({ params: taskListParamsSchema, query: listTasksQuerySchema }),
  tasksController.list
);

router.post(
  "/",
  validate({ params: taskListParamsSchema, body: createTaskSchema }),
  tasksController.create
);

router.patch(
  "/:taskId",
  validate({ params: taskParamsSchema, body: updateTaskSchema }),
  tasksController.update
);

router.delete(
  "/:taskId",
  validate({ params: taskParamsSchema }),
  tasksController.remove
);

module.exports = router;
