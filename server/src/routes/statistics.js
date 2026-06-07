const express = require("express");
const dayjs = require("dayjs");
const db = require("../db");
const { auth } = require("../middleware/auth");

const router = express.Router();

router.get("/overview", auth("manager"), (req, res) => {
  const totalTasks = db
    .prepare("SELECT COUNT(*) as count FROM callback_tasks")
    .get().count;
  const completedTasks = db
    .prepare(
      "SELECT COUNT(*) as count FROM callback_tasks WHERE status IN ('completed', 'closed')",
    )
    .get().count;
  const pendingTasks = db
    .prepare(
      "SELECT COUNT(*) as count FROM callback_tasks WHERE status IN ('pending', 'assigned', 'processing')",
    )
    .get().count;
  const overdueTasks = db
    .prepare(
      "SELECT COUNT(*) as count FROM callback_tasks WHERE status = 'overdue'",
    )
    .get().count;

  const totalRecords = db
    .prepare("SELECT COUNT(*) as count FROM callback_records")
    .get().count;
  const satisfiedRecords = db
    .prepare(
      "SELECT COUNT(*) as count FROM callback_records WHERE is_satisfied = 1",
    )
    .get().count;
  const satisfactionRate =
    totalRecords > 0 ? ((satisfiedRecords / totalRecords) * 100).toFixed(1) : 0;

  const pendingRectifications = db
    .prepare(
      "SELECT COUNT(*) as count FROM rectification_records WHERE status != 'completed'",
    )
    .get().count;
  const completedRectifications = db
    .prepare(
      "SELECT COUNT(*) as count FROM rectification_records WHERE status = 'completed'",
    )
    .get().count;

  const completionRate =
    totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0;

  res.json({
    code: 200,
    data: {
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      completionRate,
      totalRecords,
      satisfiedRecords,
      satisfactionRate,
      pendingRectifications,
      completedRectifications,
    },
  });
});

router.get("/completion-trend", auth("manager"), (req, res) => {
  const { days = 7 } = req.query;
  const data = [];

  for (let i = parseInt(days) - 1; i >= 0; i--) {
    const date = dayjs().subtract(i, "day").format("YYYY-MM-DD");
    const nextDate = dayjs()
      .subtract(i - 1, "day")
      .format("YYYY-MM-DD");

    const total = db
      .prepare(
        `
      SELECT COUNT(*) as count FROM callback_tasks
      WHERE DATE(created_at) <= ?
    `,
      )
      .get(date).count;

    const completed = db
      .prepare(
        `
      SELECT COUNT(*) as count FROM callback_tasks
      WHERE status IN ('completed', 'closed') AND DATE(completed_at) <= ?
    `,
      )
      .get(date).count;

    data.push({
      date,
      total,
      completed,
      rate: total > 0 ? ((completed / total) * 100).toFixed(1) : 0,
    });
  }

  res.json({ code: 200, data });
});

router.get("/satisfaction-distribution", auth("manager"), (req, res) => {
  const scores = db
    .prepare(
      `
    SELECT total_score, COUNT(*) as count
    FROM callback_records
    GROUP BY total_score
    ORDER BY total_score
  `,
    )
    .all();

  const distribution = [
    { name: "非常满意 (14-15分)", value: 0 },
    { name: "满意 (12-13分)", value: 0 },
    { name: "一般 (9-11分)", value: 0 },
    { name: "不满意 (6-8分)", value: 0 },
    { name: "很不满意 (3-5分)", value: 0 },
  ];

  scores.forEach((s) => {
    if (s.total_score >= 14) distribution[0].value += s.count;
    else if (s.total_score >= 12) distribution[1].value += s.count;
    else if (s.total_score >= 9) distribution[2].value += s.count;
    else if (s.total_score >= 6) distribution[3].value += s.count;
    else distribution[4].value += s.count;
  });

  res.json({ code: 200, data: distribution });
});

router.get("/score-breakdown", auth("manager"), (req, res) => {
  const data = db
    .prepare(
      `
    SELECT 
      AVG(result_score) as avg_result,
      AVG(efficiency_score) as avg_efficiency,
      AVG(attitude_score) as avg_attitude
    FROM callback_records
  `,
    )
    .get();

  res.json({
    code: 200,
    data: [
      { name: "办理结果", value: parseFloat(data.avg_result.toFixed(2)) },
      { name: "办事效率", value: parseFloat(data.avg_efficiency.toFixed(2)) },
      { name: "服务态度", value: parseFloat(data.avg_attitude.toFixed(2)) },
    ],
  });
});

