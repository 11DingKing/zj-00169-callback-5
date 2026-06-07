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

function getInterviewerLoad(interviewerId) {
  return db
    .prepare(
      `
    SELECT COUNT(*) as count
    FROM callback_tasks
    WHERE interviewer_id = ? AND status IN ('assigned', 'processing', 'overdue')
  `,
    )
    .get(interviewerId).count;
}

function calculateInterviewerScore(interviewer, matter, currentLoads) {
  let score = 0;

  const pendingCount = currentLoads[interviewer.id] || 0;

  const loadFactor = Math.max(0, 10 - pendingCount);
  score += loadFactor * 3;

  if (matter.citizen_address && interviewer.area) {
    const areas = interviewer.area.split(",");
    const address = matter.citizen_address || "";
    const hasAreaMatch = areas.some((area) => address.includes(area.trim()));
    if (hasAreaMatch) {
      score += 15;
    }
  }

  if (matter.type && interviewer.specialty_types) {
    const types = interviewer.specialty_types.split(",");
    const hasTypeMatch = types.some(
      (type) => type.trim() === matter.type.trim(),
    );
    if (hasTypeMatch) {
      score += 10;
    }
  }

  return {
    score,
    pendingCount,
    areaMatch:
      matter.citizen_address &&
      interviewer.area &&
      interviewer.area
        .split(",")
        .some((area) => (matter.citizen_address || "").includes(area.trim())),
    typeMatch:
      matter.type &&
      interviewer.specialty_types &&
      interviewer.specialty_types
        .split(",")
        .some((type) => type.trim() === matter.type.trim()),
  };
}

function findBestInterviewer(matters, interviewers) {
  const assignments = [];
  const currentLoads = {};

  interviewers.forEach((i) => {
    currentLoads[i.id] = getInterviewerLoad(i.id);
  });

  matters.forEach((matter) => {
    let bestInterviewer = null;
    let bestScore = -Infinity;
    let bestMetrics = null;

    interviewers.forEach((interviewer) => {
      const result = calculateInterviewerScore(
        interviewer,
        matter,
        currentLoads,
      );

      if (result.score > bestScore) {
        bestScore = result.score;
        bestInterviewer = interviewer;
        bestMetrics = result;
      }
    });

    if (bestInterviewer) {
      currentLoads[bestInterviewer.id] =
        (currentLoads[bestInterviewer.id] || 0) + 1;

      const rules = [];
      if (bestMetrics.areaMatch) rules.push("区域匹配");
      if (bestMetrics.typeMatch) rules.push("类型匹配");
      rules.push(`负荷均衡(${bestMetrics.pendingCount}待办)`);

      assignments.push({
        matter,
        interviewer: bestInterviewer,
        dispatchRule: rules.join(" + "),
      });
    }
  });

  return assignments;
}

