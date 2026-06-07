const Database = require("better-sqlite3");
const path = require("path");
const bcrypt = require("bcryptjs");
const dayjs = require("dayjs");

const dbPath = path.join(__dirname, "../data.db");
const db = new Database(dbPath);

console.log("开始初始化数据库...");

db.pragma("foreign_keys = OFF");

db.exec(`
  DROP TABLE IF EXISTS callback_records;
  DROP TABLE IF EXISTS rectification_records;
  DROP TABLE IF EXISTS rectification_progress;
  DROP TABLE IF EXISTS special_rectifications;
  DROP TABLE IF EXISTS good_cases;
  DROP TABLE IF EXISTS callback_tasks;
  DROP TABLE IF EXISTS matters;
  DROP TABLE IF EXISTS departments;
  DROP TABLE IF EXISTS users;
`);

db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('interviewer', 'manager')),
    phone TEXT,
    area TEXT,
    specialty_types TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE matters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    matter_no TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    content TEXT NOT NULL,
    citizen_name TEXT NOT NULL,
    citizen_phone TEXT NOT NULL,
    citizen_address TEXT,
    lead_department_id INTEGER NOT NULL,
    handler TEXT,
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'closed')),
    deadline TEXT,
    completed_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lead_department_id) REFERENCES departments(id)
  );

  CREATE TABLE callback_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_no TEXT UNIQUE NOT NULL,
    matter_id INTEGER NOT NULL,
    interviewer_id INTEGER,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'assigned', 'processing', 'completed', 'overdue', 'rectifying', 'closed')),
    callback_deadline TEXT NOT NULL,
    callback_round INTEGER NOT NULL DEFAULT 1,
    last_reminded_at TEXT,
    assigned_at TEXT,
    completed_at TEXT,
    dispatch_rule TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (matter_id) REFERENCES matters(id),
    FOREIGN KEY (interviewer_id) REFERENCES users(id)
  );

  CREATE TABLE callback_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    matter_id INTEGER NOT NULL,
    interviewer_id INTEGER NOT NULL,
    result_score INTEGER NOT NULL CHECK (result_score BETWEEN 1 AND 5),
    efficiency_score INTEGER NOT NULL CHECK (efficiency_score BETWEEN 1 AND 5),
    attitude_score INTEGER NOT NULL CHECK (attitude_score BETWEEN 1 AND 5),
    total_score INTEGER NOT NULL,
    is_satisfied INTEGER NOT NULL CHECK (is_satisfied IN (0, 1)),
    feedback TEXT,
    has_new_demand INTEGER NOT NULL DEFAULT 0 CHECK (has_new_demand IN (0, 1)),
    new_demand_content TEXT,
    callback_time TEXT NOT NULL,
    callback_round INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES callback_tasks(id),
    FOREIGN KEY (matter_id) REFERENCES matters(id),
    FOREIGN KEY (interviewer_id) REFERENCES users(id)
  );

  CREATE TABLE rectification_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    matter_id INTEGER NOT NULL,
    callback_record_id INTEGER NOT NULL,
    department_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    measures TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed')),
    deadline TEXT,
    completed_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (matter_id) REFERENCES matters(id),
    FOREIGN KEY (callback_record_id) REFERENCES callback_records(id),
    FOREIGN KEY (department_id) REFERENCES departments(id)
  );

  CREATE TABLE good_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    matter_id INTEGER UNIQUE NOT NULL,
    callback_record_id INTEGER UNIQUE NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    feedback TEXT,
    scores TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (matter_id) REFERENCES matters(id),
    FOREIGN KEY (callback_record_id) REFERENCES callback_records(id)
  );

  CREATE TABLE special_rectifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_no TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    rectification_type TEXT NOT NULL CHECK (rectification_type IN ('matter_type', 'department', 'keyword')),
    target_value TEXT NOT NULL,
    target_description TEXT,
    department_id INTEGER,
    requirement TEXT NOT NULL,
    deadline TEXT NOT NULL,
    pass_threshold INTEGER NOT NULL DEFAULT 80,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'reviewing', 'completed', 'rejected', 'escalated')),
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    started_at TEXT,
    closed_at TEXT,
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  );

  CREATE TABLE rectification_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    special_rectification_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    progress_percent INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (special_rectification_id) REFERENCES special_rectifications(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  );

  CREATE INDEX idx_matters_status ON matters(status);
  CREATE INDEX idx_matters_department ON matters(lead_department_id);
  CREATE INDEX idx_tasks_status ON callback_tasks(status);
  CREATE INDEX idx_tasks_interviewer ON callback_tasks(interviewer_id);
  CREATE INDEX idx_tasks_deadline ON callback_tasks(callback_deadline);
  CREATE INDEX idx_records_matter ON callback_records(matter_id);
  CREATE INDEX idx_records_satisfied ON callback_records(is_satisfied);
  CREATE INDEX idx_sr_status ON special_rectifications(status);
  CREATE INDEX idx_sr_department ON special_rectifications(department_id);
  CREATE INDEX idx_sr_type ON special_rectifications(rectification_type);
  CREATE INDEX idx_rp_sr_id ON rectification_progress(special_rectification_id);
