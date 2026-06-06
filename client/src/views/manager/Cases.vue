<template>
  <div class="page-container">
    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">好评案例库</h3>
      </div>

      <div class="flex gap-16 mb-16">
        <el-select
          v-model="filterDept"
          placeholder="承办部门"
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
          placeholder="搜索诉求标题、群众姓名、反馈内容"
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

      <el-row :gutter="20">
        <el-col
          :span="12"
          v-for="item in tableData"
          :key="item.id"
          class="mb-20"
        >
          <div class="case-card">
            <div class="case-header">
              <div class="case-title">
                <el-icon :size="20" color="#e6a23c"><Star /></el-icon>
                <span class="title-text">{{ item.title }}</span>
              </div>
              <el-tag size="small" type="success">好评案例</el-tag>
            </div>

            <div class="case-info">
              <div class="info-row">
                <span class="label">诉求编号:</span>
                <span class="value">{{ item.matter_no }}</span>
              </div>
              <div class="info-row">
                <span class="label">诉求类型:</span>
                <el-tag size="small">{{ item.matter_type }}</el-tag>
              </div>
              <div class="info-row">
                <span class="label">群众:</span>
                <span class="value">{{ item.citizen_name }}</span>
              </div>
              <div class="info-row">
                <span class="label">承办部门:</span>
                <span class="value">{{ item.department_name }}</span>
              </div>
            </div>

            <el-divider />

            <div class="case-scores">
              <div class="score-item">
                <span class="score-label">办理结果</span>
                <el-rate
                  :model-value="item.result_score"
                  disabled
                  show-score
                  text-color="#ff9900"
                  score-template="{value}分"
                />
              </div>
              <div class="score-item">
                <span class="score-label">办事效率</span>
                <el-rate
                  :model-value="item.efficiency_score"
                  disabled
                  show-score
                  text-color="#ff9900"
                  score-template="{value}分"
                />
              </div>
              <div class="score-item">
                <span class="score-label">服务态度</span>
                <el-rate
                  :model-value="item.attitude_score"
                  disabled
                  show-score
                  text-color="#ff9900"
                  score-template="{value}分"
                />
              </div>
            </div>

            <el-divider />

            <div class="case-feedback">
              <div class="feedback-label">
                <el-icon :size="16" color="#67c23a"><ChatDotRound /></el-icon>
                <span>群众评价</span>
              </div>
              <p class="feedback-text">"{{ item.feedback }}"</p>
            </div>

            <div class="case-footer">
              <span class="interviewer"
                >回访员: {{ item.interviewer_name }}</span
              >
              <span class="date">{{ formatDate(item.created_at) }}</span>
            </div>
          </div>
        </el-col>
      </el-row>

      <div v-if="tableData.length === 0 && !loading" class="empty-container">
        <el-empty description="暂无好评案例" />
      </div>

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
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Search, Star, ChatDotRound } from "@element-plus/icons-vue";

const loading = ref(false);
const tableData = ref([]);
const departments = ref([]);

const filterDept = ref("");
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
    const res = await request.get("/statistics/good-cases", {
      params: {
        page: pagination.page,
        pageSize: pagination.pageSize,
      },
    });

    let data = res.data.list;

    if (filterDept.value) {
      data = data.filter(
        (item) =>
          item.department_name ===
          departments.value.find((d) => d.id === filterDept.value)?.name,
      );
    }

    if (filterType.value) {
      data = data.filter((item) => item.matter_type === filterType.value);
    }

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      data = data.filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.citizen_name.toLowerCase().includes(keyword) ||
          item.feedback.toLowerCase().includes(keyword),
      );
    }

    tableData.value = data;
    pagination.total = res.data.total;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

function resetFilter() {
  filterDept.value = "";
  filterType.value = "";
  searchKeyword.value = "";
  pagination.page = 1;
  fetchData();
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

.case-card {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 20px;
  transition: all 0.3s;
}

.case-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.case-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.case-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-text {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.case-info {
  background: #f5f7fa;
  border-radius: 6px;
  padding: 12px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.info-row:last-child {
  margin-bottom: 0;
}

.label {
  color: #909399;
  font-size: 13px;
  min-width: 70px;
}

.value {
  color: #303133;
  font-size: 13px;
}

.case-scores {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.score-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.score-label {
  color: #606266;
  font-size: 13px;
  min-width: 70px;
}

.case-feedback {
  background: linear-gradient(135deg, #f0f9eb 0%, #fdf6ec 100%);
  border-radius: 6px;
  padding: 16px;
}

.feedback-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #67c23a;
  font-weight: 600;
  margin-bottom: 8px;
}

.feedback-text {
  color: #303133;
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
  font-style: italic;
}

.case-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #e4e7ed;
}

.interviewer {
  color: #909399;
  font-size: 12px;
}

.date {
  color: #c0c4cc;
  font-size: 12px;
}

.pagination {
  display: flex;
  justify-content: flex-end;
}

.empty-container {
  padding: 40px 0;
}

.mb-20 {
  margin-bottom: 20px;
}
</style>