router.get("/", auth(), (req, res) => {
  const { page = 1, pageSize = 10, status, interviewerId, keyword } =
    req.query;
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
           m.type as matter_type, m.citizen_address, d.name as department_name,
           u.name as interviewer_name, u.area as interviewer_area
    FROM callback_tasks ct
    LEFT JOIN matters m ON ct.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    LEFT JOIN users u ON ct.interviewer_id = u.id
    ${whereClause}
    ORDER BY 
      CASE ct.status 
        WHEN 'overdue' THEN 1 
        WHEN 'assigned' THEN 2 
        WHEN 'pending' THEN 3
        ELSE 4 
      END,
      ct.callback_deadline ASC,
      ct.created_at DESC
    LIMIT ? OFFSET ?
  `,
    )
    .all(...params, parseInt(pageSize), offset);

  const now = dayjs();
  list.forEach((task) => {
    if (
      (task.status === "assigned" || task.status === "pending") &&
      dayjs(task.callback_deadline).isBefore(now)
    ) {
      task.is_overdue = true;
    }
    if (task.callback_deadline) {
      const deadline = dayjs(task.callback_deadline);
      const diffHours = deadline.diff(now, "hour");
      task.remaining_hours = diffHours;
      if (diffHours <= 0) {
        task.urgency = "critical";
      } else if (diffHours <= 24) {
        task.urgency = "high";
      } else if (diffHours <= 72) {
        task.urgency = "medium";
      } else {
        task.urgency = "low";
      }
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
           d.name as department_name, u.name as interviewer_name, u.area as interviewer_area,
           u.specialty_types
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

router.get("/interviewers/load", auth("manager"), (req, res) => {
  const today = dayjs().format("YYYY-MM-DD");
  const interviewers = db
    .prepare(
      `
    SELECT u.id, u.name, u.phone, u.area, u.specialty_types,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('assigned', 'processing')) as pending_count,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'overdue') as overdue_count,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('completed', 'closed')) as completed_count,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND DATE(created_at) >= ?) as today_count
    FROM users u
    WHERE u.role = 'interviewer'
    ORDER BY pending_count ASC
  `,
    )
    .all(today);

  interviewers.forEach((i) => {
    i.total_load = i.pending_count + i.overdue_count;
    i.area_list = i.area ? i.area.split(",") : [];
    i.specialty_list = i.specialty_types
      ? i.specialty_types.split(",")
      : [];
  });

  res.json({ code: 200, data: interviewers });
});

router.post("/smart-dispatch", auth("manager"), (req, res) => {
  const { taskIds } = req.body;

  if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
    return res
      .status(400)
      .json({ code: 400, message: "请选择要分派的任务" });
  }

  const tasks = db
    .prepare(
      `
    SELECT ct.*, m.type, m.citizen_address
    FROM callback_tasks ct
    LEFT JOIN matters m ON ct.matter_id = m.id
    WHERE ct.id IN (${taskIds.map(() => "?").join(",")})
    AND ct.status IN ('pending', 'overdue')
  `,
    )
    .all(...taskIds);

  if (tasks.length === 0) {
    return res
      .status(400)
      .json({ code: 400, message: "没有可分派的任务" });
  }

  const interviewers = db
    .prepare("SELECT * FROM users WHERE role = 'interviewer'")
    .all();

  if (interviewers.length === 0) {
    return res
      .status(400)
      .json({ code: 400, message: "没有可用的回访员" });
  }

  const assignments = findBestInterviewer(tasks, interviewers);

  const tx = db.transaction(() => {
    const updateTask = db.prepare(`
      UPDATE callback_tasks
      SET interviewer_id = ?, status = 'assigned', assigned_at = ?, dispatch_rule = ?
      WHERE id = ? AND status IN ('pending', 'overdue')
    `);

    let assigned = 0;

    assignments.forEach((item) => {
      const result = updateTask.run(
        item.interviewer.id,
        dayjs().format("YYYY-MM-DD HH:mm:ss"),
        item.dispatchRule,
        item.matter.id,
      );
      assigned += result.changes;
    });

    return assigned;
  });

  try {
    const assigned = tx();
    res.json({
      code: 200,
      message: `智能分派成功，共分派 ${assigned} 条任务`,
      data: {
        assigned,
        details: assignments.map((a) => ({
          task_id: a.matter.id,
          task_no: a.matter.task_no,
          interviewer_id: a.interviewer.id,
          interviewer_name: a.interviewer.name,
          rule: a.dispatchRule,
        })),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: "分派失败" });
  }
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
    .prepare("SELECT * FROM users WHERE role = 'interviewer'")
    .all();

  if (interviewers.length === 0) {
    return res.status(400).json({ code: 400, message: "没有可用的回访员" });
  }

  const assignments = findBestInterviewer(matters, interviewers);

  const tx = db.transaction(() => {
    const insertTask = db.prepare(`
      INSERT INTO callback_tasks
      (task_no, matter_id, interviewer_id, status, callback_deadline, callback_round, assigned_at, dispatch_rule)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const updateMatter = db.prepare(
      "UPDATE matters SET status = 'closed' WHERE id = ?",
    );

    let generated = 0;

    assignments.forEach((item) => {
      const taskNo = generateTaskNo();
      const callbackDeadline = dayjs(item.matter.completed_at)
        .add(3, "day")
        .format("YYYY-MM-DD HH:mm:ss");
      const assignedAt = dayjs().format("YYYY-MM-DD HH:mm:ss");

      insertTask.run(
        taskNo,
        item.matter.id,
        item.interviewer.id,
        "assigned",
        callbackDeadline,
        1,
        assignedAt,
        item.dispatchRule,
      );
      updateMatter.run(item.matter.id);
      generated++;
    });

    return generated;
  });

  try {
    const generated = tx();
    res.json({
      code: 200,
      message: `成功生成 ${generated} 条回访任务并智能分派`,
      data: { generated },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, message: "生成失败" });
  }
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
    SET interviewer_id = ?, status = 'assigned', assigned_at = ?, dispatch_rule = '手动分配'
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