router.get("/department-satisfaction", auth("manager"), (req, res) => {
  const data = db
    .prepare(
      `
    SELECT 
      d.id, d.name as department,
      COUNT(cr.id) as total_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count
    FROM departments d
    LEFT JOIN matters m ON d.id = m.lead_department_id
    LEFT JOIN callback_records cr ON m.id = cr.matter_id
    WHERE cr.id IS NOT NULL
    GROUP BY d.id
    ORDER BY avg_score DESC
  `,
    )
    .all();

  data.forEach((item) => {
    item.satisfaction_rate =
      item.total_count > 0
        ? ((item.satisfied_count / item.total_count) * 100).toFixed(1)
        : 0;
    item.avg_score = parseFloat(item.avg_score.toFixed(2));
  });

  res.json({ code: 200, data });
});

router.get("/type-satisfaction", auth("manager"), (req, res) => {
  const data = db
    .prepare(
      `
    SELECT 
      m.type,
      COUNT(cr.id) as total_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count
    FROM matters m
    LEFT JOIN callback_records cr ON m.id = cr.matter_id
    WHERE cr.id IS NOT NULL
    GROUP BY m.type
    ORDER BY avg_score ASC
    LIMIT 10
  `,
    )
    .all();

  data.forEach((item) => {
    item.satisfaction_rate =
      item.total_count > 0
        ? ((item.satisfied_count / item.total_count) * 100).toFixed(1)
        : 0;
    item.avg_score = parseFloat(item.avg_score.toFixed(2));
  });

  res.json({ code: 200, data });
});

router.get("/common-problems", auth("manager"), (req, res) => {
  const { limit = 10 } = req.query;

  const lowEfficiency = db
    .prepare(
      `
    SELECT 
      m.type,
      COUNT(*) as count,
      AVG(cr.efficiency_score) as avg_score
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    WHERE cr.efficiency_score <= 2
    GROUP BY m.type
    ORDER BY count DESC
    LIMIT ?
  `,
    )
    .all(parseInt(limit));

  const lowAttitude = db
    .prepare(
      `
    SELECT 
      d.name as department,
      COUNT(*) as count,
      AVG(cr.attitude_score) as avg_score
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    WHERE cr.attitude_score <= 2
    GROUP BY d.id
    ORDER BY count DESC
    LIMIT ?
  `,
    )
    .all(parseInt(limit));

  const keywords = db
    .prepare(
      `
    SELECT 
      m.type,
      d.name as department,
      cr.feedback
    FROM callback_records cr
    LEFT JOIN matters m ON cr.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    WHERE cr.is_satisfied = 0
    ORDER BY cr.created_at DESC
    LIMIT 50
  `,
    )
    .all();

  const problemKeywords = [
    "慢",
    "久",
    "等",
    "效率",
    "态度",
    "不耐烦",
    "繁琐",
    "复杂",
    "跑",
    "折腾",
    "推",
    "拖",
  ];
  const keywordCounts = {};

  keywords.forEach((item) => {
    problemKeywords.forEach((kw) => {
      if (item.feedback && item.feedback.includes(kw)) {
        if (!keywordCounts[kw]) {
          keywordCounts[kw] = {
            keyword: kw,
            count: 0,
            relatedTypes: new Set(),
            relatedDepts: new Set(),
          };
        }
        keywordCounts[kw].count++;
        if (item.type) keywordCounts[kw].relatedTypes.add(item.type);
        if (item.department)
          keywordCounts[kw].relatedDepts.add(item.department);
      }
    });
  });

  const commonProblems = Object.values(keywordCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, parseInt(limit))
    .map((item) => ({
      ...item,
      relatedTypes: Array.from(item.relatedTypes).slice(0, 3),
      relatedDepts: Array.from(item.relatedDepts).slice(0, 3),
    }));

  res.json({
    code: 200,
    data: {
      lowEfficiency: lowEfficiency.map((item) => ({
        ...item,
        avg_score: parseFloat(item.avg_score.toFixed(2)),
      })),
      lowAttitude: lowAttitude.map((item) => ({
        ...item,
        avg_score: parseFloat(item.avg_score.toFixed(2)),
      })),
      commonProblems,
    },
  });
});

