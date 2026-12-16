
const tasksService = require("../services/tasks.service");
const { sendSuccess, sendCreated } = require("../utils/response");

async function list(req, res) {
  const result = await tasksService.listTasks(
    req.user.id,
    req.validated.params.eventId,
    req.validated.query
  );

  return sendSuccess(res, result);
}

async function create(req, res) {
  const result = await tasksService.createTask(
    req.user.id,
    req.validated.params.eventId,
    req.validated.body
  );

  return sendCreated(res, result, { message: "Task created" });
}

async function update(req, res) {
  const { eventId, taskId } = req.validated.params;

  const result = await tasksService.updateTask(
    req.user.id,
    eventId,
    taskId,
    req.validated.body
  );

  return sendSuccess(res, result, { message: "Task updated" });
}

async function remove(req, res) {
  const { eventId, taskId } = req.validated.params;

  const result = await tasksService.deleteTask(
    req.user.id,
    eventId,
    taskId
  );

  return sendSuccess(res, result, { message: "Task deleted" });
}

module.exports = { list, create, update, remove };
