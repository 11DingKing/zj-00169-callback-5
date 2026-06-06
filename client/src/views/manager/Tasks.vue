<template>
  <div class="page-container">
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
            :disabled="selectedTasks.length === 0"
            @click="openAssignDialog"
          >
            <el-icon><User /></el-icon>
            批量分配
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
      >
        <el-table-column type="selection" width="55" />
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
        <el-table-column prop="callback_deadline" label="回访截止" width="160">
          <template #default="{ row }">
            <span :class="{ 'text-danger': isOverdue(row) }">
              {{ formatDate(row.callback_deadline) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <span :class="['status-tag', `status-${row.status}`]">
              {{ getStatusText(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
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
            :label="`${interviewer.name} (待处理: ${interviewer.pending_count})`"
            :value="interviewer.id"
          />
        </el-select>
      </el-form-item>
      <el-alert
        title="本次将分配 {{ selectedTasks.length }} 条任务"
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
        <el-descriptions-item label="承办部门">{{
          currentTask.department_name
        }}</el-descriptions-item>
        <el-descriptions-item label="回访员">{{
          currentTask.interviewer_name || "未分配"
        }}</el-descriptions-item>
        <el-descriptions-item label="回访轮次"
          >第 {{ currentTask.callback_round }} 轮</el-descriptions-item
        >
        <el-descriptions-item label="任务状态">
          <span :class="['status-tag', `status-${currentTask.status}`]">
            {{ getStatusText(currentTask.status) }}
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
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Refresh, User, Search } from "@element-plus/icons-vue";

const loading = ref(false);
const assigning = ref(false);
const tableData = ref([]);
const interviewers = ref([]);
const availableInterviewers = ref([]);
const selectedTasks = ref([]);
const assignDialogVisible = ref(false);
const detailDialogVisible = ref(false);
const currentTask = ref(null);
const callbackRecords = ref([]);

const filterStatus = ref("");
const filterInterviewer = ref("");
const searchKeyword = ref("");

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

const assignForm = reactive({
  interviewerId: null,
});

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
    tableData.value = res.data.list;
    pagination.total = res.data.total;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

function resetFilter() {
  filterStatus.value = "";
  filterInterviewer.value = "";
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
  } catch (err) {
    console.error(err);
  } finally {
    assigning.value = false;
  }
}

async function handleAutoGenerate() {
  try {
    await ElMessageBox.confirm(
      "系统将自动为所有已办结但未生成回访任务的诉求生成回访任务，并自动分配给回访员。是否继续？",
      "确认生成",
      { type: "warning" },
    );

    const res = await request.post("/callback-tasks/auto-generate");
    ElMessage.success(res.message);
    fetchData();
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
</style>
