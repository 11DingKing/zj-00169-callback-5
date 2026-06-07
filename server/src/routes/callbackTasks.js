const express = require("express");
const dayjs = require("dayjs");
const db = require("../db");
const { auth } = require("../middleware/auth");

const router = express.Router();

function generateTaskNo() {
  const prefix = "HF" + dayjs().format("YYYYMM");
  const maxNo =
    db
      .prepare(
        `
    SELECT MAX(CAST(SUBSTR(task_no, 7, 4) AS INTEGER)) as max_no
    FROM callback_tasks
    WHERE task_no LIKE ?
  `,
      )
      .get(prefix + "%").max_no || 0;
  return prefix + String(maxNo + 1).padStart(4, "0");
}

router.get("/", auth(), (req, res) => {
  const { page = 1, pageSize = 10, status, interviewerId, keyword } = req.query;
  const offset = (page - 1) * pageSize;

  let whereClause = "WHERE 1=1";
  const params = [];

  if (status) {
    whereClause += " AND ct.status = ?";
    params.push(status);
  }

  if (interviewerId) {
    whereClause += " AND ct.interviewer_id = ?";
    params.push(interviewerId);
  }

  if (req.user.role === "interviewer") {
    whereClause += " AND ct.interviewer_id = ?";
    params.push(req.user.id);
  }

  if (keyword) {
    whereClause +=
      " AND (m.title LIKE ? OR m.citizen_name LIKE ? OR ct.task_no LIKE ?)";
    const search = `%${keyword}%`;
    params.push(search, search, search);
  }

  const total = db
    .prepare(
      `
    SELECT COUNT(*) as count
    FROM callback_tasks ct
    LEFT JOIN matters m ON ct.matter_id = m.id
    ${whereClause}
  `,
    )
    .get(...params).count;

  const list = db
    .prepare(
      `
    SELECT ct.*, m.title, m.matter_no, m.citizen_name, m.citizen_phone, 
           m.type as matter_type, d.name as department_name,
           u.name as interviewer_name
    FROM callback_tasks ct
    LEFT JOIN matters m ON ct.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    LEFT JOIN users u ON ct.interviewer_id = u.id
    ${whereClause}
    ORDER BY ct.created_at DESC
    LIMIT ? OFFSET ?
  `,
    )
    .all(...params, parseInt(pageSize), offset);

  const now = dayjs();
  list.forEach((task) => {
    if (
      task.status === "assigned" &&
      dayjs(task.callback_deadline).isBefore(now)
    ) {
      task.is_overdue = true;
    }
  });

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) },
  });
});

router.get("/:id", auth(), (req, res) => {
  const task = db
    .prepare(
      `
    SELECT ct.*, m.title, m.content, m.matter_no, m.citizen_name, m.citizen_phone,
           m.citizen_address, m.type as matter_type, m.completed_at, m.lead_department_id,
           d.name as department_name, u.name as interviewer_name
    FROM callback_tasks ct
    LEFT JOIN matters m ON ct.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    LEFT JOIN users u ON ct.interviewer_id = u.id
    WHERE ct.id = ?
  `,
    )
    .get(req.params.id);

  if (!task) {
    return res.status(404).json({ code: 404, message: "任务不存在" });
  }

  const relatedRects = db
    .prepare(
      `
    SELECT sr.*, d.name as department_name
    FROM special_rectifications sr
    LEFT JOIN departments d ON sr.department_id = d.id
    WHERE sr.status IN ('pending', 'processing', 'reviewing')
    AND (
      (sr.rectification_type = 'matter_type' AND sr.target_value = ?) OR
      (sr.rectification_type = 'department' AND sr.target_value = ?)
    )
  `,
    )
    .all(task.matter_type, task.lead_department_id);

  task.related_rectifications = relatedRects;

  res.json({ code: 200, data: task });
});

