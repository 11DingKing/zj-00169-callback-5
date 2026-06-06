const express = require('express');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/me', auth(), (req, res) => {
  res.json({ code: 200, data: req.user });
});

router.get('/', auth('manager'), (req, res) => {
  const { role } = req.query;
  
  let whereClause = 'WHERE 1=1';
  const params = [];
  
  if (role) {
    whereClause += ' AND role = ?';
    params.push(role);
  }
  
  const list = db.prepare(`
    SELECT id, username, name, role, phone, created_at
    FROM users
    ${whereClause}
    ORDER BY created_at DESC
  `).all(...params);
  
  res.json({ code: 200, data: list });
});

module.exports = router;