router.post("/:id/reassign", auth("manager"), (req, res) => {
  const { interviewerId } = req.body;

  if (!interviewerId) {
    return res.status(400).json({ code: 400, message: "请选择回访员" });
  }

  const task = db
    .prepare("SELECT * FROM callback_tasks WHERE id = ?")
    .get(req.params.id);

  if (!task) {
    return res.status(404).json({ code: 404, message: "任务不存在" });
  }

  const interviewer = db
    .prepare("SELECT * FROM users WHERE id = ? AND role = 'interviewer'")
    .get(interviewerId);

  if (!interviewer) {
    return res.status(400).json({ code: 400, message: "回访员不存在" });
  }

  db
    .prepare(
      "UPDATE callback_tasks SET interviewer_id = ?, assigned_at = ?, dispatch_rule = '手动调配' WHERE id = ?",
    )
    .run(
      interviewerId, dayjs().format("YYYY-MM-DD HH:mm:ss"), req.params.id);

  res.json({ code: 200, message: "调配成功" });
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
    SELECT u.id, u.name, u.phone, u.area, u.specialty_types,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('assigned', 'processing')) as pending_count,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'overdue') as overdue_count
    FROM users u
    WHERE role = 'interviewer'
    ORDER BY pending_count ASC, overdue_count ASC
  `,
    )
    .all();

  interviewers.forEach((i) => {
    i.area_list = i.area ? i.area.split(",") : [];
    i.specialty_list = i.specialty_types
      ? i.specialty_types.split(",")
      : [];
    i.total_load = i.pending_count + i.overdue_count;
  });

  res.json({ code: 200, data: interviewers });
});

router.get("/interviewers/:id/workload", auth(), (req, res) => {
  const interviewerId = req.params.id;

  if (
    req.user.role === "interviewer" &&
    req.user.id !== parseInt(interviewerId)
  ) {
    return res.status(403).json({ code: 403, message: "无权限查看" });
  }

  const stats = db
    .prepare(
      `
    SELECT
      (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = ? AND status IN ('assigned', 'processing')) as pending,
      (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = ? AND status = 'overdue') as overdue,
      (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = ? AND status IN ('completed', 'closed')) as completed,
      (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = ? AND status = 'rectifying') as rectifying
  `,
    )
    .get(interviewerId, interviewerId, interviewerId, interviewerId);

  const todayStart = dayjs().startOf("day").format("YYYY-MM-DD HH:mm:ss");
  const todayStats = db
    .prepare(
      `
    SELECT
      COUNT(*) as today_completed
    FROM callback_tasks
    WHERE interviewer_id = ? AND status IN ('completed', 'closed') AND DATE(completed_at) >= ?
  `,
    )
    .get(interviewerId, todayStart);

  const avgCompletion = db
    .prepare(
      `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN completed_at <= callback_deadline THEN 1 ELSE 0 END) as on_time
    FROM callback_tasks
    WHERE interviewer_id = ? AND status IN ('completed', 'closed')
  `,
    )
    .get(interviewerId);

  const onTimeRate =
    avgCompletion.total > 0
      ? (avgCompletion.on_time / avgCompletion.total) * 100
      : 0;

  res.json({
    code: 200,
    data: {
      ...stats,
      today_completed: todayStats.today_completed,
      on_time_rate: parseFloat(onTimeRate.toFixed(1)),
      total: avgCompletion.total,
    },
  });
});

module.exports = router;
