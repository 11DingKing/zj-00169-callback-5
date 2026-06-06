const express = require('express');
const dayjs = require('dayjs');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth(), (req, res) => {
  const { page = 1, pageSize = 10, status, type, keyword } = req.query;
  const offset = (page - 1) * pageSize;

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (status) {
    whereClause += ' AND m.status = ?';
    params.push(status);
  }

  if (type) {
    whereClause += ' AND m.type = ?';
    params.push(type);
  }

  if (keyword) {
    whereClause += ' AND (m.title LIKE ? OR m.citizen_name LIKE ? OR m.matter_no LIKE ?)';
    const search = `%${keyword}%`;
    params.push(search, search, search);
  }

  const total = db.prepare(`
    SELECT COUNT(*) as count FROM matters m ${whereClause}
  `).get(...params).count;

  const list = db.prepare(`
    SELECT m.*, d.name as department_name
    FROM matters m
    LEFT JOIN departments d ON m.lead_department_id = d.id
    ${whereClause}
    ORDER BY m.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) }
  });
});

router.get('/:id', auth(), (req, res) => {
  const matter = db.prepare(`
    SELECT m.*, d.name as department_name
    FROM matters m
    LEFT JOIN departments d ON m.lead_department_id = d.id
    WHERE m.id = ?
  `).get(req.params.id);

  if (!matter) {
    return res.status(404).json({ code: 404, message: '事项不存在' });
  }

  res.json({ code: 200, data: matter });
});

router.get('/:id/callback-records', auth(), (req, res) => {
  const records = db.prepare(`
    SELECT cr.*, u.name as interviewer_name
    FROM callback_records cr
    LEFT JOIN users u ON cr.interviewer_id = u.id
    WHERE cr.matter_id = ?
    ORDER BY cr.callback_round ASC, cr.created_at DESC
  `).all(req.params.id);

  res.json({ code: 200, data: records });
});

router.get('/:id/rectifications', auth(), (req, res) => {
  const records = db.prepare(`
    SELECT rr.*, d.name as department_name, cr.feedback as original_feedback
    FROM rectification_records rr
    LEFT JOIN departments d ON rr.department_id = d.id
    LEFT JOIN callback_records cr ON rr.callback_record_id = cr.id
    WHERE rr.matter_id = ?
    ORDER BY rr.created_at DESC
  `).all(req.params.id);

  res.json({ code: 200, data: records });
});

router.get('/completed/without-callback', auth('manager'), (req, res) => {
  const matters = db.prepare(`
    SELECT m.*, d.name as department_name
    FROM matters m
    LEFT JOIN departments d ON m.lead_department_id = d.id
    WHERE m.status = 'completed'
    AND m.id NOT IN (SELECT DISTINCT matter_id FROM callback_tasks)
    ORDER BY m.completed_at DESC
  `).all();

  res.json({ code: 200, data: matters });
});

module.exports = router;
