const express = require('express');
const {
  getAllTasks,
  findTaskById,
  addTask,
  updateTaskById,
  deleteTaskById
} = require('../data/store');
const { parseTaskId, validateTaskBody, parseListQuery } = require('../utils/validation');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const PRIORITY_RANK = {
  low: 1,
  medium: 2,
  high: 3
};

function compareTasks(a, b, sortBy, order) {
  let diff = 0;

  if (sortBy === 'id') {
    diff = a.id - b.id;
  } else if (sortBy === 'priority') {
    diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  } else {
    diff = String(a[sortBy]).localeCompare(String(b[sortBy]));
  }

  return order === 'desc' ? -diff : diff;
}

router.get('/', (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.errors) {
    return res.status(400).json({ errors: parsed.errors });
  }

  const { page, limit, status, priority, sortBy, order, search } = parsed.value;

  const filtered = getAllTasks().filter((task) => {
    if (status && task.status !== status) return false;
    if (priority && task.priority !== priority) return false;
    if (search) {
      const hay = `${task.title} ${task.description}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => compareTasks(a, b, sortBy, order));

  const total = sorted.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const data = sorted.slice(start, start + limit);

  return res.json({
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages
    }
  });
});

router.get('/:id', (req, res) => {
  const id = parseTaskId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Task id must be a positive integer' });
  }

  const task = findTaskById(id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  return res.json({ data: task });
});

router.post('/', requireAuth, (req, res) => {
  const result = validateTaskBody(req.body);
  if (result.errors) {
    return res.status(400).json({ errors: result.errors });
  }

  const task = addTask({
    ...result.value,
    createdBy: req.user.username
  });

  return res.status(201).json({ data: task });
});

router.put('/:id', requireAuth, (req, res) => {
  const id = parseTaskId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Task id must be a positive integer' });
  }

  const existing = findTaskById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Task not found' });
  }

  if (req.user.role !== 'admin' && existing.createdBy !== req.user.username) {
    return res.status(403).json({ error: 'You can only update your own tasks' });
  }

  const result = validateTaskBody(req.body);
  if (result.errors) {
    return res.status(400).json({ errors: result.errors });
  }

  const updated = updateTaskById(id, {
    title: result.value.title,
    description: result.value.description,
    status: req.body.status !== undefined ? result.value.status : existing.status,
    priority: req.body.priority !== undefined ? result.value.priority : existing.priority
  });

  return res.json({ data: updated });
});

router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = parseTaskId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Task id must be a positive integer' });
  }

  const deleted = deleteTaskById(id);
  if (!deleted) {
    return res.status(404).json({ error: 'Task not found' });
  }

  return res.json({ message: 'Task deleted', data: deleted });
});

module.exports = router;
