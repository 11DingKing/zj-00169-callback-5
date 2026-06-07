const express = require('express');
const dayjs = require('dayjs');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

function generateProjectNo() {
  const prefix = 'ZXZF' + dayjs().format('YYYYMM');
  const maxNo = db.prepare(`
    SELECT MAX(CAST(SUBSTR(project_no, 9, 4) AS INTEGER)) as max_no
    FROM special_rectifications
    WHERE project_no LIKE ?
  `).get(prefix + '%').max_no || 0;
  return prefix + String(maxNo + 1).padStart(4, '0');
}

function getSatisfactionStats(rectificationId, beforeStart = false) {
  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectificationId);
  if (!rect) return null;

  let whereClause = '';
  const params = [];

  if (rect.rectification_type === 'matter_type') {
    whereClause = 'm.type = ?';
    params.push(rect.target_value);
  } else if (rect.rectification_type === 'department') {
    whereClause = 'm.lead_department_id = ?';
    params.push(parseInt(rect.target_value));
  } else if (rect.rectification_type === 'keyword') {
    whereClause = 'cr.feedback LIKE ?';
    params.push(`%${rect.target_value}%`);
  }

  if (beforeStart && rect.started_at) {
    whereClause += ' AND DATE(cr.callback_time) < DATE(?)';
    params.push(rect.started_at);
  } else if (rect.started_at) {
    whereClause += ' AND DATE(cr.callback_time) >= DATE(?)';
    params.push(rect.started_at);
  }

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    WHERE ${whereClause}
  `).get(...params);

  if (stats.total_count > 0) {
    stats.satisfaction_rate = ((stats.satisfied_count / stats.total_count) * 100).toFixed(1);
    stats.avg_score = parseFloat(stats.avg_score.toFixed(2));
  } else {
    stats.satisfaction_rate = '0.0';
    stats.avg_score = 0;
  }

  return stats;
}

router.get('/', auth(), (req, res) => {
  const { page = 1, pageSize = 10, status, departmentId, keyword } = req.query;
  const offset = (page - 1) * pageSize;

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (status) {
    whereClause += ' AND sr.status = ?';
    params.push(status);
  }

  if (departmentId) {
    whereClause += ' AND sr.department_id = ?';
    params.push(parseInt(departmentId));
  }

  if (keyword) {
    whereClause += ' AND (sr.title LIKE ? OR sr.project_no LIKE ?)';
    const search = `%${keyword}%`;
    params.push(search, search);
  }

  const total = db.prepare(`
    SELECT COUNT(*) as count
    FROM special_rectifications sr
    ${whereClause}
  `).get(...params).count;

  const list = db.prepare(`
    SELECT sr.*, d.name as department_name, u.name as creator_name
    FROM special_rectifications sr
    LEFT JOIN departments d ON sr.department_id = d.id
    LEFT JOIN users u ON sr.created_by = u.id
    ${whereClause}
    ORDER BY sr.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);

  list.forEach(item => {
    const beforeStats = getSatisfactionStats(item.id, true);
    const afterStats = getSatisfactionStats(item.id, false);
    item.before_stats = beforeStats;
    item.after_stats = afterStats;

    const progress = db.prepare(`
      SELECT MAX(progress_percent) as max_progress
      FROM rectification_progress
      WHERE special_rectification_id = ?
    `).get(item.id);
    item.current_progress = progress?.max_progress || 0;
  });

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) }
  });
});

router.get('/:id', auth(), (req, res) => {
  const rect = db.prepare(`
    SELECT sr.*, d.name as department_name, u.name as creator_name
    FROM special_rectifications sr
    LEFT JOIN departments d ON sr.department_id = d.id
    LEFT JOIN users u ON sr.created_by = u.id
    WHERE sr.id = ?
  `).get(req.params.id);

  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  const progressList = db.prepare(`
    SELECT rp.*, u.name as creator_name
    FROM rectification_progress rp
    LEFT JOIN users u ON rp.created_by = u.id
    WHERE rp.special_rectification_id = ?
    ORDER BY rp.created_at DESC
  `).all(req.params.id);

  const beforeStats = getSatisfactionStats(rect.id, true);
  const afterStats = getSatisfactionStats(rect.id, false);

  const matterList = db.prepare(`
    SELECT DISTINCT m.id, m.matter_no, m.title, m.type, m.citizen_name,
           d.name as department_name, cr.total_score, cr.is_satisfied,
           cr.callback_time, cr.feedback
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    WHERE ${rect.rectification_type === 'matter_type' ? 'm.type = ?' : 
           rect.rectification_type === 'department' ? 'm.lead_department_id = ?' : 
           'cr.feedback LIKE ?'}
    ORDER BY cr.callback_time DESC
    LIMIT 20
  `).all(
    rect.rectification_type === 'department' ? parseInt(rect.target_value) : 
    rect.rectification_type === 'keyword' ? `%${rect.target_value}%` : rect.target_value
  );

  res.json({
    code: 200,
    data: {
      ...rect,
      progress_list: progressList,
      before_stats: beforeStats,
      after_stats: afterStats,
      related_matters: matterList
    }
  });
});