router.get("/rectification-progress", auth("manager"), (req, res) => {
  const data = db
    .prepare(
      `
    SELECT 
      d.id, d.name as department,
      COUNT(rr.id) as total_count,
      SUM(CASE WHEN rr.status = 'completed' THEN 1 ELSE 0 END) as completed_count,
      SUM(CASE WHEN rr.status = 'processing' THEN 1 ELSE 0 END) as processing_count,
      SUM(CASE WHEN rr.status = 'pending' THEN 1 ELSE 0 END) as pending_count
    FROM departments d
    LEFT JOIN rectification_records rr ON d.id = rr.department_id
    WHERE rr.id IS NOT NULL
    GROUP BY d.id
    ORDER BY total_count DESC
  `,
    )
    .all();

  data.forEach((item) => {
    item.completion_rate =
      item.total_count > 0
        ? ((item.completed_count / item.total_count) * 100).toFixed(1)
        : 0;
  });

  res.json({ code: 200, data });
});

router.get("/good-cases", auth("manager"), (req, res) => {
  const { page = 1, pageSize = 10 } = req.query;
  const offset = (page - 1) * pageSize;

  const total = db
    .prepare("SELECT COUNT(*) as count FROM good_cases")
    .get().count;

  const list = db
    .prepare(
      `
    SELECT gc.*, m.matter_no, m.citizen_name, m.type as matter_type,
           d.name as department_name, u.name as interviewer_name,
           cr.result_score, cr.efficiency_score, cr.attitude_score
    FROM good_cases gc
    LEFT JOIN matters m ON gc.matter_id = m.id
    LEFT JOIN departments d ON m.lead_department_id = d.id
    LEFT JOIN callback_records cr ON gc.callback_record_id = cr.id
    LEFT JOIN users u ON cr.interviewer_id = u.id
    ORDER BY gc.created_at DESC
    LIMIT ? OFFSET ?
  `,
    )
    .all(parseInt(pageSize), offset);

  res.json({
    code: 200,
    data: { list, total, page: parseInt(page), pageSize: parseInt(pageSize) },
  });
});

router.get("/multi-callback-trend", auth("manager"), (req, res) => {
  const data = db
    .prepare(
      `
    SELECT 
      ct.callback_round,
      COUNT(DISTINCT ct.matter_id) as matter_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(cr.id) as satisfaction_rate
    FROM callback_tasks ct
    LEFT JOIN callback_records cr ON ct.id = cr.task_id
    WHERE cr.id IS NOT NULL
    GROUP BY ct.callback_round
    ORDER BY ct.callback_round
  `,
    )
    .all();

  data.forEach((item) => {
    item.avg_score = parseFloat(item.avg_score.toFixed(2));
    item.satisfaction_rate = parseFloat(item.satisfaction_rate.toFixed(1));
  });

  res.json({ code: 200, data });
});

router.get("/interviewer-stats", auth("manager"), (req, res) => {
  const { period = "all" } = req.query;

  let dateWhere = "";
  const params = [];

  if (period === "month") {
    dateWhere = " AND DATE(cr.callback_time) >= ?";
    params.push(dayjs().subtract(30, "day").format("YYYY-MM-DD"));
  } else if (period === "week") {
    dateWhere = " AND DATE(cr.callback_time) >= ?";
    params.push(dayjs().subtract(7, "day").format("YYYY-MM-DD"));
  }

  const data = db
    .prepare(
      `
    SELECT 
      u.id, u.name, u.area, u.specialty_types,
      COUNT(cr.id) as total_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count,
      SUM(CASE WHEN cr.callback_round > 1 THEN 1 ELSE 0 END) as followup_count,
      SUM(CASE WHEN ct.completed_at <= ct.callback_deadline THEN 1 ELSE 0 END) as on_time_count
    FROM users u
    LEFT JOIN callback_records cr ON u.id = cr.interviewer_id
    LEFT JOIN callback_tasks ct ON cr.task_id = ct.id
    WHERE u.role = 'interviewer' ${dateWhere}
    GROUP BY u.id
    ORDER BY total_count DESC, satisfaction_rate DESC
  `,
    )
    .all(...params);

  const pendingData = db
    .prepare(
      `
    SELECT 
      interviewer_id,
      COUNT(*) as pending_count,
      SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) as overdue_count
    FROM callback_tasks
    WHERE status IN ('assigned', 'processing', 'overdue')
    GROUP BY interviewer_id
  `,
    )
    .all();

  const pendingMap = {};
  pendingData.forEach((p) => {
    pendingMap[p.interviewer_id] = p;
  });

  data.forEach((item) => {
    const pending = pendingMap[item.id] || {
      pending_count: 0,
      overdue_count: 0,
    };

    item.satisfaction_rate =
      item.total_count > 0
        ? parseFloat(
            ((item.satisfied_count / item.total_count) * 100).toFixed(1),
          )
        : 0;
    item.on_time_rate =
      item.total_count > 0
        ? parseFloat(((item.on_time_count / item.total_count) * 100).toFixed(1))
        : 0;
    item.avg_score = item.avg_score ? parseFloat(item.avg_score.toFixed(2)) : 0;
    item.pending_count = pending.pending_count;
    item.overdue_count = pending.overdue_count;
    item.current_load = pending.pending_count + pending.overdue_count;
    item.followup_rate =
      item.total_count > 0
        ? parseFloat(
            ((item.followup_count / item.total_count) * 100).toFixed(1),
          )
        : 0;

    const loadScore = Math.max(0, 100 - item.current_load * 10);
    const quantityScore = Math.min(100, item.total_count * 5);
    const qualityScore =
      item.satisfaction_rate * 0.4 +
      item.on_time_rate * 0.3 +
      (item.avg_score / 15) * 100 * 0.3;
    const followupScore =
      item.followup_count > 0 ? Math.min(100, item.followup_rate) : 100;

    item.performance_score = parseFloat(
      (
        loadScore * 0.2 +
        quantityScore * 0.3 +
        qualityScore * 0.35 +
        followupScore * 0.15
      ).toFixed(1),
    );

    item.area_list = item.area ? item.area.split(",") : [];
    item.specialty_list = item.specialty_types
      ? item.specialty_types.split(",")
      : [];
  });

  data.sort((a, b) => b.performance_score - a.performance_score);
  data.forEach((item, index) => {
    item.rank = index + 1;
  });

  res.json({ code: 200, data });
});

