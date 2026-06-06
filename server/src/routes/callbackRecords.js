const express = require('express');
const dayjs = require('dayjs');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/unsatisfied', auth('manager'), (req, res) => {
  const { page = 1, pageSize = 10 } = req.query;
  const offset = (page - 1) * pageSize;

  const total = db.prepare(`
    SELECT COUNT(*) as count FROM callback_records
    WHERE is_satisfied = 0
  `).get().count;

  const list = db.prepare(`
    SELECT cr.*, m.title, m.matter_no, m.citizen_name,
           d.name as department_name, u.name as interviewer_name
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    LEFT JOIN users u ON cr.interviewer_id = u.id
    WHERE cr.is_satisfied = 0
    ORDER BY cr.created_at DESC
    LIMIT ? OFFSET ?
  `).all(parseInt(pageSize), offset);

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) }
  });
});

module.exports = router;
