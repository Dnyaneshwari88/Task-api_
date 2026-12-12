const express = require('express');
const { findUserByUsername, verifyPassword } = require('../data/store');
const { signToken } = require('../utils/token');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'username and password are required' });
  }

  const user = findUserByUsername(username.trim());
  if (!user || !verifyPassword(user, password)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = signToken({
    sub: user.id,
    username: user.username,
    role: user.role
  });

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role
    }
  });
});

module.exports = router;