router.get("/interviewer-performance-ranking", auth("manager"), (req, res) => {
  const { period = "all", limit = 10 } = req.query;

  let dateWhere = "";
  const params = [];

  if (period === "month") {
    dateWhere = " AND DATE(cr.callback_time) >= ?";
    params.push(dayjs().subtract(30, "day").format("YYYY-MM-DD"));
  } else if (period === "week") {
    dateWhere = " AND DATE(cr.callback_time) >= ?";
    params.push(dayjs().subtract(7, "day").format("YYYY-MM-DD"));
  }

  const data = db
    .prepare(
      `
    SELECT 
      u.id, u.name,
      COUNT(cr.id) as total_count,
      AVG(cr.total_score) as avg_score,
      SUM(CASE WHEN cr.is_satisfied = 1 THEN 1 ELSE 0 END) as satisfied_count,
      SUM(CASE WHEN ct.completed_at <= ct.callback_deadline THEN 1 ELSE 0 END) as on_time_count,
      SUM(CASE WHEN cr.callback_round > 1 THEN 1 ELSE 0 END) as followup_count
    FROM users u
    LEFT JOIN callback_records cr ON u.id = cr.interviewer_id
    LEFT JOIN callback_tasks ct ON cr.task_id = ct.id
    WHERE u.role = 'interviewer' ${dateWhere}
    GROUP BY u.id
    HAVING COUNT(cr.id) > 0
    ORDER BY total_count DESC
    LIMIT ?
  `,
    )
    .all(...params, parseInt(limit));

  const pendingData = db
    .prepare(
      `
    SELECT 
      interviewer_id,
      COUNT(*) as pending_count
    FROM callback_tasks
    WHERE status IN ('assigned', 'processing', 'overdue')
    GROUP BY interviewer_id
  `,
    )
    .all();

  const pendingMap = {};
  pendingData.forEach((p) => {
    pendingMap[p.interviewer_id] = p.pending_count;
  });

  const result = data.map((item, index) => {
    const pendingCount = pendingMap[item.id] || 0;

    const satisfactionRate =
      item.total_count > 0
        ? (item.satisfied_count / item.total_count) * 100
        : 0;
    const onTimeRate =
      item.total_count > 0 ? (item.on_time_count / item.total_count) * 100 : 0;
    const avgScore = item.avg_score ? item.avg_score : 0;

    const loadScore = Math.max(0, 100 - pendingCount * 10);
    const quantityScore = Math.min(100, item.total_count * 5);
    const qualityScore =
      satisfactionRate * 0.4 + onTimeRate * 0.3 + (avgScore / 15) * 100 * 0.3;
    const followupRate =
      item.total_count > 0 ? (item.followup_count / item.total_count) * 100 : 0;
    const followupScore =
      item.followup_count > 0 ? Math.min(100, followupRate) : 100;

    const performanceScore =
      loadScore * 0.2 +
      quantityScore * 0.3 +
      qualityScore * 0.35 +
      followupScore * 0.15;

    return {
      id: item.id,
      name: item.name,
      rank: index + 1,
      total_count: item.total_count,
      avg_score: parseFloat(avgScore.toFixed(2)),
      satisfaction_rate: parseFloat(satisfactionRate.toFixed(1)),
      on_time_rate: parseFloat(onTimeRate.toFixed(1)),
      followup_count: item.followup_count,
      pending_count: pendingCount,
      performance_score: parseFloat(performanceScore.toFixed(1)),
    };
  });

  result.sort((a, b) => b.performance_score - a.performance_score);
  result.forEach((item, index) => {
    item.rank = index + 1;
  });

  res.json({ code: 200, data: result });
});

