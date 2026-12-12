const express = require('express');
const authRouter = require('./routes/auth');
const tasksRouter = require('./routes/tasks');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ message: 'Task API is running' });
});

app.use('/auth', authRouter);
app.use('/tasks', tasksRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;