router.post('/', auth('manager'), (req, res) => {
  const { title, rectificationType, targetValue, targetDescription, departmentId, requirement, deadline, passThreshold } = req.body;

  if (!title || !rectificationType || !targetValue || !requirement || !deadline) {
    return res.status(400).json({ code: 400, message: '参数不完整' });
  }

  const projectNo = generateProjectNo();

  const tx = db.transaction(() => {
    const rectId = db.prepare(`
      INSERT INTO special_rectifications
      (project_no, title, rectification_type, target_value, target_description, department_id, 
       requirement, deadline, pass_threshold, status, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `).run(
      projectNo, title, rectificationType, targetValue, targetDescription || '',
      departmentId || null, requirement, deadline, passThreshold || 80,
      req.user.id, dayjs().format('YYYY-MM-DD HH:mm:ss')
    ).lastInsertRowid;

    return { rectId, projectNo };
  });

  try {
    const result = tx();
    res.json({ 
      code: 200, 
      message: '专项整改项目创建成功',
      data: result 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: '创建失败' });
  }
});

router.post('/:id/start', auth('manager'), (req, res) => {
  const rectId = req.params.id;
  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectId);

  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  if (rect.status !== 'pending') {
    return res.status(400).json({ code: 400, message: '只有待启动的项目可以启动' });
  }

  db.prepare(`
    UPDATE special_rectifications 
    SET status = 'processing', started_at = ?
    WHERE id = ?
  `).run(dayjs().format('YYYY-MM-DD HH:mm:ss'), rectId);

  res.json({ code: 200, message: '专项整改已启动' });
});

router.post('/:id/progress', auth(), (req, res) => {
  const rectId = req.params.id;
  const { content, progressPercent } = req.body;

  if (!content || progressPercent === undefined) {
    return res.status(400).json({ code: 400, message: '参数不完整' });
  }

  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectId);
  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  if (rect.status !== 'processing' && rect.status !== 'reviewing') {
    return res.status(400).json({ code: 400, message: '该项目状态不允许提交进展' });
  }

  db.prepare(`
    INSERT INTO rectification_progress
    (special_rectification_id, content, progress_percent, created_by, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    rectId, content, Math.min(100, Math.max(0, parseInt(progressPercent))),
    req.user.id, dayjs().format('YYYY-MM-DD HH:mm:ss')
  );

  res.json({ code: 200, message: '整改进展提交成功' });
});

router.post('/:id/submit-review', auth(), (req, res) => {
  const rectId = req.params.id;

  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectId);
  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  if (rect.status !== 'processing') {
    return res.status(400).json({ code: 400, message: '只有处理中的项目可以申请审核' });
  }

  db.prepare(`
    UPDATE special_rectifications 
    SET status = 'reviewing'
    WHERE id = ?
  `).run(rectId);

  res.json({ code: 200, message: '已提交审核' });
});

router.post('/:id/audit', auth('manager'), (req, res) => {
  const rectId = req.params.id;
  const { result, reason } = req.body;

  if (!result || !['pass', 'reject', 'escalate'].includes(result)) {
    return res.status(400).json({ code: 400, message: '审核结果无效' });
  }

  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectId);
  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  if (rect.status !== 'reviewing') {
    return res.status(400).json({ code: 400, message: '只有审核中的项目可以审核' });
  }

  const afterStats = getSatisfactionStats(rectId, false);
  const currentSatisfaction = parseFloat(afterStats.satisfaction_rate);
  const isPass = currentSatisfaction >= rect.pass_threshold;

  const tx = db.transaction(() => {
    let newStatus;
    if (result === 'pass' && isPass) {
      newStatus = 'completed';
    } else if (result === 'reject') {
      newStatus = 'rejected';
    } else if (result === 'escalate') {
      newStatus = 'escalated';
    } else {
      newStatus = 'rejected';
    }

    db.prepare(`
      UPDATE special_rectifications 
      SET status = ?, closed_at = ?
      WHERE id = ?
    `).run(
      newStatus,
      newStatus === 'completed' ? dayjs().format('YYYY-MM-DD HH:mm:ss') : null,
      rectId
    );

    if (newStatus === 'rejected') {
      db.prepare(`
        INSERT INTO rectification_progress
        (special_rectification_id, content, progress_percent, created_by, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        rectId, 
        `审核不通过：${reason || '整改效果未达标，请重新整改'}`, 
        60,
        req.user.id, 
        dayjs().format('YYYY-MM-DD HH:mm:ss')
      );

      db.prepare(`
        UPDATE special_rectifications 
        SET status = 'processing'
        WHERE id = ?
      `).run(rectId);
    }

    return { newStatus, isPass, currentSatisfaction, passThreshold: rect.pass_threshold };
  });

  try {
    const result = tx();
    let message = '';
    if (result.newStatus === 'completed') {
      message = `审核通过，整改完成！当前满意度${result.currentSatisfaction}%，达标线${result.passThreshold}%`;
    } else if (result.newStatus === 'processing') {
      message = `审核不通过，已退回重新整改。当前满意度${result.currentSatisfaction}%，达标线${result.passThreshold}%`;
    } else if (result.newStatus === 'escalated') {
      message = '已升级处理，将由上级部门督办';
    }
    res.json({ code: 200, message, data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: '审核失败' });
  }
});