router.get("/interviewer-workload", auth("manager"), (req, res) => {
  const interviewers = db
    .prepare(
      `
    SELECT u.id, u.name, u.area, u.specialty_types,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'pending') as status_pending,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'assigned') as status_assigned,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'processing') as status_processing,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'overdue') as status_overdue,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status = 'rectifying') as status_rectifying,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('completed', 'closed')) as status_completed,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND DATE(created_at) >= ?) as today_new,
           (SELECT COUNT(*) FROM callback_tasks WHERE interviewer_id = u.id AND status IN ('completed', 'closed') AND DATE(completed_at) >= ?) as today_completed
    FROM users u
    WHERE u.role = 'interviewer'
    ORDER BY status_overdue DESC, status_assigned DESC
  `,
    )
    .all(dayjs().format("YYYY-MM-DD"), dayjs().format("YYYY-MM-DD"));

  interviewers.forEach((i) => {
    i.total_pending =
      i.status_assigned + i.status_processing + i.status_overdue;
    i.total_load = i.total_pending + i.status_rectifying;
    i.area_list = i.area ? i.area.split(",") : [];
    i.specialty_list = i.specialty_types ? i.specialty_types.split(",") : [];
  });

  const maxLoad = Math.max(...interviewers.map((x) => x.total_load), 1);
  interviewers.forEach((i) => {
    i.load_percentage = Math.round((i.total_load / maxLoad) * 100);
    i.load_level =
      i.total_load >= 10 ? "high" : i.total_load >= 5 ? "medium" : "low";
  });

  const summary = {
    total_interviewers: interviewers.length,
    total_pending: interviewers.reduce((sum, i) => sum + i.total_pending, 0),
    total_overdue: interviewers.reduce((sum, i) => sum + i.status_overdue, 0),
    avg_load: parseFloat(
      (
        interviewers.reduce((sum, i) => sum + i.total_load, 0) /
        interviewers.length
      ).toFixed(1),
    ),
    today_total_new: interviewers.reduce((sum, i) => sum + i.today_new, 0),
    today_total_completed: interviewers.reduce(
      (sum, i) => sum + i.today_completed,
      0,
    ),
  };

  res.json({
    code: 200,
    data: {
      list: interviewers,
      summary,
    },
  });
});

router.get("/special-rectification-overview", auth("manager"), (req, res) => {
  const total = db
    .prepare("SELECT COUNT(*) as count FROM special_rectifications")
    .get().count;
  const pending = db
    .prepare(
      "SELECT COUNT(*) as count FROM special_rectifications WHERE status = 'pending'",
    )
    .get().count;
  const processing = db
    .prepare(
      "SELECT COUNT(*) as count FROM special_rectifications WHERE status = 'processing'",
    )
    .get().count;
  const reviewing = db
    .prepare(
      "SELECT COUNT(*) as count FROM special_rectifications WHERE status = 'reviewing'",
    )
    .get().count;
  const completed = db
    .prepare(
      "SELECT COUNT(*) as count FROM special_rectifications WHERE status = 'completed'",
    )
    .get().count;
  const escalated = db
    .prepare(
      "SELECT COUNT(*) as count FROM special_rectifications WHERE status = 'escalated'",
    )
    .get().count;

  const list = db
    .prepare(
      `
    SELECT sr.*, d.name as department_name,
           (SELECT MAX(progress_percent) FROM rectification_progress WHERE special_rectification_id = sr.id) as current_progress
    FROM special_rectifications sr
    LEFT JOIN departments d ON sr.department_id = d.id
    WHERE sr.status IN ('pending', 'processing', 'reviewing')
    ORDER BY sr.created_at DESC
    LIMIT 5
  `,
    )
    .all();

  res.json({
    code: 200,
    data: {
      total,
      pending,
      processing,
      reviewing,
      completed,
      escalated,
      active_list: list,
    },
  });
});

module.exports = router;
