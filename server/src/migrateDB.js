const Database = require("better-sqlite3");
const path = require("path");

const dbPath = path.join(__dirname, "../data.db");
const db = new Database(dbPath);

console.log("开始数据库迁移...");

db.pragma("foreign_keys = OFF");

try {
  const columns = db
    .prepare("PRAGMA table_info(users)")
    .all()
    .map((c) => c.name);

  if (!columns.includes("area")) {
    db.exec(`
      ALTER TABLE users ADD COLUMN area TEXT;
    `);
    console.log("已添加 users.area 字段");
  }

  if (!columns.includes("specialty_types")) {
    db.exec(`
      ALTER TABLE users ADD COLUMN specialty_types TEXT;
    `);
    console.log("已添加 users.specialty_types 字段");
  }

  const taskColumns = db
    .prepare("PRAGMA table_info(callback_tasks)")
    .all()
    .map((c) => c.name);

  if (!taskColumns.includes("dispatch_rule")) {
    db.exec(`
      ALTER TABLE callback_tasks ADD COLUMN dispatch_rule TEXT;
    `);
    console.log("已添加 callback_tasks.dispatch_rule 字段");
  }

  const areas = ["东城区,西城区", "朝阳区,海淀区", "丰台区,石景山区"];
  const specialties = [
    "社会保障,医疗服务",
    "户籍办理,住房问题,市政建设",
    "消费投诉,教育咨询,交通出行,劳动纠纷,环境保护",
  ];

  const interviewers = db
    .prepare("SELECT id FROM users WHERE role = 'interviewer' ORDER BY id")
    .all();

  const updateUser = db.prepare(
    "UPDATE users SET area = ?, specialty_types = ? WHERE id = ?",
  );

  interviewers.forEach((user, index) => {
    updateUser.run(
      areas[index % areas.length],
      specialties[index % specialties.length],
      user.id,
    );
  });

  console.log("已更新回访员的区域和擅长类型");

  db.pragma("foreign_keys = ON");
  console.log("数据库迁移完成！");
} catch (err) {
  console.error("迁移失败:", err);
  db.pragma("foreign_keys = ON");
} finally {
  db.close();
}
