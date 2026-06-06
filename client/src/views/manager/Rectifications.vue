<template>
  <div class="page-container">
    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">整改跟踪</h3>
      </div>

      <div class="flex gap-16 mb-16">
        <el-select
          v-model="filterStatus"
          placeholder="整改状态"
          clearable
          style="width: 150px"
        >
          <el-option label="待处理" value="pending" />
          <el-option label="处理中" value="processing" />
          <el-option label="已完成" value="completed" />
        </el-select>
        <el-select
          v-model="filterDepartment"
          placeholder="责任部门"
          clearable
          style="width: 180px"
        >
          <el-option
            v-for="dept in departments"
            :key="dept.id"
            :label="dept.name"
            :value="dept.id"
          />
        </el-select>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索诉求编号、标题"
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
      >
        <el-table-column prop="matter_no" label="诉求编号" width="160" />
        <el-table-column
          prop="title"
          label="诉求标题"
          min-width="240"
          show-overflow-tooltip
        />
        <el-table-column prop="department_name" label="责任部门" width="160" />
        <el-table-column
          prop="reason"
          label="整改原因"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column
          prop="original_feedback"
          label="群众反馈"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column label="满意度" width="120">
          <template #default="{ row }">
            <div class="flex gap-4">
              <el-tag size="small" :type="getScoreType(row.result_score)"
                >{{ row.result_score }}分</el-tag
              >
              <el-tag size="small" :type="getScoreType(row.efficiency_score)"
                >{{ row.efficiency_score }}分</el-tag
              >
              <el-tag size="small" :type="getScoreType(row.attitude_score)"
                >{{ row.attitude_score }}分</el-tag
              >
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="deadline" label="整改时限" width="160">
          <template #default="{ row }">
            <span :class="{ 'text-danger': isOverdue(row) }">
              {{ formatDate(row.deadline) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag
              :type="
                row.status === 'completed'
                  ? 'success'
                  : row.status === 'processing'
                    ? 'primary'
                    : 'warning'
              "
            >
              {{
                row.status === "completed"
                  ? "已完成"
                  : row.status === "processing"
                    ? "处理中"
                    : "待处理"
              }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status !== 'completed'"
              size="small"
              type="primary"
              @click="openCompleteDialog(row)"
            >
              完成整改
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

  <el-dialog v-model="completeDialogVisible" title="完成整改" width="500px">
    <el-form
      :model="completeForm"
      :rules="completeRules"
      ref="completeFormRef"
      label-width="80px"
    >
      <el-form-item label="整改措施" prop="measures">
        <el-input
          v-model="completeForm.measures"
          type="textarea"
          :rows="4"
          placeholder="请填写具体整改措施..."
        />
      </el-form-item>
      <el-alert
        title="整改完成后将自动生成二次回访任务"
        type="warning"
        show-icon
        :closable="false"
      />
    </el-form>
    <template #footer>
      <el-button @click="completeDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="completing" @click="handleComplete"
        >确认完成</el-button
      >
    </template>
  </el-dialog>

  <el-dialog v-model="detailDialogVisible" title="整改详情" width="700px">
    <div v-if="currentRect">
      <el-descriptions :column="2" border class="mb-16">
        <el-descriptions-item label="诉求编号">{{
          currentRect.matter_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{
          currentRect.matter_type
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求标题" :span="2">{{
          currentRect.title
        }}</el-descriptions-item>
        <el-descriptions-item label="责任部门">{{
          currentRect.department_name
        }}</el-descriptions-item>
        <el-descriptions-item label="整改状态">
          <el-tag
            :type="
              currentRect.status === 'completed'
                ? 'success'
                : currentRect.status === 'processing'
                  ? 'primary'
                  : 'warning'
            "
          >
            {{
              currentRect.status === "completed"
                ? "已完成"
                : currentRect.status === "processing"
                  ? "处理中"
                  : "待处理"
            }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="整改原因" :span="2">{{
          currentRect.reason
        }}</el-descriptions-item>
        <el-descriptions-item label="整改措施" :span="2">{{
          currentRect.measures || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="整改时限">{{
          formatDate(currentRect.deadline)
        }}</el-descriptions-item>
        <el-descriptions-item label="完成时间">{{
          formatDate(currentRect.completed_at) || "-"
        }}</el-descriptions-item>
      </el-descriptions>

      <el-divider content-position="left">回访记录</el-divider>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="办理结果"
          >{{ currentRect.result_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="办事效率"
          >{{ currentRect.efficiency_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="服务态度"
          >{{ currentRect.attitude_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="总分"
          >{{ currentRect.total_score }} 分</el-descriptions-item
        >
        <el-descriptions-item label="群众反馈" :span="2">{{
          currentRect.original_feedback
        }}</el-descriptions-item>
      </el-descriptions>
    </div>
    <template #footer>
      <el-button @click="detailDialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import { ElMessage } from "element-plus";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Search } from "@element-plus/icons-vue";

const loading = ref(false);
const completing = ref(false);
const tableData = ref([]);
const departments = ref([]);
const completeDialogVisible = ref(false);
const detailDialogVisible = ref(false);
const currentRect = ref(null);
const currentRectId = ref(null);
const completeFormRef = ref(null);

const filterStatus = ref("");
const filterDepartment = ref("");
const searchKeyword = ref("");

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

const completeForm = reactive({
  measures: "",
});

const completeRules = {
  measures: [{ required: true, message: "请填写整改措施", trigger: "blur" }],
};

async function fetchDepartments() {
  try {
    const res = await request.get("/departments");
    departments.value = res.data;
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
    if (filterDepartment.value) params.departmentId = filterDepartment.value;
    if (searchKeyword.value) params.keyword = searchKeyword.value;

    const res = await request.get("/rectifications", { params });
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
  filterDepartment.value = "";
  searchKeyword.value = "";
  pagination.page = 1;
  fetchData();
}

function getScoreType(score) {
  if (score >= 4) return "success";
  if (score >= 3) return "warning";
  return "danger";
}

function isOverdue(row) {
  return row.status !== "completed" && dayjs().isAfter(row.deadline);
}

function openCompleteDialog(row) {
  currentRectId.value = row.id;
  completeForm.measures = "";
  completeDialogVisible.value = true;
}

async function handleComplete() {
  if (!completeFormRef.value) return;

  await completeFormRef.value.validate(async (valid) => {
    if (valid) {
      completing.value = true;
      try {
        await request.post(`/rectifications/${currentRectId.value}/complete`, {
          measures: completeForm.measures,
        });
        ElMessage.success("整改完成，已生成二次回访任务");
        completeDialogVisible.value = false;
        fetchData();
      } catch (err) {
        console.error(err);
      } finally {
        completing.value = false;
      }
    }
  });
}

function viewDetail(row) {
  currentRect.value = row;
  detailDialogVisible.value = true;
}

function formatDate(date) {
  return date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-";
}

onMounted(() => {
  fetchData();
  fetchDepartments();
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

.gap-4 {
  gap: 4px;
}
</style>
