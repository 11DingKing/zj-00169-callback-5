<template>
  <div class="page-container">
    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">回访员工作负荷</h3>
        <div class="flex gap-8">
          <el-tag
            v-for="(level, idx) in loadLevels"
            :key="idx"
            :type="level.type"
            size="small"
          >
            {{ level.label }}
          </el-tag>
        </div>
      </div>
      <el-row :gutter="16">
        <el-col
          v-for="item in workloadData"
          :key="item.id"
          :span="8"
          class="mb-16"
        >
          <div
            :class="['interviewer-card', `load-${item.load_level}`]"
            @click="selectInterviewer(item)"
          >
            <div class="flex-between mb-12">
              <div class="flex align-center gap-8">
                <el-avatar :size="40" :style="{ backgroundColor: getAvatarColor(item.id) }">
                  {{ item.name.charAt(0) }}
                </el-avatar>
                <div>
                  <div class="font-bold">{{ item.name }}</div>
                  <div class="text-sm text-gray">
                    <el-tag size="small" type="info" v-if="item.area_list && item.area_list.length > 0">
                      {{ item.area_list.join("、") }}
                    </el-tag>
                  </div>
                </div>
              </div>
              <div class="text-right">
                <div class="load-number">{{ item.total_pending }}</div>
                <div class="text-sm text-gray">待处理</div>
              </div>
            </div>
            <div class="mb-8">
              <el-progress
                :percentage="item.load_percentage"
                :stroke-width="8"
                :color="getLoadColor(item.load_level)"
              />
            </div>
            <div class="flex-between text-sm">
              <div class="flex gap-16">
                <span>
                  <el-icon :size="12" color="#e6a23c"><Clock /></el-icon>
                  待回访: {{ item.status_assigned }}
                </span>
                <span v-if="item.status_overdue > 0" class="text-danger">
                  <el-icon :size="12" color="#f56c6c"><Warning /></el-icon>
                  超期: {{ item.status_overdue }}
                </span>
              </div>
              <div>
                <span class="text-success">
                  今日完成: {{ item.today_completed }}
                </span>
              </div>
            </div>
            <div class="mt-8">
              <el-tag
                v-for="(t, i) in item.specialty_list?.slice(0, 3)"
                :key="i"
                size="small"
                class="mr-4"
              >
                {{ t }}
              </el-tag>
            </div>
          </div>
        </el-col>
      </el-row>
    </div>

    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">回访任务管理</h3>
        <div class="flex gap-16">
          <el-button type="primary" @click="handleAutoGenerate">
            <el-icon><Refresh /></el-icon>
            自动生成回访任务
          </el-button>
          <el-button
            type="success"
            :disabled="pendingTasks.length === 0"
            @click="handleSmartDispatch"
          >
            <el-icon><MagicStick /></el-icon>
            智能分派
          </el-button>
          <el-button
            type="warning"
            :disabled="selectedTasks.length === 0"
            @click="openAssignDialog"
          >
            <el-icon><User /></el-icon>
            手动分配
          </el-button>
          <el-button @click="fetchWorkloadData">
            <el-icon><Refresh /></el-icon>
            刷新负荷
          </el-button>
        </div>
      </div>

      <div class="flex gap-16 mb-16">
        <el-select
          v-model="filterStatus"
          placeholder="任务状态"
          clearable
          style="width: 150px"
        >
          <el-option label="待分配" value="pending" />
          <el-option label="待回访" value="assigned" />
          <el-option label="已完成" value="completed" />
          <el-option label="已超期" value="overdue" />
          <el-option label="整改中" value="rectifying" />
          <el-option label="已归档" value="closed" />
        </el-select>
        <el-select
          v-model="filterInterviewer"
          placeholder="回访员"
          clearable
          style="width: 150px"
        >
          <el-option
            v-for="interviewer in interviewers"
            :key="interviewer.id"
            :label="interviewer.name"
            :value="interviewer.id"
          />
        </el-select>
        <el-select
          v-model="filterUrgency"
          placeholder="紧急程度"
          clearable
          style="width: 150px"
        >
          <el-option label="超期" value="critical" />
          <el-option label="紧急(24h内)" value="high" />
          <el-option label="较急(3天内)" value="medium" />
          <el-option label="正常" value="low" />
        </el-select>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索任务编号、诉求标题、群众姓名"
          style="width: 320px"
          clearable
          @keyup.enter="fetchData"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-button type="primary" @click="fetchData">
          <el-icon><Search /></el-icon>
          搜索
        </el-button>
        <el-button @click="resetFilter">重置</el-button>
      </div>

      <el-table
        :data="tableData"
        v-loading="loading"
        stripe
        style="width: 100%"
        @selection-change="handleSelectionChange"
        :row-class-name="getRowClassName"
      >
        <el-table-column type="selection" width="55" />
        <el-table-column label="紧急程度" width="100" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.urgency === 'critical'"
              type="danger"
              effect="dark"
              size="small"
            >
              超期
            </el-tag>
            <el-tag
              v-else-if="row.urgency === 'high'"
              type="danger"
              size="small"
            >
              紧急
            </el-tag>
            <el-tag
              v-else-if="row.urgency === 'medium'"
              type="warning"
              size="small"
            >
              较急
            </el-tag>
            <el-tag v-else type="info" size="small">
              正常
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="task_no" label="任务编号" width="160" />
        <el-table-column prop="matter_no" label="诉求编号" width="160" />
        <el-table-column
          prop="title"
          label="诉求标题"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column prop="citizen_name" label="群众姓名" width="100" />
        <el-table-column prop="matter_type" label="诉求类型" width="120" />
        <el-table-column prop="department_name" label="承办部门" width="140" />
        <el-table-column prop="interviewer_name" label="回访员" width="100" />
        <el-table-column prop="callback_round" label="轮次" width="80">
          <template #default="{ row }">第 {{ row.callback_round }} 轮</template>
        </el-table-column>
        <el-table-column label="回访截止" width="200">
          <template #default="{ row }">
            <div class="deadline-cell">
              <span :class="{ 'text-danger': isOverdue(row) }">
                {{ formatDate(row.callback_deadline) }}
              </span>
              <div
                v-if="
                  row.urgency &&
                  row.urgency !== 'critical' &&
                  row.status !== 'completed' &&
                  row.status !== 'closed'
                "
                class="countdown"
              >
                <el-icon :size="12" color="#e6a23c"><Timer /></el-icon>
                <span>{{ getCountdown(row.callback_deadline) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="dispatch_rule" label="派单规则" width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag v-if="row.dispatch_rule" size="small" type="info">
              {{ row.dispatch_rule }}
            </el-tag>
            <span v-else class="text-gray">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <span :class="['status-tag', `status-${row.status}`]">
              {{ getStatusText(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'pending' || row.status === 'overdue'"
              size="small"
              type="primary"
              @click="openSingleAssign(row)"
            >
              分配
            </el-button>
            <el-button
              v-if="row.status === 'assigned' || row.status === 'overdue'"
              size="small"
              type="warning"
              @click="openReassignDialog(row)"
            >
              调配
            </el-button>
            <el-button
              v-if="row.status === 'assigned' || row.status === 'overdue'"
              size="small"
              type="danger"
              @click="handleRemind(row)"
            >
              催办
            </el-button>
            <el-button size="small" @click="viewDetail(row)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination mt-16">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchData"
          @current-change="fetchData"
        />
      </div>
    </div>
  </div>

  <el-dialog v-model="assignDialogVisible" title="分配回访任务" width="500px">
    <el-form :model="assignForm" label-width="80px">
      <el-form-item label="选择回访员" prop="interviewerId">
        <el-select
          v-model="assignForm.interviewerId"
          placeholder="请选择回访员"
          style="width: 100%"
        >
          <el-option
            v-for="interviewer in availableInterviewers"
            :key="interviewer.id"
            :label="`${interviewer.name} (待处理: ${interviewer.pending_count}, 超期: ${interviewer.overdue_count})`"
            :value="interviewer.id"
          >
            <div class="flex-between">
              <span>{{ interviewer.name }}</span>
              <span class="text-sm">
                <el-tag size="small" :type="interviewer.total_load >= 5 ? 'warning' : 'success'">
                  负荷: {{ interviewer.total_load }}
                </el-tag>
              </span>
            </div>
            <div class="text-sm text-gray mt-4">
              区域: {{ interviewer.area_list?.join('、') || '无' }}
            </div>
            <div class="text-sm text-gray">
              擅长: {{ interviewer.specialty_list?.join('、') || '无' }}
            </div>
          </el-option>
        </el-select>
      </el-form-item>
      <el-alert
        :title="`本次将分配 ${selectedTasks.length} 条任务`"
        type="info"
        show-icon
        :closable="false"
      />
    </el-form>
    <template #footer>
      <el-button @click="assignDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="assigning" @click="handleBatchAssign"
        >确认分配</el-button
      >
    </template>
  </el-dialog>

  <el-dialog v-model="reassignDialogVisible" title="调配回访任务" width="500px">
    <el-alert
      v-if="currentTask"
      :title="`正在调配任务: ${currentTask.task_no}`"
      type="warning"
      show-icon
      :closable="false"
      class="mb-16"
    >
      <template #default>
        <p>当前回访员: {{ currentTask.interviewer_name || '未分配' }}</p>
        <p>诉求标题: {{ currentTask.title }}</p>
      </template>
    </el-alert>
    <el-form :model="reassignForm" label-width="80px">
      <el-form-item label="新回访员" prop="interviewerId">
        <el-select
          v-model="reassignForm.interviewerId"
          placeholder="请选择新的回访员"
          style="width: 100%"
        >
          <el-option
            v-for="interviewer in availableInterviewers"
            :key="interviewer.id"
            :label="`${interviewer.name} (待处理: ${interviewer.pending_count})`"
            :value="interviewer.id"
          >
            <div class="flex-between">
              <span>{{ interviewer.name }}</span>
              <span class="text-sm">
                <el-tag size="small" :type="interviewer.total_load >= 5 ? 'warning' : 'success'">
                  负荷: {{ interviewer.total_load }}
                </el-tag>
              </span>
            </div>
          </el-option>
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="reassignDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="reassigning" @click="handleReassign"
        >确认调配</el-button
      >
    </template>
  </el-dialog>

  <el-dialog v-model="detailDialogVisible" title="任务详情" width="700px">
    <div v-if="currentTask">
      <el-descriptions :column="2" border class="mb-16">
        <el-descriptions-item label="任务编号">{{
          currentTask.task_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求编号">{{
          currentTask.matter_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求标题" :span="2">{{
          currentTask.title
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求内容" :span="2">{{
          currentTask.content
        }}</el-descriptions-item>
        <el-descriptions-item label="群众姓名">{{
          currentTask.citizen_name
        }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{
          currentTask.citizen_phone
        }}</el-descriptions-item>
        <el-descriptions-item label="群众地址" :span="2">{{
          currentTask.citizen_address || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="承办部门">{{
          currentTask.department_name
        }}</el-descriptions-item>
        <el-descriptions-item label="回访员">{{
          currentTask.interviewer_name || "未分配"
        }}</el-descriptions-item>
        <el-descriptions-item label="回访轮次"
          >第 {{ currentTask.callback_round }} 轮</el-descriptions-item
        >
        <el-descriptions-item label="派单规则">{{
          currentTask.dispatch_rule || "手动分配"
        }}</el-descriptions-item>
        <el-descriptions-item label="任务状态">
          <span :class="['status-tag', `status-${currentTask.status}`]">
            {{ getStatusText(currentTask.status) }}
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="回访截止">
          <span :class="{ 'text-danger': isOverdue(currentTask) }">
            {{ formatDate(currentTask.callback_deadline) }}
          </span>
        </el-descriptions-item>
      </el-descriptions>

      <el-divider content-position="left">回访记录</el-divider>
      <el-timeline v-if="callbackRecords.length > 0">
        <el-timeline-item
          v-for="(record, index) in callbackRecords"
          :key="record.id"
          :timestamp="formatDate(record.callback_time)"
          :type="record.is_satisfied ? 'success' : 'warning'"
        >
          <div class="flex-between">
            <strong>第 {{ record.callback_round }} 轮回访</strong>
            <el-tag :type="record.is_satisfied ? 'success' : 'danger'">
              {{ record.is_satisfied ? "满意" : "不满意" }}
            </el-tag>
          </div>
          <p class="mt-8">
            办理结果: {{ record.result_score }} 分 | 办事效率:
            {{ record.efficiency_score }} 分 | 服务态度:
            {{ record.attitude_score }} 分 | 总分: {{ record.total_score }} 分
          </p>
          <p class="mt-8">群众反馈: {{ record.feedback }}</p>
          <p v-if="record.has_new_demand" class="text-warning mt-8">
            新诉求: {{ record.new_demand_content }}
          </p>
          <p class="text-info mt-8">回访员: {{ record.interviewer_name }}</p>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无回访记录" />
    </div>
    <template #footer>
      <el-button @click="detailDialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Refresh, User, Search, MagicStick, Clock, Warning, Timer } from "@element-plus/icons-vue";

const loading = ref(false);
const assigning = ref(false);
const reassigning = ref(false);
const tableData = ref([]);
const interviewers = ref([]);
const availableInterviewers = ref([]);
const workloadData = ref([]);
const selectedTasks = ref([]);
const pendingTasks = ref([]);
const assignDialogVisible = ref(false);
const reassignDialogVisible = ref(false);
const detailDialogVisible = ref(false);
const currentTask = ref(null);
const callbackRecords = ref([]);

const filterStatus = ref("");
const filterInterviewer = ref("");
const filterUrgency = ref("");
const searchKeyword = ref("");

const loadLevels = [
  { label: "低负荷(<5)", type: "success" },
  { label: "中负荷(5-9)", type: "warning" },
  { label: "高负荷(≥10)", type: "danger" },
];

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

const assignForm = reactive({
  interviewerId: null,
});

const reassignForm = reactive({
  interviewerId: null,
});

let countdownTimer = null;

function startCountdownTimer() {
  countdownTimer = setInterval(() => {
    tableData.value = [...tableData.value];
  }, 60000);
}

function stopCountdownTimer() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function getCountdown(deadline) {
  if (!deadline) return "";

  const now = dayjs();
  const end = dayjs(deadline);
  const diff = end.diff(now);

  if (diff <= 0) return "已截止";

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return `剩 ${days}天${hours}小时`;
  } else if (hours > 0) {
    return `剩 ${hours}小时${minutes}分钟`;
  } else {
    return `剩 ${minutes}分钟`;
  }
}

function getRowClassName({ row }) {
  if (row.urgency === "critical") return "row-critical";
  if (row.urgency === "high") return "row-high";
  return "";
}

function getLoadColor(level) {
  const colors = {
    low: "#67c23a",
    medium: "#e6a23c",
    high: "#f56c6c",
  };
  return colors[level] || "#909399";
}

function getAvatarColor(id) {
  const colors = ["#409eff", "#67c23a", "#e6a23c", "#f56c6c", "#909399"];
  return colors[id % colors.length];
}

function selectInterviewer(interviewer) {
  filterInterviewer.value = interviewer.id;
  fetchData();
}

async function fetchWorkloadData() {
  try {
    const res = await request.get("/statistics/interviewer-workload");
    workloadData.value = res.data.list;
  } catch (err) {
    console.error(err);
  }
}

async function fetchInterviewers() {
  try {
    const res = await request.get("/users", {
      params: { role: "interviewer" },
    });
    interviewers.value = res.data;
  } catch (err) {
    console.error(err);
  }
}

async function fetchAvailableInterviewers() {
  try {
    const res = await request.get("/callback-tasks/interviewers/available");
    availableInterviewers.value = res.data;
  } catch (err) {
    console.error(err);
  }
}

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
    };
    if (filterStatus.value) params.status = filterStatus.value;
    if (filterInterviewer.value) params.interviewerId = filterInterviewer.value;
    if (searchKeyword.value) params.keyword = searchKeyword.value;

    const res = await request.get("/callback-tasks", { params });
    let list = res.data.list;

    if (filterUrgency.value) {
      list = list.filter((t) => t.urgency === filterUrgency.value);
    }

    tableData.value = list;
    pagination.total = res.data.total;

    pendingTasks.value = list.filter(
      (t) => t.status === "pending" || t.status === "overdue",
    );
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

function resetFilter() {
  filterStatus.value = "";
  filterInterviewer.value = "";
  filterUrgency.value = "";
  searchKeyword.value = "";
  pagination.page = 1;
  fetchData();
}

function handleSelectionChange(selection) {
  selectedTasks.value = selection.filter(
    (row) => row.status === "pending" || row.status === "overdue",
  );
}

function openAssignDialog() {
  if (selectedTasks.value.length === 0) {
    ElMessage.warning("请先选择要分配的任务");
    return;
  }
  assignForm.interviewerId = null;
  fetchAvailableInterviewers();
  assignDialogVisible.value = true;
}

function openSingleAssign(row) {
  selectedTasks.value = [row];
  assignForm.interviewerId = null;
  fetchAvailableInterviewers();
  assignDialogVisible.value = true;
}

function openReassignDialog(row) {
  currentTask.value = row;
  reassignForm.interviewerId = null;
  fetchAvailableInterviewers();
  reassignDialogVisible.value = true;
}

async function handleBatchAssign() {
  if (!assignForm.interviewerId) {
    ElMessage.warning("请选择回访员");
    return;
  }

  assigning.value = true;
  try {
    await request.post("/callback-tasks/batch-assign", {
      taskIds: selectedTasks.value.map((t) => t.id),
      interviewerId: assignForm.interviewerId,
    });
    ElMessage.success("分配成功");
    assignDialogVisible.value = false;
    fetchData();
    fetchWorkloadData();
  } catch (err) {
    console.error(err);
  } finally {
    assigning.value = false;
  }
}

async function handleReassign() {
  if (!reassignForm.interviewerId) {
    ElMessage.warning("请选择回访员");
    return;
  }

  reassigning.value = true;
  try {
    await request.post(`/callback-tasks/${currentTask.value.id}/reassign`, {
      interviewerId: reassignForm.interviewerId,
    });
    ElMessage.success("调配成功");
    reassignDialogVisible.value = false;
    fetchData();
    fetchWorkloadData();
  } catch (err) {
    console.error(err);
  } finally {
    reassigning.value = false;
  }
}

async function handleSmartDispatch() {
  const tasksToDispatch =
    pendingTasks.value.length > 0
      ? pendingTasks.value
      : tableData.value.filter(
          (t) => t.status === "pending" || t.status === "overdue",
        );

  if (tasksToDispatch.length === 0) {
    ElMessage.warning("没有待分派的任务");
    return;
  }

  try {
    await ElMessageBox.confirm(
      `系统将根据回访员负荷、负责区域和事项类型，智能分派 ${tasksToDispatch.length} 条任务。是否继续？`,
      "确认智能分派",
      { type: "warning" },
    );

    const res = await request.post("/callback-tasks/smart-dispatch", {
      taskIds: tasksToDispatch.map((t) => t.id),
    });

    if (res.data?.details) {
      const detailText = res.data.details
        .map(
          (d) =>
            `任务 ${d.task_no} → ${d.interviewer_name} (${d.rule})`,
        )
        .join("\n");
      ElMessageBox.alert(detailText, "分派结果明细", {
        type: "success",
      });
    } else {
      ElMessage.success(res.message || "智能分派成功");
    }

    fetchData();
    fetchWorkloadData();
  } catch (err) {
    if (err !== "cancel") {
      console.error(err);
    }
  }
}

async function handleAutoGenerate() {
  try {
    await ElMessageBox.confirm(
      "系统将自动为所有已办结但未生成回访任务的诉求生成回访任务，并按负荷、区域、事项类型智能分配给回访员。是否继续？",
      "确认生成",
      { type: "warning" },
    );

    const res = await request.post("/callback-tasks/auto-generate");
    ElMessage.success(res.message);
    fetchData();
    fetchWorkloadData();
  } catch (err) {
    if (err !== "cancel") {
      console.error(err);
    }
  }
}

async function handleRemind(row) {
  try {
    await request.post(`/callback-tasks/${row.id}/remind`);
    ElMessage.success("催办成功，已通知回访员");
  } catch (err) {
    console.error(err);
  }
}

async function viewDetail(row) {
  try {
    const [taskRes, recordsRes] = await Promise.all([
      request.get(`/callback-tasks/${row.id}`),
      request.get(`/matters/${row.matter_id}/callback-records`),
    ]);
    currentTask.value = taskRes.data;
    callbackRecords.value = recordsRes.data;
    detailDialogVisible.value = true;
  } catch (err) {
    console.error(err);
  }
}

function getStatusText(status) {
  const map = {
    pending: "待分配",
    assigned: "待回访",
    processing: "回访中",
    completed: "已完成",
    overdue: "已超期",
    rectifying: "整改中",
    closed: "已归档",
  };
  return map[status] || status;
}

function formatDate(date) {
  return date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-";
}

function isOverdue(row) {
  return (
    row.status === "overdue" ||
    ((row.status === "assigned" || row.status === "pending") &&
      dayjs().isAfter(row.callback_deadline))
  );
}

onMounted(() => {
  fetchData();
  fetchInterviewers();
  fetchWorkloadData();
  startCountdownTimer();
});

onUnmounted(() => {
  stopCountdownTimer();
});
</script>

<style scoped>
.card-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.pagination {
  display: flex;
  justify-content: flex-end;
}

.mt-8 {
  margin-top: 8px;
}

.mb-12 {
  margin-bottom: 12px;
}

.mb-16 {
  margin-bottom: 16px;
}

.mr-4 {
  margin-right: 4px;
}

.text-danger {
  color: #f56c6c;
}

.text-warning {
  color: #e6a23c;
}

.text-success {
  color: #67c23a;
}

.text-info {
  color: #909399;
}

.text-gray {
  color: #909399;
}

.text-sm {
  font-size: 12px;
}

.font-bold {
  font-weight: 600;
}

.flex {
  display: flex;
}

.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.align-center {
  align-items: center;
}

.gap-8 {
  gap: 8px;
}

.gap-16 {
  gap: 16px;
}

.text-right {
  text-align: right;
}

.deadline-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.countdown {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #e6a23c;
}

.status-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.status-pending {
  background: #fdf6ec;
  color: #e6a23c;
}

.status-assigned {
  background: #ecf5ff;
  color: #409eff;
}

.status-processing {
  background: #ecf5ff;
  color: #409eff;
}

.status-completed {
  background: #f0f9eb;
  color: #67c23a;
}

.status-overdue {
  background: #fef0f0;
  color: #f56c6c;
}

.status-rectifying {
  background: #fdf6ec;
  color: #e6a23c;
}

.status-closed {
  background: #f4f4f5;
  color: #909399;
}

:deep(.row-critical) {
  background-color: #fef0f0 !important;
}

:deep(.row-critical:hover > td) {
  background-color: #fde2e2 !important;
}

:deep(.row-high) {
  background-color: #fdf6ec !important;
}

:deep(.row-high:hover > td) {
  background-color: #faecd8 !important;
}

.interviewer-card {
  padding: 16px;
  border-radius: 8px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.3s;
}

.interviewer-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.interviewer-card.load-low {
  background: linear-gradient(135deg, #f0f9eb 0%, #e1f3d8 100%);
  border-color: #67c23a;
}

.interviewer-card.load-medium {
  background: linear-gradient(135deg, #fdf6ec 0%, #faecd8 100%);
  border-color: #e6a23c;
}

.interviewer-card.load-high {
  background: linear-gradient(135deg, #fef0f0 0%, #fde2e2 100%);
  border-color: #f56c6c;
}

.load-number {
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.mt-4 {
  margin-top: 4px;
}
</style>
