const express = require("express");
const cors = require("cors");
const dayjs = require("dayjs");
const db = require("./db");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const matterRoutes = require("./routes/matters");
const taskRoutes = require("./routes/callbackTasks");
const callbackRecordRoutes = require("./routes/callbackRecords");
const rectificationRoutes = require("./routes/rectifications");
const specialRectificationRoutes = require("./routes/specialRectifications");
const statisticsRoutes = require("./routes/statistics");
const departmentRoutes = require("./routes/departments");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(
    `[${dayjs().format("YYYY-MM-DD HH:mm:ss")}] ${req.method} ${req.url}`,
  );
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/matters", matterRoutes);
app.use("/api/callback-tasks", taskRoutes);
app.use("/api/callback-records", callbackRecordRoutes);
app.use("/api/rectifications", rectificationRoutes);
app.use("/api/special-rectifications", specialRectificationRoutes);
app.use("/api/statistics", statisticsRoutes);
app.use("/api/departments", departmentRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    code: 200,
    message: "系统运行正常",
    timestamp: dayjs().format("YYYY-MM-DD HH:mm:ss"),
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ code: 500, message: "服务器内部错误" });
});

setInterval(() => {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    UPDATE callback_tasks 
    SET status = 'overdue' 
    WHERE status IN ('assigned', 'processing')
    AND callback_deadline < ?
  `,
  ).run(now);
}, 60000);

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║              群众诉求回访系统 - 后端服务                  ║
╠══════════════════════════════════════════════════════════╣
║  服务地址: http://localhost:${PORT}                         ║
║  启动时间: ${dayjs().format("YYYY-MM-DD HH:mm:ss")}           ║
╠══════════════════════════════════════════════════════════╣
║  测试账号:                                               ║
║    管理员: admin / 123456                               ║
║    回访员: fangwen1 / 123456                             ║
║    回访员: fangwen2 / 123456                             ║
║    回访员: fangwen3 / 123456                             ║
║    管理员: guanli1 / 123456                              ║
╚══════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
