<template>
  <div class="page-container">
    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">诉求事项列表</h3>
      </div>

      <div class="flex gap-16 mb-16">
        <el-select
          v-model="filterStatus"
          placeholder="事项状态"
          clearable
          style="width: 150px"
        >
          <el-option label="已办结" value="completed" />
          <el-option label="已归档" value="closed" />
        </el-select>
        <el-select
          v-model="filterType"
          placeholder="诉求类型"
          clearable
          style="width: 150px"
        >
          <el-option
            v-for="type in matterTypes"
            :key="type"
            :label="type"
            :value="type"
          />
        </el-select>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索诉求编号、标题、群众姓名"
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
        <el-table-column prop="type" label="诉求类型" width="120" />
        <el-table-column prop="citizen_name" label="群众姓名" width="100" />
        <el-table-column prop="citizen_phone" label="联系电话" width="130" />
        <el-table-column prop="department_name" label="承办部门" width="160" />
        <el-table-column prop="handler" label="经办人" width="100" />
        <el-table-column prop="completed_at" label="办结时间" width="160">
          <template #default="{ row }">{{
            formatDate(row.completed_at)
          }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'closed' ? 'success' : 'primary'">
              {{ row.status === "completed" ? "已办结" : "已归档" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="回访情况" width="120">
          <template #default="{ row }">
            <el-tag
              :type="
                row.callback_status === 'satisfied'
                  ? 'success'
                  : row.callback_status === 'unsatisfied'
                    ? 'danger'
                    : row.callback_status === 'pending'
                      ? 'warning'
                      : 'info'
              "
            >
              {{ getCallbackStatusText(row.callback_status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="viewDetail(row)">详情</el-button>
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

  <el-dialog v-model="detailDialogVisible" title="诉求详情" width="800px">
    <div v-if="currentMatter">
      <el-descriptions :column="2" border class="mb-16">
        <el-descriptions-item label="诉求编号">{{
          currentMatter.matter_no
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{
          currentMatter.type
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求标题" :span="2">{{
          currentMatter.title
        }}</el-descriptions-item>
        <el-descriptions-item label="诉求内容" :span="2">{{
          currentMatter.content
        }}</el-descriptions-item>
        <el-descriptions-item label="群众姓名">{{
          currentMatter.citizen_name
        }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{
          currentMatter.citizen_phone
        }}</el-descriptions-item>
        <el-descriptions-item label="居住地址" :span="2">{{
          currentMatter.citizen_address
        }}</el-descriptions-item>
        <el-descriptions-item label="承办部门">{{
          currentMatter.department_name
        }}</el-descriptions-item>
        <el-descriptions-item label="经办人">{{
          currentMatter.handler
        }}</el-descriptions-item>
        <el-descriptions-item label="办结时限">{{
          formatDate(currentMatter.deadline)
        }}</el-descriptions-item>
        <el-descriptions-item label="办结时间">{{
          formatDate(currentMatter.completed_at)
        }}</el-descriptions-item>
        <el-descriptions-item label="事项状态">
          <el-tag
            :type="currentMatter.status === 'closed' ? 'success' : 'primary'"
          >
            {{ currentMatter.status === "completed" ? "已办结" : "已归档" }}
          </el-tag>
        </el-descriptions-item>
      </el-descriptions>

      <el-divider content-position="left">回访历史</el-divider>
      <el-timeline v-if="callbackRecords.length > 0">
        <el-timeline-item
          v-for="record in callbackRecords"
          :key="record.id"
          :timestamp="formatDate(record.callback_time)"
          :type="record.is_satisfied ? 'success' : 'warning'"
        >
          <div class="flex-between">
            <strong>第 {{ record.callback_round }} 轮回访</strong>
            <div>
              <el-tag :type="record.is_satisfied ? 'success' : 'danger'">
                {{ record.is_satisfied ? "满意" : "不满意" }}
              </el-tag>
              <span class="ml-8 text-info"
                >回访员: {{ record.interviewer_name }}</span
              >
            </div>
          </div>
          <p class="mt-8">
            办理结果: {{ record.result_score }} 分 | 办事效率:
            {{ record.efficiency_score }} 分 | 服务态度:
            {{ record.attitude_score }} 分 | 总分:
            <strong>{{ record.total_score }}</strong> 分
          </p>
          <p class="mt-8">群众反馈: {{ record.feedback }}</p>
          <p v-if="record.has_new_demand" class="text-warning mt-8">
            新诉求: {{ record.new_demand_content }}
          </p>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无回访记录" />

      <el-divider v-if="rectifications.length > 0" content-position="left"
        >整改记录</el-divider
      >
      <el-table
        v-if="rectifications.length > 0"
        :data="rectifications"
        size="small"
      >
        <el-table-column prop="reason" label="整改原因" show-overflow-tooltip />
        <el-table-column
          prop="measures"
          label="整改措施"
          show-overflow-tooltip
        />
        <el-table-column prop="deadline" label="整改时限" width="160">
          <template #default="{ row }">{{ formatDate(row.deadline) }}</template>
        </el-table-column>
        <el-table-column prop="completed_at" label="完成时间" width="160">
          <template #default="{ row }">{{
            formatDate(row.completed_at) || "-"
          }}</template>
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
      </el-table>
    </div>
    <template #footer>
      <el-button @click="detailDialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Search } from "@element-plus/icons-vue";

const loading = ref(false);
const tableData = ref([]);
const detailDialogVisible = ref(false);
const currentMatter = ref(null);
const callbackRecords = ref([]);
const rectifications = ref([]);

const filterStatus = ref("");
const filterType = ref("");
const searchKeyword = ref("");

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

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
    };
    if (filterStatus.value) params.status = filterStatus.value;
    if (filterType.value) params.type = filterType.value;
    if (searchKeyword.value) params.keyword = searchKeyword.value;

    const res = await request.get("/matters", { params });
    tableData.value = await Promise.all(
      res.data.list.map(async (matter) => {
        const taskRes = await request.get("/callback-tasks", {
          params: { matterId: matter.id, pageSize: 100 },
        });
        const tasks = taskRes.data.list;
        let callbackStatus = "none";

        if (tasks.length > 0) {
          const latestTask = tasks.sort(
            (a, b) => b.callback_round - a.callback_round,
          )[0];
          if (
            latestTask.status === "completed" ||
            latestTask.status === "closed"
          ) {
            const recordRes = await request.get(
              `/matters/${matter.id}/callback-records`,
            );
            const latestRecord = recordRes.data.sort((a, b) => b.id - a.id)[0];
            callbackStatus = latestRecord?.is_satisfied
              ? "satisfied"
              : "unsatisfied";
          } else {
            callbackStatus = "pending";
          }
        }

        return { ...matter, callback_status: callbackStatus };
      }),
    );
    pagination.total = res.data.total;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

function resetFilter() {
  filterStatus.value = "";
  filterType.value = "";
  searchKeyword.value = "";
  pagination.page = 1;
  fetchData();
}

async function viewDetail(row) {
  try {
    const [matterRes, recordsRes, rectRes] = await Promise.all([
      request.get(`/matters/${row.id}`),
      request.get(`/matters/${row.id}/callback-records`),
      request.get(`/matters/${row.id}/rectifications`),
    ]);
    currentMatter.value = matterRes.data;
    callbackRecords.value = recordsRes.data;
    rectifications.value = rectRes.data;
    detailDialogVisible.value = true;
  } catch (err) {
    console.error(err);
  }
}

function getCallbackStatusText(status) {
  const map = {
    satisfied: "已满意",
    unsatisfied: "待整改",
    pending: "回访中",
    none: "未回访",
  };
  return map[status] || status;
}

function formatDate(date) {
  return date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-";
}

onMounted(() => {
  fetchData();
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

.ml-8 {
  margin-left: 8px;
}
</style>