`);

console.log("表结构创建完成，开始插入模拟数据...");

const departments = [
  { name: "民政局", code: "MZJ" },
  { name: "公安局", code: "GAJ" },
  { name: "人力资源和社会保障局", code: "RSJ" },
  { name: "住房和城乡建设局", code: "ZJJ" },
  { name: "市场监督管理局", code: "SCJ" },
  { name: "教育局", code: "JYJ" },
  { name: "卫生健康委员会", code: "WJW" },
  { name: "交通局", code: "JTJ" },
];

const insertDept = db.prepare(
  "INSERT INTO departments (name, code) VALUES (?, ?)",
);
departments.forEach((d) => insertDept.run(d.name, d.code));
console.log("部门数据插入完成");

const users = [
  {
    username: "admin",
    password: "123456",
    name: "系统管理员",
    role: "manager",
    phone: "13800138000",
  },
  {
    username: "fangwen1",
    password: "123456",
    name: "李回访",
    role: "interviewer",
    phone: "13900139001",
  },
  {
    username: "fangwen2",
    password: "123456",
    name: "王调查",
    role: "interviewer",
    phone: "13900139002",
  },
  {
    username: "fangwen3",
    password: "123456",
    name: "张问询",
    role: "interviewer",
    phone: "13900139003",
  },
  {
    username: "guanli1",
    password: "123456",
    name: "赵主管",
    role: "manager",
    phone: "13700137001",
  },
];

const insertUser = db.prepare(
  "INSERT INTO users (username, password, name, role, phone, area, specialty_types) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const userAreas = [
  null,
  "东城区,西城区",
  "朝阳区,海淀区",
  "丰台区,石景山区",
  null,
];
const userSpecialties = [
  null,
  "社会保障,医疗服务",
  "户籍办理,住房问题,市政建设",
  "消费投诉,教育咨询,交通出行,劳动纠纷,环境保护",
  null,
];
users.forEach((u, index) => {
  const hash = bcrypt.hashSync(u.password, 10);
  insertUser.run(
    u.username,
    hash,
    u.name,
    u.role,
    u.phone,
    userAreas[index],
    userSpecialties[index],
  );
});
console.log("用户数据插入完成");

const matterTypes = [
  "社会保障",
  "户籍办理",
  "劳动纠纷",
  "住房问题",
  "消费投诉",
  "教育咨询",
  "医疗服务",
  "交通出行",
  "市政建设",
  "环境保护",
];

const matterTemplates = [
  {
    type: "社会保障",
    title: "养老保险待遇核算问题",
    content: "反映养老保险待遇核算有误，要求重新核算并补发差额",
  },
  {
    type: "户籍办理",
    title: "户口迁移手续办理",
    content: "因工作调动需办理户口迁移，咨询办理流程和所需材料",
  },
  {
    type: "劳动纠纷",
    title: "拖欠工资问题",
    content: "反映所在公司拖欠3个月工资，要求协助追讨",
  },
  {
    type: "住房问题",
    title: "小区物业纠纷",
    content: "反映小区物业服务质量差，收费不合理",
  },
  {
    type: "消费投诉",
    title: "网购商品质量问题",
    content: "网购商品存在质量缺陷，商家拒绝退换货",
  },
  {
    type: "教育咨询",
    title: "入学政策咨询",
    content: "咨询适龄儿童入学政策和学区划分",
  },
  {
    type: "医疗服务",
    title: "医院服务态度投诉",
    content: "反映某医院窗口工作人员服务态度差",
  },
  {
    type: "交通出行",
    title: "公交线路优化建议",
    content: "建议优化某片区公交线路，方便居民出行",
  },
  {
    type: "市政建设",
    title: "道路破损维修",
    content: "反映某路段道路破损严重，影响通行",
  },
  {
    type: "环境保护",
    title: "噪音污染投诉",
    content: "反映夜间施工噪音扰民，要求查处",
  },
  {
    type: "社会保障",
    title: "医疗保险报销问题",
    content: "反映异地就医医保报销流程繁琐，到账慢",
  },
  {
    type: "户籍办理",
    title: "身份证补办",
    content: "身份证丢失，咨询补办流程和加急办理渠道",
  },
  {
    type: "劳动纠纷",
    title: "工伤认定问题",
    content: "工作中受伤，单位不配合工伤认定",
  },
  {
    type: "住房问题",
    title: "房产证办理拖延",
    content: "反映开发商拖延办理房产证，已逾期两年",
  },
  {
    type: "消费投诉",
    title: "预付费卡退款难",
    content: "办理健身卡后店铺关门，要求退还余额",
  },
  {
    type: "教育咨询",
    title: "校外培训机构整治",
    content: "反映某校外培训机构违规收费，要求查处",
  },
  {
    type: "医疗服务",
    title: "挂号难问题",
    content: "反映大医院挂号难，建议优化预约系统",
  },
  {
    type: "交通出行",
    title: "停车难问题",
    content: "反映老旧小区停车位不足，乱停车现象严重",
  },
  {
    type: "市政建设",
    title: "路灯故障报修",
    content: "反映某路段路灯多日不亮，存在安全隐患",
  },
  {
    type: "环境保护",
    title: "垃圾清运不及时",
    content: "反映小区垃圾清运不及时，异味扰民",
  },
];

const citizenNames = [
  "陈大爷",
  "李阿姨",
  "王大哥",
  "张大姐",
  "刘老伯",
  "赵阿姨",
  "孙先生",
  "周女士",
  "吴大叔",
  "郑大妈",
  "马师傅",
  "朱女士",
  "胡先生",
  "林阿姨",
  "何大爷",
  "罗女士",
  "梁先生",
  "宋大姐",
  "唐老伯",
  "许阿姨",
];

const phonePrefix = [
  "138",
  "139",
  "137",
  "136",
  "135",
  "159",
  "158",
  "188",
  "189",
  "186",
];

const insertMatter = db.prepare(`
  INSERT INTO matters 
  (matter_no, title, type, content, citizen_name, citizen_phone, citizen_address, lead_department_id, handler, status, deadline, completed_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertTask = db.prepare(`
  INSERT INTO callback_tasks
  (task_no, matter_id, interviewer_id, status, callback_deadline, callback_round, assigned_at, completed_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertRecord = db.prepare(`
  INSERT INTO callback_records
  (task_id, matter_id, interviewer_id, result_score, efficiency_score, attitude_score, total_score, is_satisfied, feedback, has_new_demand, new_demand_content, callback_time, callback_round)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertRectification = db.prepare(`
  INSERT INTO rectification_records
  (matter_id, callback_record_id, department_id, reason, measures, status, deadline, completed_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertGoodCase = db.prepare(`
  INSERT INTO good_cases
  (matter_id, callback_record_id, title, content, feedback, scores)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const now = dayjs();
let matterId = 1;
let taskId = 1;
let recordId = 1;

for (let i = 0; i < 20; i++) {
  const template = matterTemplates[i % matterTemplates.length];
  const citizen = citizenNames[i];
  const phone =
    phonePrefix[i % phonePrefix.length] +
    Math.floor(Math.random() * 100000000)
      .toString()
      .padStart(8, "0");
  const deptId = (i % 8) + 1;
  const completedDaysAgo = Math.floor(Math.random() * 15) + 1;
  const completedAt = now
    .subtract(completedDaysAgo, "day")
    .format("YYYY-MM-DD HH:mm:ss");
  const deadline = now
    .subtract(completedDaysAgo - 3, "day")
    .format("YYYY-MM-DD HH:mm:ss");
  const matterNo = `SQ${now.format("YYYYMM")}${String(i + 1).padStart(4, "0")}`;

  insertMatter.run(
    matterNo,
    template.title,
    template.type,
    template.content,
    citizen,
    phone,
    `XX街道XX社区${Math.floor(Math.random() * 20) + 1}号楼`,
    deptId,
    `经办人${(i % 5) + 1}`,
    "completed",
    deadline,
    completedAt,
  );

  const taskNo = `HF${now.format("YYYYMM")}${String(i + 1).padStart(4, "0")}`;
  const callbackDeadline = dayjs(completedAt)
    .add(3, "day")
    .format("YYYY-MM-DD HH:mm:ss");

  let taskStatus, interviewerId, assignedAt, completedAtTask;

  if (i < 12) {
    taskStatus = "completed";
    interviewerId = (i % 3) + 2;
    assignedAt = dayjs(completedAt)
      .add(1, "hour")
      .format("YYYY-MM-DD HH:mm:ss");
    completedAtTask = dayjs(completedAt)
      .add(2, "day")
      .format("YYYY-MM-DD HH:mm:ss");

    insertTask.run(
      taskNo,
      matterId,
      interviewerId,
      taskStatus,
      callbackDeadline,
      1,
      assignedAt,
      completedAtTask,
    );

    const isSatisfied = i < 10 ? 1 : 0;
    const resultScore = isSatisfied
      ? Math.floor(Math.random() * 2) + 4
      : Math.floor(Math.random() * 2) + 1;
    const efficiencyScore = isSatisfied
      ? Math.floor(Math.random() * 2) + 4
      : Math.floor(Math.random() * 2) + 1;
    const attitudeScore = isSatisfied
      ? Math.floor(Math.random() * 2) + 4
      : Math.floor(Math.random() * 2) + 1;
    const totalScore = resultScore + efficiencyScore + attitudeScore;

    const satisfiedFeedbacks = [
      "工作人员很热心，办事效率高，问题解决得很满意！",
      "态度很好，解释得很清楚，一次就办好了，谢谢！",
      "没想到这么快就解决了，为政府部门点赞！",
      "跑了好多次没解决的问题，这次终于搞定了，非常感谢！",
      "服务态度很好，办理流程也很规范，满意！",
    ];

    const unsatisfiedFeedbacks = [
      "等了太久才办好，效率太低了！",
      "工作人员态度不好，问个问题都不耐烦。",
      "虽然办好了，但过程太折腾，希望能改进。",
      "结果不太满意，还有些问题没说清楚。",
      "办事流程太繁琐，能不能简化一下？",
    ];

    const feedback = isSatisfied
      ? satisfiedFeedbacks[i % satisfiedFeedbacks.length]
      : unsatisfiedFeedbacks[i % unsatisfiedFeedbacks.length];

    const callbackTime = dayjs(completedAt)
      .add(2, "day")
      .subtract(Math.floor(Math.random() * 10), "hour")
      .format("YYYY-MM-DD HH:mm:ss");

    insertRecord.run(
      taskId,
      matterId,
      interviewerId,
      resultScore,
      efficiencyScore,
      attitudeScore,
      totalScore,
      isSatisfied,
      feedback,
      0,
      null,
      callbackTime,
      1,
    );

    if (isSatisfied) {
      insertGoodCase.run(
        matterId,
        recordId,
        template.title,
        template.content,
        feedback,
        JSON.stringify({ resultScore, efficiencyScore, attitudeScore }),
      );
    } else {
      insertRectification.run(
        matterId,
        recordId,
        deptId,
        feedback,
        "已要求相关科室限期整改，优化办事流程，加强人员培训",
        i === 10 ? "completed" : "processing",
        dayjs(completedAt).add(7, "day").format("YYYY-MM-DD HH:mm:ss"),
        i === 10
          ? dayjs(completedAt).add(5, "day").format("YYYY-MM-DD HH:mm:ss")
          : null,
      );

      if (i === 10) {
        const taskNo2 = `HF${now.format("YYYYMM")}${String(i + 1).padStart(4, "0")}-2`;
        const callbackDeadline2 = dayjs(completedAt)
          .add(10, "day")
          .format("YYYY-MM-DD HH:mm:ss");
        taskId++;

        insertTask.run(
          taskNo2,
          matterId,
          interviewerId,
          "completed",
          callbackDeadline2,
          2,
          dayjs(completedAt).add(6, "day").format("YYYY-MM-DD HH:mm:ss"),
          dayjs(completedAt).add(8, "day").format("YYYY-MM-DD HH:mm:ss"),
        );

        insertRecord.run(
          taskId,
          matterId,
          interviewerId,
          5,
          5,
          5,
          15,
          1,
          "整改后态度好了很多，效率也提高了，这次很满意！",
          0,
          null,
          dayjs(completedAt).add(8, "day").format("YYYY-MM-DD HH:mm:ss"),
          2,
        );
        recordId++;
      }
    }
    recordId++;
  } else if (i < 15) {
    taskStatus = "assigned";
    interviewerId = (i % 3) + 2;
    assignedAt = dayjs(completedAt)
      .add(1, "hour")
      .format("YYYY-MM-DD HH:mm:ss");
    insertTask.run(
      taskNo,
      matterId,
      interviewerId,
      taskStatus,
      callbackDeadline,
      1,
      assignedAt,
      null,
    );
  } else if (i < 18) {
    taskStatus = "pending";
    insertTask.run(
      taskNo,
      matterId,
      null,
      taskStatus,
      callbackDeadline,
      1,
      null,
      null,
    );
  } else {
    taskStatus = "overdue";
    interviewerId = (i % 3) + 2;
    assignedAt = dayjs(completedAt)
      .add(1, "hour")
      .format("YYYY-MM-DD HH:mm:ss");
    insertTask.run(
      taskNo,
      matterId,
      interviewerId,
      taskStatus,
      callbackDeadline,
      1,
      assignedAt,
      null,
    );
  }

  matterId++;
  taskId++;
}

const insertSpecialRect = db.prepare(`
  INSERT INTO special_rectifications
  (project_no, title, rectification_type, target_value, target_description, department_id, requirement, deadline, pass_threshold, status, created_by, created_at, started_at, closed_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertProgress = db.prepare(`
  INSERT INTO rectification_progress
  (special_rectification_id, content, progress_percent, created_by, created_at)
  VALUES (?, ?, ?, ?, ?)
`);

const specialRects = [
  {
    project_no: "ZXZF" + now.format("YYYYMM") + "0001",
    title: "医疗保险报销效率专项整改",
    rectification_type: "matter_type",
    target_value: "社会保障",
    target_description: "针对医疗保险报销类事项普遍反映办理慢、到账慢的问题",
    department_id: 1,
    requirement:
      "优化报销流程，实现材料一次性告知，承诺10个工作日内到账。加强窗口人员培训，提升服务态度。",
    deadline: now.add(15, "day").format("YYYY-MM-DD HH:mm:ss"),
    pass_threshold: 85,
    status: "processing",
    created_by: 1,
    created_at: now.subtract(3, "day").format("YYYY-MM-DD HH:mm:ss"),
    started_at: now.subtract(2, "day").format("YYYY-MM-DD HH:mm:ss"),
    closed_at: null,
  },
  {
    project_no: "ZXZF" + now.format("YYYYMM") + "0002",
    title: "医院服务态度专项整治",
    rectification_type: "department",
    target_value: "7",
    target_description: "针对卫生健康委员会下属单位服务态度投诉较多的问题",
    department_id: 7,
    requirement:
      "开展医德医风专项教育，在各服务窗口安装满意度评价器，对评价较差的工作人员进行约谈。",
    deadline: now.add(20, "day").format("YYYY-MM-DD HH:mm:ss"),
    pass_threshold: 80,
    status: "pending",
    created_by: 1,
    created_at: now.subtract(1, "day").format("YYYY-MM-DD HH:mm:ss"),
    started_at: null,
    closed_at: null,
  },
  {
    project_no: "ZXZF" + now.format("YYYYMM") + "0003",
    title: "户口迁移办理效率提升",
    rectification_type: "matter_type",
    target_value: "户籍办理",
    target_description: "针对户籍办理类事项反映流程繁琐、多次跑腿的问题",
    department_id: 2,
    requirement:
      "梳理户口迁移办理流程，实现一网通办，材料清单一次性告知。推行预约办理，减少群众等待时间。",
    deadline: now.subtract(1, "day").format("YYYY-MM-DD HH:mm:ss"),
    pass_threshold: 80,
    status: "reviewing",
    created_by: 1,
    created_at: now.subtract(20, "day").format("YYYY-MM-DD HH:mm:ss"),
    started_at: now.subtract(18, "day").format("YYYY-MM-DD HH:mm:ss"),
    closed_at: null,
  },
];

specialRects.forEach((rect, index) => {
  insertSpecialRect.run(
    rect.project_no,
    rect.title,
    rect.rectification_type,
    rect.target_value,
    rect.target_description,
    rect.department_id,
    rect.requirement,
    rect.deadline,
    rect.pass_threshold,
    rect.status,
    rect.created_by,
    rect.created_at,
    rect.started_at,
    rect.closed_at,
  );

  if (rect.status === "processing" || rect.status === "reviewing") {
    insertProgress.run(
      index + 1,
      "已成立专项整改工作小组，召开动员部署会议，明确各岗位职责分工。",
      20,
      rect.department_id || 1,
      dayjs(rect.started_at || rect.created_at)
        .add(1, "day")
        .format("YYYY-MM-DD HH:mm:ss"),
    );
    insertProgress.run(
      index + 1,
      "已完成问题梳理，共排查出3个主要问题：流程不透明、材料要求不清晰、人员培训不足。",
      40,
      rect.department_id || 1,
      dayjs(rect.started_at || rect.created_at)
        .add(3, "day")
        .format("YYYY-MM-DD HH:mm:ss"),
    );
    insertProgress.run(
      index + 1,
      "已制定整改措施：1. 重新设计办事流程并公示；2. 印制办事指南一次性告知单；3. 开展全员业务培训。",
      60,
      rect.department_id || 1,
      dayjs(rect.started_at || rect.created_at)
        .add(5, "day")
        .format("YYYY-MM-DD HH:mm:ss"),
    );
    if (rect.status === "reviewing") {
      insertProgress.run(
        index + 1,
        "整改措施已全部落实，组织内部验收，各项指标均达到整改要求，申请结案审核。",
        100,
        rect.department_id || 1,
        dayjs(rect.started_at || rect.created_at)
          .add(10, "day")
          .format("YYYY-MM-DD HH:mm:ss"),
      );
    }
  }
});

console.log("模拟数据插入完成！");
console.log("");
console.log("测试账号：");
console.log("管理者：admin / 123456");
console.log("回访员：fangwen1 / 123456");
console.log("回访员：fangwen2 / 123456");
console.log("回访员：fangwen3 / 123456");
console.log("管理者：guanli1 / 123456");

db.close();
console.log("");
console.log("数据库初始化完成！");