router.post("/auto-generate", auth("manager"), (req, res) => {
  const matters = db
    .prepare(
      `
    SELECT m.* FROM matters m
    WHERE m.status = 'completed'
    AND m.id NOT IN (SELECT DISTINCT matter_id FROM callback_tasks WHERE callback_round = 1)
  `,
    )
    .all();

  if (matters.length === 0) {
    return res.json({
      code: 200,
      message: "没有需要生成回访任务的办结事项",
      data: { generated: 0 },
    });
  }

  const interviewers = db
    .prepare("SELECT id FROM users WHERE role = 'interviewer'")
    .all();

  if (interviewers.length === 0) {
    return res.status(400).json({ code: 400, message: "没有可用的回访员" });
  }

  let generated = 0;
  const insertTask = db.prepare(`
    INSERT INTO callback_tasks 
    (task_no, matter_id, interviewer_id, status, callback_deadline, callback_round, assigned_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const updateMatter = db.prepare(
    "UPDATE matters SET status = 'closed' WHERE id = ?",
  );

  matters.forEach((matter, index) => {
    const taskNo = generateTaskNo();
    const interviewerId = interviewers[index % interviewers.length].id;
    const callbackDeadline = dayjs(matter.completed_at)
      .add(3, "day")
      .format("YYYY-MM-DD HH:mm:ss");
    const assignedAt = dayjs().format("YYYY-MM-DD HH:mm:ss");

    insertTask.run(
      taskNo,
      matter.id,
      interviewerId,
      "assigned",
      callbackDeadline,
      1,
      assignedAt,
    );
    updateMatter.run(matter.id);
    generated++;
  });

  res.json({
    code: 200,
    message: `成功生成 ${generated} 条回访任务`,
    data: { generated },
  });
});

router.post("/batch-assign", auth("manager"), (req, res) => {
  const { taskIds, interviewerId } = req.body;

  if (!taskIds || !taskIds.length || !interviewerId) {
    return res.status(400).json({ code: 400, message: "参数不完整" });
  }

  const interviewer = db
    .prepare("SELECT * FROM users WHERE id = ? AND role = 'interviewer'")
    .get(interviewerId);
  if (!interviewer) {
    return res.status(400).json({ code: 400, message: "回访员不存在" });
  }

  const updateTask = db.prepare(`
    UPDATE callback_tasks 
    SET interviewer_id = ?, status = 'assigned', assigned_at = ?
    WHERE id = ? AND status IN ('pending', 'overdue')
  `);

  let updated = 0;
  taskIds.forEach((id) => {
    const result = updateTask.run(
      interviewerId,
      dayjs().format("YYYY-MM-DD HH:mm:ss"),
      id,
    );
    updated += result.changes;
  });

  res.json({
    code: 200,
    message: `成功分配 ${updated} 条任务`,
    data: { updated },
  });
});

router.post("/:id/remind", auth("manager"), (req, res) => {
  const task = db
    .prepare("SELECT * FROM callback_tasks WHERE id = ?")
    .get(req.params.id);

  if (!task) {
    return res.status(404).json({ code: 404, message: "任务不存在" });
  }

  db.prepare("UPDATE callback_tasks SET last_reminded_at = ? WHERE id = ?").run(
    dayjs().format("YYYY-MM-DD HH:mm:ss"),
    req.params.id,
  );

  res.json({ code: 200, message: "催办成功" });
});

router.post("/:id/submit", auth(), (req, res) => {
  const {
    resultScore,
    efficiencyScore,
    attitudeScore,
    feedback,
    hasNewDemand,
    newDemandContent,
  } = req.body;
  const taskId = req.params.id;
  const userId = req.user.id;

  const task = db
    .prepare("SELECT * FROM callback_tasks WHERE id = ?")
    .get(taskId);

  if (!task) {
    return res.status(404).json({ code: 404, message: "任务不存在" });
  }

  if (task.interviewer_id !== userId && req.user.role !== "manager") {
    return res.status(403).json({ code: 403, message: "无权限操作此任务" });
  }

  if (task.status === "completed") {
    return res
      .status(400)
      .json({ code: 400, message: "任务已完成，不可重复提交" });
  }

  const totalScore = resultScore + efficiencyScore + attitudeScore;
  const isSatisfied = totalScore >= 12 ? 1 : 0;

  const tx = db.transaction(() => {
    const insertRecord = db.prepare(`
      INSERT INTO callback_records
      (task_id, matter_id, interviewer_id, result_score, efficiency_score, attitude_score, 
       total_score, is_satisfied, feedback, has_new_demand, new_demand_content, callback_time, callback_round)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const recordId = insertRecord.run(
      taskId,
      task.matter_id,
      userId,
      resultScore,
      efficiencyScore,
      attitudeScore,
      totalScore,
      isSatisfied,
      feedback,
      hasNewDemand ? 1 : 0,
      newDemandContent,
      dayjs().format("YYYY-MM-DD HH:mm:ss"),
      task.callback_round,
    ).lastInsertRowid;

    if (isSatisfied) {
      db.prepare(
        `
        INSERT OR IGNORE INTO good_cases
        (matter_id, callback_record_id, title, content, feedback, scores)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      ).run(
        task.matter_id,
        recordId,
        db.prepare("SELECT title FROM matters WHERE id = ?").get(task.matter_id)
          .title,
        db
          .prepare("SELECT content FROM matters WHERE id = ?")
          .get(task.matter_id).content,
        feedback,
        JSON.stringify({ resultScore, efficiencyScore, attitudeScore }),
      );

      db.prepare(
        "UPDATE callback_tasks SET status = 'closed', completed_at = ? WHERE id = ?",
      ).run(dayjs().format("YYYY-MM-DD HH:mm:ss"), taskId);

      db.prepare("UPDATE matters SET status = 'closed' WHERE id = ?").run(
        task.matter_id,
      );
    } else {
      db.prepare(
        "UPDATE callback_tasks SET status = 'rectifying', completed_at = ? WHERE id = ?",
      ).run(dayjs().format("YYYY-MM-DD HH:mm:ss"), taskId);

      const matter = db
        .prepare("SELECT * FROM matters WHERE id = ?")
        .get(task.matter_id);
      db.prepare(
        `
        INSERT INTO rectification_records
        (matter_id, callback_record_id, department_id, reason, status, deadline)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      ).run(
        task.matter_id,
        recordId,
        matter.lead_department_id,
        feedback,
        "pending",
        dayjs().add(7, "day").format("YYYY-MM-DD HH:mm:ss"),
      );
    }

    return { recordId, isSatisfied };
  });

  try {
    const result = tx();
    res.json({
      code: 200,
      message: result.isSatisfied
        ? "回访完成，已归档为好评案例"
        : "回访完成，已转原部门整改",
      data: result,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: "提交失败" });
  }
});

router.get("/interviewers/available", auth("manager"), (req, res) => {
  const interviewers = db
    .prepare(
      `
    SELECT id, name, phone, 
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('assigned', 'processing')) as pending_count
    FROM users u
    WHERE role = 'interviewer'
    ORDER BY pending_count ASC
  `,
    )
    .all();

  res.json({ code: 200, data: interviewers });
});

module.exports = router;
