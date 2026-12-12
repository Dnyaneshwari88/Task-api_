const crypto = require('node:crypto');

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

const users = [
  {
    id: 1,
    username: 'admin',
    role: 'admin',
    salt: 'salt-admin-01',
    passwordHash: hashPassword('admin123', 'salt-admin-01')
  },
  {
    id: 2,
    username: 'user',
    role: 'user',
    salt: 'salt-user-02',
    passwordHash: hashPassword('user123', 'salt-user-02')
  }
];

function createInitialTasks() {
  return [
    {
      id: 1,
      title: 'Set up Express server',
      description: 'Initialize Express app with JSON body parsing and health check route',
      status: 'completed',
      priority: 'high',
      createdBy: 'admin',
      createdAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:30:00.000Z'
    },
    {
      id: 2,
      title: 'Add task validation',
      description: 'Validate title, description, status, and priority fields on incoming requests',
      status: 'in-progress',
      priority: 'medium',
      createdBy: 'user',
      createdAt: '2026-12-11T11:15:00.000Z',
      updatedAt: '2026-12-11T11:15:00.000Z'
    },
    {
      id: 3,
      title: 'Write API documentation',
      description: 'Document endpoints, status codes, and curl examples in README',
      status: 'pending',
      priority: 'low',
      createdBy: 'user',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T08:00:00.000Z'
    }
  ];
}

let tasks = createInitialTasks();
let nextId = tasks.length + 1;

function getAllTasks() {
  return tasks;
}

function findTaskById(id) {
  return tasks.find((task) => task.id === id) || null;
}

function addTask({ title, description, status, priority, createdBy }) {
  const now = new Date().toISOString();
  const task = {
    id: nextId++,
    title,
    description,
    status,
    priority,
    createdBy,
    createdAt: now,
    updatedAt: now
  };
  tasks.push(task);
  return task;
}

function updateTaskById(id, { title, description, status, priority }) {
  const task = findTaskById(id);
  if (!task) {
    return null;
  }

  task.title = title;
  task.description = description;
  if (status !== undefined) {
    task.status = status;
  }
  if (priority !== undefined) {
    task.priority = priority;
  }
  task.updatedAt = new Date().toISOString();
  return task;
}

function deleteTaskById(id) {
  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return null;
  }
  const [removed] = tasks.splice(index, 1);
  return removed;
}

function findUserByUsername(username) {
  return users.find((u) => u.username === username) || null;
}

function verifyPassword(user, password) {
  const derived = crypto.scryptSync(password, user.salt, 64);
  const stored = Buffer.from(user.passwordHash, 'hex');
  if (derived.length !== stored.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, stored);
}

function resetStore() {
  tasks = createInitialTasks();
  nextId = tasks.length + 1;
}

module.exports = {
  getAllTasks,
  findTaskById,
  addTask,
  updateTaskById,
  deleteTaskById,
  findUserByUsername,
  verifyPassword,
  resetStore
};
