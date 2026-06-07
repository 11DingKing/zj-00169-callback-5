<template>
  <div class="page-container">
    <div class="header-stats mb-24">
      <div class="stat-item">
        <div class="flex align-center gap-6">
          <el-icon :size="16" color="#e6a23c"><Clock /></el-icon>
          <span>待回访</span>
          <el-badge :value="pendingCount" class="item" type="warning" />
        </div>
      </div>
      <div class="stat-item">
        <div class="flex align-center gap-6">
          <el-icon :size="16" color="#f56c6c"><Warning /></el-icon>
          <span>紧急(24h内)</span>
          <el-badge :value="urgentCount" class="item" type="danger" />
        </div>
      </div>
      <div class="stat-item">
        <div class="flex align-center gap-6">
          <el-icon :size="16" color="#f56c6c"><Bell /></el-icon>
          <span>已超期</span>
          <el-badge :value="overdueCount" class="item" type="danger" />
        </div>
      </div>
      <div class="stat-item">
        <div class="flex align-center gap-6">
          <el-icon :size="16" color="#67c23a"><CircleCheck /></el-icon>
          <span>今日完成</span>
          <span class="text-success font-bold">{{ todayCompleted }}</span>
        </div>
      </div>
      <div class="stat-item">
        <div class="flex align-center gap-6">
          <el-icon :size="16" color="#409eff"><Trophy /></el-icon>
          <span>按时完成率</span>
          <span class="text-primary font-bold">{{ onTimeRate }}%</span>
        </div>
      </div>
    </div>

    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">我的工作负荷</h3>
      </div>
      <el-row :gutter="16">
        <el-col :span="6">
          <div class="load-card load-low">
            <div class="load-label">待回访</div>
            <div class="load-value">{{ workload.pending || 0 }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="load-card load-danger">
            <div class="load-label">已超期</div>
            <div class="load-value">{{ workload.overdue || 0 }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="load-card load-warning">
            <div class="load-label">整改中跟进</div>
            <div class="load-value">{{ workload.rectifying || 0 }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="load-card load-success">
            <div class="load-label">累计完成</div>
            <div class="load-value">{{ workload.completed || 0 }}</div>
          </div>
        </el-col>
      </el-row>
    </div>

    <div class="card">
      <div class="flex-between mb-16">
        <h3 class="card-title">{{ pageTitle }}</h3>
        <div class="flex gap-16">
          <el-radio-group
            v-model="activeTab"
            size="small"
            @change="handleTabChange"
          >
            <el-radio-button label="pending">待回访</el-radio-button>
            <el-radio-button label="completed">已完成</el-radio-button>
            <el-radio-button label="overdue">已超期</el-radio-button>
          </el-radio-group>
          <el-input
            v-model="searchKeyword"
            placeholder="搜索任务编号、诉求标题、群众姓名"
            style="width: 320px"
            clearable
            @input="handleSearch"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
          <el-button type="primary" @click="refresh">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </div>

      <el-table
        :data="tableData"
        v-loading="loading"
        stripe
        style="width: 100%"
        :row-class-name="getRowClassName"
      >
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
        <el-table-column prop="callback_round" label="轮次" width="80">
          <template #default="{ row }">第 {{ row.callback_round }} 轮</template>
        </el-table-column>
        <el-table-column label="回访截止" width="220">
          <template #default="{ row }">
            <div class="deadline-cell">
              <span
                :class="{
                  'text-danger': row.urgency === 'critical' || row.urgency === 'high',
                  'text-warning': row.urgency === 'medium'
                }"
              >
                {{ formatDate(row.callback_deadline) }}
              </span>
              <div
                v-if="
                  row.urgency &&
                  row.urgency !== 'critical' &&
                  activeTab === 'pending'
                "
                class="countdown"
              >
                <el-icon :size="12" color="#e6a23c"><Timer /></el-icon>
                <span>{{ getCountdown(row.callback_deadline) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="dispatch_rule" label="派单规则" width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status !== 'completed' && row.status !== 'closed'"
              type="primary"
              size="small"
              @click="openCallbackDialog(row)"
            >
              回访
            </el-button>
            <el-button v-else size="small" @click="viewDetail(row)">
              查看
            </el-button>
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

  <el-dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="650px"
    :close-on-click-modal="false"
  >
    <el-form
      v-if="currentTask"
      :model="callbackForm"
      :rules="callbackRules"
      ref="callbackFormRef"
      label-width="100px"
    >
      <el-alert
        v-if="
          currentTask.related_rectifications &&
          currentTask.related_rectifications.length > 0
        "
        :title="
          '该事项涉及 ' +
          currentTask.related_rectifications.length +
          ' 项正在进行的专项整改'
        "
        type="warning"
        show-icon
        class="mb-16"
      >
        <template #default>
          <div class="related-rect-list">
            <div
              v-for="rect in currentTask.related_rectifications"
              :key="rect.id"
              class="related-rect-item"
            >
              <el-tag size="small" type="warning" class="mr-8">{{
                rect.project_no
              }}</el-tag>
              <span>{{ rect.title }}</span>
              <span class="text-sm text-gray ml-8"
                >责任部门: {{ rect.department_name }}</span
              >
            </div>
          </div>
          <div class="tip-text mt-8">
            <el-icon color="#e6a23c"><InfoFilled /></el-icon>
            请在回访时重点了解群众对相关整改措施的感受和意见
          </div>
        </template>
      </el-alert>

      <el-divider content-position="left">诉求信息</el-divider>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="诉求编号">{{
          currentTask.matter_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{
          currentTask.matter_type
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求标题" :span="2">{{
          currentTask.title
        }}</el-descriptions-item>
        <el-descriptions-item label="群众姓名">{{
          currentTask.citizen_name
        }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{
          currentTask.citizen_phone
        }}</el-descriptions-item>
        <el-descriptions-item label="承办部门">{{
          currentTask.department_name
        }}</el-descriptions-item>
        <el-descriptions-item label="办结时间">{{
          formatDate(currentTask.completed_at)
        }}</el-descriptions-item>
        <el-descriptions-item label="回访轮次"
          >第 {{ currentTask.callback_round }} 轮</el-descriptions-item
        >
      </el-descriptions>

      <el-divider content-position="left">满意度评分</el-divider>

      <el-form-item label="办理结果" prop="resultScore">
        <el-rate
          v-model="callbackForm.resultScore"
          :max="5"
          show-score
          text-color="#ff9900"
          score-template="{value} 分"
        />
      </el-form-item>

      <el-form-item label="办事效率" prop="efficiencyScore">
        <el-rate
          v-model="callbackForm.efficiencyScore"
          :max="5"
          show-score
          text-color="#ff9900"
          score-template="{value} 分"
        />
      </el-form-item>

      <el-form-item label="服务态度" prop="attitudeScore">
        <el-rate
          v-model="callbackForm.attitudeScore"
          :max="5"
          show-score
          text-color="#ff9900"
          score-template="{value} 分"
        />
      </el-form-item>

      <el-alert
        :title="satisfactionText"
        :type="totalScore >= 12 ? 'success' : 'warning'"
        show-icon
        class="mb-16"
      >
        <template #default>
          总分：<strong>{{ totalScore }}</strong> 分 / 15 分
        </template>
      </el-alert>

      <el-form-item label="群众反馈" prop="feedback">
        <el-input
          v-model="callbackForm.feedback"
          type="textarea"
          :rows="4"
          placeholder="请记录群众原话反馈..."
        />
      </el-form-item>

      <el-form-item label="新诉求">
        <el-switch v-model="callbackForm.hasNewDemand" />
        <span style="margin-left: 8px; color: #909399">群众是否有新的诉求</span>
      </el-form-item>

      <el-form-item
        v-if="callbackForm.hasNewDemand"
        label="新诉求内容"
        prop="newDemandContent"
      >
        <el-input
          v-model="callbackForm.newDemandContent"
          type="textarea"
          :rows="3"
          placeholder="请记录新的诉求内容..."
        />
      </el-form-item>
    </el-form>

    <el-form v-else-if="viewRecord" label-width="100px">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="诉求编号">{{
          viewRecord.matter_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{
          viewRecord.matter_type
        }}</el-descriptions-item>
        <el-descriptions-item label="办理结果"
          >{{ viewRecord.result_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="办事效率"
          >{{ viewRecord.efficiency_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="服务态度"
          >{{ viewRecord.attitude_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="总分"
          >{{ viewRecord.total_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="满意度">
          <el-tag :type="viewRecord.is_satisfied ? 'success' : 'danger'">
            {{ viewRecord.is_satisfied ? "满意" : "不满意" }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="回访时间">{{
          formatDate(viewRecord.callback_time)
        }}</el-descriptions-item>
        <el-descriptions-item label="群众反馈" :span="2">{{
          viewRecord.feedback
        }}</el-descriptions-item>
      </el-descriptions>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button
        v-if="!isViewMode"
        type="primary"
        :loading="submitting"
        @click="submitCallback"
      >
        提交回访
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import dayjs from "dayjs";
import request from "@/utils/request";
import {
  Clock,
  CircleCheck,
  Warning,
  Search,
  Refresh,
  InfoFilled,
  Bell,
  Trophy,
  Timer,
} from "@element-plus/icons-vue";

const activeTab = ref("pending");
const searchKeyword = ref("");
const loading = ref(false);
const tableData = ref([]);
const dialogVisible = ref(false);
const isViewMode = ref(false);
const submitting = ref(false);
const currentTask = ref(null);
const viewRecord = ref(null);
const callbackFormRef = ref(null);

const pendingCount = ref(0);
const urgentCount = ref(0);
const overdueCount = ref(0);
const todayCompleted = ref(0);
const onTimeRate = ref(0);

const workload = ref({
  pending: 0,
  overdue: 0,
  rectifying: 0,
  completed: 0,
});

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

const callbackForm = reactive({
  resultScore: 3,
  efficiencyScore: 3,
  attitudeScore: 3,
  feedback: "",
  hasNewDemand: false,
  newDemandContent: "",
});

const callbackRules = {
  resultScore: [{ required: true, message: "请评分", trigger: "change" }],
  efficiencyScore: [{ required: true, message: "请评分", trigger: "change" }],
  attitudeScore: [{ required: true, message: "请评分", trigger: "change" }],
  feedback: [{ required: true, message: "请填写反馈", trigger: "blur" }],
};

const totalScore = computed(
  () =>
    callbackForm.resultScore +
    callbackForm.efficiencyScore +
    callbackForm.attitudeScore,
);

const satisfactionText = computed(() => {
  if (totalScore.value >= 14) return "非常满意";
  if (totalScore.value >= 12) return "满意";
  if (totalScore.value >= 9) return "一般";
  if (totalScore.value >= 6) return "不满意";
  return "很不满意";
});

const pageTitle = computed(() => {
  const titles = {
    pending: "待回访任务",
    completed: "已完成回访",
    overdue: "已超期任务",
  };
  return titles[activeTab.value];
});

const dialogTitle = computed(() => {
  if (isViewMode.value) return "查看回访记录";
  return `第${currentTask.value?.callback_round || 1}轮回访`;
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

function handleTabChange(tab) {
  activeTab.value = tab;
  pagination.page = 1;
  fetchData();
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function refresh() {
  pagination.page = 1;
  fetchData();
  fetchStats();
  fetchWorkload();
}

async function fetchWorkload() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user.id) {
      const res = await request.get(`/callback-tasks/interviewers/${user.id}/workload`);
      workload.value = res.data;
      todayCompleted.value = res.data.today_completed || 0;
      onTimeRate.value = res.data.on_time_rate || 0;
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchStats() {
  try {
    const [pending, completed, overdue] = await Promise.all([
      request.get("/callback-tasks", {
        params: { status: "assigned", pageSize: 1 },
      }),
      request.get("/callback-tasks", {
        params: { status: "completed", pageSize: 1 },
      }),
      request.get("/callback-tasks", {
        params: { status: "overdue", pageSize: 1 },
      }),
    ]);
    pendingCount.value = pending.data.total;
    overdueCount.value = overdue.data.total;

    urgentCount.value =
      pending.data.list?.filter((t) => t.urgency === "high").length || 0;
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

    if (activeTab.value === "pending") {
      params.status = "assigned";
    } else if (activeTab.value === "completed") {
      params.status = "completed";
    } else if (activeTab.value === "overdue") {
      params.status = "overdue";
    }

    if (searchKeyword.value) {
      params.keyword = searchKeyword.value;
    }

    const res = await request.get("/callback-tasks", { params });
    tableData.value = res.data.list;
    pagination.total = res.data.total;

    if (activeTab.value === "pending") {
      urgentCount.value =
        res.data.list?.filter((t) => t.urgency === "high").length || 0;
    }
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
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
    (row.status === "assigned" && dayjs().isAfter(row.callback_deadline))
  );
}

async function openCallbackDialog(row) {
  isViewMode.value = false;
  viewRecord.value = null;
  callbackForm.resultScore = 3;
  callbackForm.efficiencyScore = 3;
  callbackForm.attitudeScore = 3;
  callbackForm.feedback = "";
  callbackForm.hasNewDemand = false;
  callbackForm.newDemandContent = "";

  try {
    const res = await request.get(`/callback-tasks/${row.id}`);
    currentTask.value = res.data;
  } catch (err) {
    console.error(err);
    currentTask.value = row;
  }

  dialogVisible.value = true;
}

async function viewDetail(row) {
  try {
    const records = await request.get(
      `/matters/${row.matter_id}/callback-records`,
    );
    if (records.data && records.data.length > 0) {
      const latestRecord = records.data[records.data.length - 1];
      viewRecord.value = { ...latestRecord, ...row };
      isViewMode.value = true;
      currentTask.value = null;
      dialogVisible.value = true;
    } else {
      ElMessage.info("暂无回访记录");
    }
  } catch (err) {
    console.error(err);
  }
}

async function submitCallback() {
  if (!callbackFormRef.value) return;

  await callbackFormRef.value.validate(async (valid) => {
    if (valid) {
      submitting.value = true;
      try {
        await request.post(`/callback-tasks/${currentTask.value.id}/submit`, {
          resultScore: callbackForm.resultScore,
          efficiencyScore: callbackForm.efficiencyScore,
          attitudeScore: callbackForm.attitudeScore,
          feedback: callbackForm.feedback,
          hasNewDemand: callbackForm.hasNewDemand,
          newDemandContent: callbackForm.newDemandContent,
        });

        ElMessage.success(
          totalScore.value >= 12
            ? "回访完成，已归档为好评案例"
            : "回访完成，已转原部门整改",
        );
        dialogVisible.value = false;
        fetchData();
        fetchStats();
        fetchWorkload();
      } catch (err) {
        console.error(err);
      } finally {
        submitting.value = false;
      }
    }
  });
}

onMounted(() => {
  fetchData();
  fetchStats();
  fetchWorkload();
  startCountdownTimer();
});

onUnmounted(() => {
  stopCountdownTimer();
});
</script>

<style scoped>
.page-container {
  padding: 24px;
}

.header-stats {
  display: flex;
  gap: 32px;
  background: #fff;
  padding: 16px 24px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #606266;
}

.stat-item .text-success {
  color: #67c23a;
}

.stat-item .text-primary {
  color: #409eff;
}

.stat-item .font-bold {
  font-weight: 600;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.pagination {
  display: flex;
  justify-content: flex-end;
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

.related-rect-list {
  margin-top: 8px;
}

.related-rect-item {
  display: flex;
  align-items: center;
  padding: 4px 0;
  font-size: 13px;
}

.tip-text {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #e6a23c;
}

.text-sm {
  font-size: 12px;
}

.text-gray {
  color: #909399;
}

.ml-8 {
  margin-left: 8px;
}

.mr-8 {
  margin-right: 8px;
}

.mt-8 {
  margin-top: 8px;
}

.mb-16 {
  margin-bottom: 16px;
}

.deadline-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.deadline-cell .text-danger {
  color: #f56c6c;
  font-weight: 500;
}

.deadline-cell .text-warning {
  color: #e6a23c;
}

.countdown {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #e6a23c;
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

.load-card {
  padding: 16px;
  border-radius: 4px;
  text-align: center;
}

.load-card .load-label {
  font-size: 13px;
  color: #606266;
  margin-bottom: 8px;
}

.load-card .load-value {
  font-size: 28px;
  font-weight: 600;
}

.load-low {
  background: linear-gradient(135deg, #ecf5ff 0%, #d9ecff 100%);
}

.load-low .load-value {
  color: #409eff;
}

.load-danger {
  background: linear-gradient(135deg, #fef0f0 0%, #fde2e2 100%);
}

.load-danger .load-value {
  color: #f56c6c;
}

.load-warning {
  background: linear-gradient(135deg, #fdf6ec 0%, #faecd8 100%);
}

.load-warning .load-value {
  color: #e6a23c;
}

.load-success {
  background: linear-gradient(135deg, #f0f9eb 0%, #e1f3d8 100%);
}

.load-success .load-value {
  color: #67c23a;
}

.flex {
  display: flex;
}

.align-center {
  align-items: center;
}

.gap-6 {
  gap: 6px;
}
</style>