router.get('/:id/satisfaction-trend', auth(), (req, res) => {
  const rectId = req.params.id;
  const { days = 30 } = req.query;

  const rect = db.prepare('SELECT * FROM special_rectifications WHERE id = ?').get(rectId);
  if (!rect) {
    return res.status(404).json({ code: 404, message: '专项整改项目不存在' });
  }

  let condition = '';
  const params = [];

  if (rect.rectification_type === 'matter_type') {
    condition = 'm.type = ?';
    params.push(rect.target_value);
  } else if (rect.rectification_type === 'department') {
    condition = 'm.lead_department_id = ?';
    params.push(parseInt(rect.target_value));
  } else {
    condition = 'cr.feedback LIKE ?';
    params.push(`%${rect.target_value}%`);
  }

  const data = [];
  for (let i = parseInt(days) - 1; i >= 0; i--) {
    const date = dayjs().subtract(i, 'day').format('YYYY-MM-DD');
    const nextDate = dayjs().subtract(i - 1, 'day').format('YYYY-MM-DD');

    const dayStats = db.prepare(`
      SELECT 
        COUNT(*) as total_count,
        AVG(cr.total_score) as avg_score,
        SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count
      FROM callback_records cr
      LEFT JOIN matters m ON cr.matter_id = m.id
      WHERE ${condition}
      AND DATE(cr.callback_time) >= ? AND DATE(cr.callback_time) < ?
    `).get(...params, date, nextDate);

    data.push({
      date,
      total_count: dayStats.total_count,
      avg_score: dayStats.total_count > 0 ? parseFloat(dayStats.avg_score.toFixed(2)) : null,
      satisfaction_rate: dayStats.total_count > 0 
        ? ((dayStats.satisfied_count / dayStats.total_count) * 100).toFixed(1) 
        : null,
      is_after_rectification: rect.started_at ? dayjs(date).isAfter(dayjs(rect.started_at)) : false
    });
  }

  res.json({ 
    code: 200, 
    data: {
      trend: data,
      rect_start_date: rect.started_at ? dayjs(rect.started_at).format('YYYY-MM-DD') : null
    }
  });
});

router.get('/matter/:matterId/related', auth(), (req, res) => {
  const matterId = req.params.matterId;

  const matter = db.prepare('SELECT * FROM matters WHERE id = ?').get(matterId);
  if (!matter) {
    return res.status(404).json({ code: 404, message: '诉求不存在' });
  }

  const relatedRects = db.prepare(`
    SELECT sr.*, d.name as department_name
    FROM special_rectifications sr
    LEFT JOIN departments d ON sr.department_id = d.id
    WHERE sr.status IN ('pending', 'processing', 'reviewing')
    AND (
      (sr.rectification_type = 'matter_type' AND sr.target_value = ?) OR
      (sr.rectification_type = 'department' AND sr.target_value = ?)
    )
  `).all(matter.type, matter.lead_department_id);

  res.json({ code: 200, data: relatedRects });
});

module.exports = router;
