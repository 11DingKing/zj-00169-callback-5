const express = require('express');
const dayjs = require('dayjs');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

function generateTaskNo(matterId) {
  const maxRound = db.prepare(`
    SELECT MAX(callback_round) as max_round
    FROM callback_tasks
    WHERE matter_id = ?
  `).get(matterId).max_round || 0;
  
  const prefix = 'HF' + dayjs().format('YYYYMM');
  const baseNo = db.prepare(`
    SELECT task_no FROM callback_tasks 
    WHERE matter_id = ? AND callback_round = 1
  `).get(matterId)?.task_no || prefix + '0001';
  
  const basePart = baseNo.substring(0, 10);
  return basePart + '-' + (maxRound + 1);
}

router.get('/', auth(), (req, res) => {
  const { page = 1, pageSize = 10, status, departmentId, keyword } = req.query;
  const offset = (page - 1) * pageSize;

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (status) {
    whereClause += ' AND rr.status = ?';
    params.push(status);
  }

  if (departmentId) {
    whereClause += ' AND rr.department_id = ?';
    params.push(departmentId);
  }

  if (keyword) {
    whereClause += ' AND (m.title LIKE ? OR m.citizen_name LIKE ?)';
    const search = `%${keyword}%`;
    params.push(search, search);
  }

  const total = db.prepare(`
    SELECT COUNT(*) as count
    FROM rectification_records rr
    LEFT JOIN matters m ON rr.matter_id = m.id
    ${whereClause}
  `).get(...params).count;

  const list = db.prepare(`
    SELECT rr.*, m.title, m.matter_no, m.citizen_name, m.type as matter_type,
           d.name as department_name, cr.feedback as original_feedback,
           cr.result_score, cr.efficiency_score, cr.attitude_score, cr.total_score,
           cr.is_satisfied
    FROM rectification_records rr
    LEFT JOIN matters m ON rr.matter_id = m.id
    LEFT JOIN departments d ON rr.department_id = d.id
    LEFT JOIN callback_records cr ON rr.callback_record_id = cr.id
    ${whereClause}
    ORDER BY rr.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) }
  });
});

router.post('/:id/complete', auth('manager'), (req, res) => {
  const { measures } = req.body;
  const rectId = req.params.id;

  const rect = db.prepare('SELECT * FROM rectification_records WHERE id = ?').get(rectId);
  
  if (!rect) {
    return res.status(404).json({ code: 404, message: '整改记录不存在' });
  }

  if (rect.status === 'completed') {
    return res.status(400).json({ code: 400, message: '整改已完成' });
  }

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE rectification_records 
      SET status = 'completed', measures = ?, completed_at = ?
      WHERE id = ?
    `).run(measures, dayjs().format('YYYY-MM-DD HH:mm:ss'), rectId);

    const taskNo = generateTaskNo(rect.matter_id);
    const callbackDeadline = dayjs().add(3, 'day').format('YYYY-MM-DD HH:mm:ss');
    const currentRound = db.prepare(`
      SELECT MAX(callback_round) as max_round
      FROM callback_tasks
      WHERE matter_id = ?
    `).get(rect.matter_id).max_round || 1;

    const task = db.prepare(`
      SELECT interviewer_id FROM callback_tasks
      WHERE matter_id = ? AND callback_round = ?
    `).get(rect.matter_id, currentRound);

    const newTaskId = db.prepare(`
      INSERT INTO callback_tasks
      (task_no, matter_id, interviewer_id, status, callback_deadline, callback_round, assigned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      taskNo, rect.matter_id, task?.interviewer_id || null,
      task?.interviewer_id ? 'assigned' : 'pending',
      callbackDeadline, currentRound + 1,
      task?.interviewer_id ? dayjs().format('YYYY-MM-DD HH:mm:ss') : null
    ).lastInsertRowid;

    return { newTaskId };
  });

  try {
    const result = tx();
    res.json({ 
      code: 200, 
      message: '整改完成，已生成二次回访任务',
      data: result 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: '操作失败' });
  }
});

module.exports = router;
