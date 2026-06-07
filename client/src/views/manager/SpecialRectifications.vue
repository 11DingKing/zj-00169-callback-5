<template>
  <div class="page-container">
    <div class="card mb-24">
      <div class="flex-between mb-16">
        <h3 class="card-title">专项整改管理</h3>
        <el-button type="primary" @click="openCreateDialog">
          <el-icon><Plus /></el-icon>
          发起专项整改
        </el-button>
      </div>

      <div class="flex gap-16 mb-16">
        <el-select
          v-model="filterStatus"
          placeholder="整改状态"
          clearable
          style="width: 150px"
        >
          <el-option label="待启动" value="pending" />
          <el-option label="整改中" value="processing" />
          <el-option label="审核中" value="reviewing" />
          <el-option label="已完成" value="completed" />
          <el-option label="已退回" value="rejected" />
          <el-option label="已升级" value="escalated" />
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
          placeholder="搜索项目编号、标题"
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
        <el-table-column prop="project_no" label="项目编号" width="160" />
        <el-table-column
          prop="title"
          label="整改项目"
          min-width="240"
          show-overflow-tooltip
        />
        <el-table-column label="整改类型" width="120">
          <template #default="{ row }">
            <el-tag size="small">
              {{ getRectTypeText(row.rectification_type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          prop="department_name"
          label="责任部门"
          width="140"
        />
        <el-table-column label="整改前满意度" width="120" align="center">
          <template #default="{ row }">
            <span :class="getSatisfactionClass(row.before_stats?.satisfaction_rate)">
              {{ row.before_stats?.satisfaction_rate || '-' }}%
            </span>
          </template>
        </el-table-column>
        <el-table-column label="整改后满意度" width="120" align="center">
          <template #default="{ row }">
            <span :class="getSatisfactionClass(row.after_stats?.satisfaction_rate)">
              {{ row.after_stats?.satisfaction_rate || '-' }}%
            </span>
          </template>
        </el-table-column>
        <el-table-column label="整改进度" width="160">
          <template #default="{ row }">
            <el-progress
              :percentage="row.current_progress || 0"
              :stroke-width="10"
              :color="
                row.current_progress >= 100
                  ? '#67c23a'
                  : row.current_progress >= 60
                    ? '#409eff'
                    : '#e6a23c'
              "
            />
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
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'pending'"
              size="small"
              type="success"
              @click="handleStart(row)"
            >
              启动
            </el-button>
            <el-button
              v-if="row.status === 'processing'"
              size="small"
              type="primary"
              @click="openProgressDialog(row)"
            >
              提交进度
            </el-button>
            <el-button
              v-if="row.status === 'reviewing'"
              size="small"
              type="warning"
              @click="openAuditDialog(row)"
            >
              审核
            </el-button>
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

  <el-dialog v-model="createDialogVisible" title="发起专项整改" width="600px">
    <el-form
      :model="createForm"
      :rules="createRules"
      ref="createFormRef"
      label-width="100px"
    >
      <el-form-item label="整改标题" prop="title">
        <el-input v-model="createForm.title" placeholder="请输入整改项目标题" />
      </el-form-item>
      <el-form-item label="整改类型" prop="rectificationType">
        <el-radio-group v-model="createForm.rectificationType">
          <el-radio value="matter_type">按事项类型</el-radio>
          <el-radio value="department">按责任部门</el-radio>
          <el-radio value="keyword">按关键词</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="整改目标" prop="targetValue">
        <el-select
          v-if="createForm.rectificationType === 'matter_type'"
          v-model="createForm.targetValue"
          placeholder="选择事项类型"
          style="width: 100%"
        >
          <el-option
            v-for="type in matterTypes"
            :key="type"
            :label="type"
            :value="type"
          />
        </el-select>
        <el-select
          v-else-if="createForm.rectificationType === 'department'"
          v-model="createForm.targetValue"
          placeholder="选择责任部门"
          style="width: 100%"
        >
          <el-option
            v-for="dept in departments"
            :key="dept.id"
            :label="dept.name"
            :value="String(dept.id)"
          />
        </el-select>
        <el-input
          v-else
          v-model="createForm.targetValue"
          placeholder="请输入关键词，如：慢、态度差等"
        />
      </el-form-item>
      <el-form-item label="目标说明" prop="targetDescription">
        <el-input
          v-model="createForm.targetDescription"
          type="textarea"
          :rows="2"
          placeholder="简要描述整改针对的问题"
        />
      </el-form-item>
      <el-form-item label="责任部门" prop="departmentId">
        <el-select
          v-model="createForm.departmentId"
          placeholder="选择责任部门"
          style="width: 100%"
        >
          <el-option
            v-for="dept in departments"
            :key="dept.id"
            :label="dept.name"
            :value="dept.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="整改要求" prop="requirement">
        <el-input
          v-model="createForm.requirement"
          type="textarea"
          :rows="4"
          placeholder="请详细描述整改要求和期望达到的效果"
        />
      </el-form-item>
      <el-form-item label="整改时限" prop="deadline">
        <el-date-picker
          v-model="createForm.deadline"
          type="datetime"
          placeholder="选择整改截止时间"
          style="width: 100%"
          value-format="YYYY-MM-DD HH:mm:ss"
        />
      </el-form-item>
      <el-form-item label="达标阈值" prop="passThreshold">
        <el-slider
          v-model="createForm.passThreshold"
          :min="60"
          :max="100"
          :step="5"
          show-input
          :marks="{ 60: '60%', 70: '70%', 80: '80%', 90: '90%', 100: '100%' }"
        />
        <div class="text-sm text-gray">整改后满意度达到此阈值即为达标</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="createDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="creating" @click="handleCreate">
        创建整改项目
      </el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="progressDialogVisible" title="提交整改进展" width="500px">
    <el-form :model="progressForm" :rules="progressRules" ref="progressFormRef" label-width="100px">
      <el-form-item label="进展说明" prop="content">
        <el-input
          v-model="progressForm.content"
          type="textarea"
          :rows="4"
          placeholder="请详细描述当前整改进展..."
        />
      </el-form-item>
      <el-form-item label="完成进度" prop="progressPercent">
        <el-slider
          v-model="progressForm.progressPercent"
          :min="0"
          :max="100"
          :step="10"
          show-input
          :marks="{ 0: '0%', 25: '25%', 50: '50%', 75: '75%', 100: '100%' }"
        />
      </el-form-item>
      <el-form-item v-if="progressForm.progressPercent === 100">
        <el-checkbox v-model="submitForReview">
          进度完成，申请审核结案
        </el-checkbox>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="progressDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submittingProgress" @click="handleSubmitProgress">
        提交
      </el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="auditDialogVisible" title="审核整改" width="500px">
    <div v-if="currentRect" class="mb-16">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="整改项目">{{ currentRect.title }}</el-descriptions-item>
        <el-descriptions-item label="责任部门">{{ currentRect.department_name }}</el-descriptions-item>
        <el-descriptions-item label="整改前满意度">
          <span :class="getSatisfactionClass(currentRect.before_stats?.satisfaction_rate)">
            {{ currentRect.before_stats?.satisfaction_rate || '-' }}%
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="整改后满意度">
          <span :class="getSatisfactionClass(currentRect.after_stats?.satisfaction_rate)">
            {{ currentRect.after_stats?.satisfaction_rate || '-' }}%
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="达标阈值">{{ currentRect.pass_threshold }}%</el-descriptions-item>
        <el-descriptions-item label="是否达标">
          <el-tag :type="isPassed ? 'success' : 'danger'" size="small">
            {{ isPassed ? '已达标' : '未达标' }}
          </el-tag>
        </el-descriptions-item>
      </el-descriptions>
    </div>
    <el-form :model="auditForm" :rules="auditRules" ref="auditFormRef" label-width="100px">
      <el-form-item label="审核结果" prop="result">
        <el-radio-group v-model="auditForm.result">
          <el-radio value="pass" :disabled="!isPassed">通过结案</el-radio>
          <el-radio value="reject">退回重改</el-radio>
          <el-radio value="escalate">升级处理</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="原因说明" prop="reason">
        <el-input
          v-model="auditForm.reason"
          type="textarea"
          :rows="3"
          placeholder="请说明审核原因..."
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="auditDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="auditing" @click="handleAudit">
        确认审核
      </el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="detailDialogVisible" title="整改详情" width="900px">
    <div v-if="detailData">
      <el-descriptions :column="2" border class="mb-16">
        <el-descriptions-item label="项目编号">{{ detailData.project_no }}</el-descriptions-item>
        <el-descriptions-item label="整改类型">{{ getRectTypeText(detailData.rectification_type) }}</el-descriptions-item>
        <el-descriptions-item label="整改项目" :span="2">{{ detailData.title }}</el-descriptions-item>
        <el-descriptions-item label="责任部门">{{ detailData.department_name }}</el-descriptions-item>
        <el-descriptions-item label="整改状态">
          <el-tag :type="getStatusType(detailData.status)" size="small">
            {{ getStatusText(detailData.status) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="目标说明" :span="2">{{ detailData.target_description || '-' }}</el-descriptions-item>
        <el-descriptions-item label="整改要求" :span="2">{{ detailData.requirement }}</el-descriptions-item>
        <el-descriptions-item label="整改时限">{{ formatDate(detailData.deadline) }}</el-descriptions-item>
        <el-descriptions-item label="达标阈值">{{ detailData.pass_threshold }}%</el-descriptions-item>
        <el-descriptions-item label="创建人">{{ detailData.creator_name }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatDate(detailData.created_at) }}</el-descriptions-item>
      </el-descriptions>

      <el-divider content-position="left">满意度对比</el-divider>
      <el-row :gutter="24" class="mb-16">
        <el-col :span="8">
          <div class="compare-card before">
            <div class="compare-label">整改前</div>
            <div class="compare-value">
              <span :class="getSatisfactionClass(detailData.before_stats?.satisfaction_rate)">
                {{ detailData.before_stats?.satisfaction_rate || '-' }}%
              </span>
            </div>
            <div class="compare-desc">
              平均 {{ detailData.before_stats?.avg_score || '-' }} 分 / {{ detailData.before_stats?.total_count || 0 }} 个样本
            </div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="compare-card after">
            <div class="compare-label">整改后</div>
            <div class="compare-value">
              <span :class="getSatisfactionClass(detailData.after_stats?.satisfaction_rate)">
                {{ detailData.after_stats?.satisfaction_rate || '-' }}%
              </span>
            </div>
            <div class="compare-desc">
              平均 {{ detailData.after_stats?.avg_score || '-' }} 分 / {{ detailData.after_stats?.total_count || 0 }} 个样本
            </div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="compare-card change">
            <div class="compare-label">变化</div>
            <div class="compare-value">
              <span :class="satisfactionChange >= 0 ? 'text-success' : 'text-danger'">
                {{ satisfactionChange >= 0 ? '+' : '' }}{{ satisfactionChange }}%
              </span>
            </div>
            <div class="compare-desc">
              目标: ≥ {{ detailData.pass_threshold }}%
            </div>
          </div>
        </el-col>
      </el-row>

      <div class="mb-16">
        <div ref="satisfactionTrendRef" class="chart" style="height: 250px"></div>
      </div>

      <el-divider content-position="left">整改进展</el-divider>
      <el-timeline class="mb-16">
        <el-timeline-item
          v-for="(progress, index) in detailData.progress_list"
          :key="progress.id"
          :timestamp="formatDate(progress.created_at)"
          :type="progress.progress_percent >= 100 ? 'success' : 'primary'"
        >
          <el-card shadow="never">
            <div class="flex-between mb-8">
              <strong>进度: {{ progress.progress_percent }}%</strong>
              <span class="text-sm text-gray">{{ progress.creator_name }}</span>
            </div>
            <div>{{ progress.content }}</div>
          </el-card>
        </el-timeline-item>
      </el-timeline>

      <el-divider content-position="left">相关回访记录</el-divider>
      <el-table :data="detailData.related_matters || []" size="small" max-height="300">
        <el-table-column prop="matter_no" label="诉求编号" width="140" />
        <el-table-column prop="title" label="诉求标题" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="citizen_name" label="群众" width="80" />
        <el-table-column prop="department_name" label="部门" width="120" />
        <el-table-column label="满意度" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_satisfied ? 'success' : 'danger'" size="small">
              {{ row.total_score }}分
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="callback_time" label="回访时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.callback_time) }}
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
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import * as echarts from 'echarts';
import dayjs from 'dayjs';
import request from '@/utils/request';
import { Search, Plus } from '@element-plus/icons-vue';

const loading = ref(false);
const creating = ref(false);
const submittingProgress = ref(false);
const auditing = ref(false);
const tableData = ref([]);
const departments = ref([]);

const createDialogVisible = ref(false);
const progressDialogVisible = ref(false);
const auditDialogVisible = ref(false);
const detailDialogVisible = ref(false);

const currentRect = ref(null);
const currentRectId = ref(null);
const detailData = ref(null);

const createFormRef = ref(null);
const progressFormRef = ref(null);
const auditFormRef = ref(null);
const satisfactionTrendRef = ref(null);

const filterStatus = ref('');
const filterDepartment = ref('');
const searchKeyword = ref('');
const submitForReview = ref(false);

const matterTypes = [
  '社会保障', '户籍办理', '劳动纠纷', '住房问题', '消费投诉',
  '教育咨询', '医疗服务', '交通出行', '市政建设', '环境保护'
];

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
});

const createForm = reactive({
  title: '',
  rectificationType: 'matter_type',
  targetValue: '',
  targetDescription: '',
  departmentId: null,
  requirement: '',
  deadline: null,
  passThreshold: 80
});

const createRules = {
  title: [{ required: true, message: '请输入整改标题', trigger: 'blur' }],
  rectificationType: [{ required: true, message: '请选择整改类型', trigger: 'change' }],
  targetValue: [{ required: true, message: '请选择或输入整改目标', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择责任部门', trigger: 'change' }],
  requirement: [{ required: true, message: '请输入整改要求', trigger: 'blur' }],
  deadline: [{ required: true, message: '请选择整改时限', trigger: 'change' }]
};

const progressForm = reactive({
  content: '',
  progressPercent: 0
});

const progressRules = {
  content: [{ required: true, message: '请填写进展说明', trigger: 'blur' }],
  progressPercent: [{ required: true, message: '请选择完成进度', trigger: 'change' }]
};

const auditForm = reactive({
  result: '',
  reason: ''
});

const auditRules = {
  result: [{ required: true, message: '请选择审核结果', trigger: 'change' }]
};

const isPassed = computed(() => {
  if (!currentRect.value) return false;
  const afterRate = parseFloat(currentRect.value.after_stats?.satisfaction_rate || 0);
  return afterRate >= currentRect.value.pass_threshold;
});

const satisfactionChange = computed(() => {
  if (!detailData.value) return 0;
  const before = parseFloat(detailData.value.before_stats?.satisfaction_rate || 0);
  const after = parseFloat(detailData.value.after_stats?.satisfaction_rate || 0);
  return (after - before).toFixed(1);
});

async function fetchDepartments() {
  try {
    const res = await request.get('/departments');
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
      pageSize: pagination.pageSize
    };
    if (filterStatus.value) params.status = filterStatus.value;
    if (filterDepartment.value) params.departmentId = filterDepartment.value;
    if (searchKeyword.value) params.keyword = searchKeyword.value;

    const res = await request.get('/special-rectifications', { params });
    tableData.value = res.data.list;
    pagination.total = res.data.total;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

function resetFilter() {
  filterStatus.value = '';
  filterDepartment.value = '';
  searchKeyword.value = '';
  pagination.page = 1;
  fetchData();
}

function getRectTypeText(type) {
  const map = {
    matter_type: '事项类型',
    department: '责任部门',
    keyword: '关键词'
  };
  return map[type] || type;
}

function getStatusType(status) {
  const map = {
    pending: 'warning',
    processing: 'primary',
    reviewing: 'info',
    completed: 'success',
    rejected: 'danger',
    escalated: 'danger'
  };
  return map[status] || 'info';
}

function getStatusText(status) {
  const map = {
    pending: '待启动',
    processing: '整改中',
    reviewing: '审核中',
    completed: '已完成',
    rejected: '已退回',
    escalated: '已升级'
  };
  return map[status] || status;
}

function getSatisfactionClass(rate) {
  const r = parseFloat(rate || 0);
  if (r >= 90) return 'text-success';
  if (r >= 70) return 'text-warning';
  return 'text-danger';
}

function formatDate(date) {
  return date ? dayjs(date).format('YYYY-MM-DD HH:mm') : '-';
}

function isOverdue(row) {
  return row.status !== 'completed' && dayjs().isAfter(row.deadline);
}

function openCreateDialog() {
  createForm.title = '';
  createForm.rectificationType = 'matter_type';
  createForm.targetValue = '';
  createForm.targetDescription = '';
  createForm.departmentId = null;
  createForm.requirement = '';
  createForm.deadline = null;
  createForm.passThreshold = 80;
  createDialogVisible.value = true;
}

async function handleCreate() {
  if (!createFormRef.value) return;
  await createFormRef.value.validate(async (valid) => {
    if (valid) {
      creating.value = true;
      try {
        await request.post('/special-rectifications', {
          title: createForm.title,
          rectificationType: createForm.rectificationType,
          targetValue: createForm.targetValue,
          targetDescription: createForm.targetDescription,
          departmentId: createForm.departmentId,
          requirement: createForm.requirement,
          deadline: createForm.deadline,
          passThreshold: createForm.passThreshold
        });
        ElMessage.success('专项整改项目创建成功');
        createDialogVisible.value = false;
        fetchData();
      } catch (err) {
        console.error(err);
      } finally {
        creating.value = false;
      }
    }
  });
}

async function handleStart(row) {
  try {
    await ElMessageBox.confirm(
      `确定要启动整改项目"${row.title}"吗？`,
      '确认启动',
      { type: 'warning' }
    );
    await request.post(`/special-rectifications/${row.id}/start`);
    ElMessage.success('整改项目已启动');
    fetchData();
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err);
    }
  }
}

function openProgressDialog(row) {
  currentRectId.value = row.id;
  progressForm.content = '';
  progressForm.progressPercent = row.current_progress || 0;
  submitForReview.value = false;
  progressDialogVisible.value = true;
}

async function handleSubmitProgress() {
  if (!progressFormRef.value) return;
  await progressFormRef.value.validate(async (valid) => {
    if (valid) {
      submittingProgress.value = true;
      try {
        await request.post(`/special-rectifications/${currentRectId.value}/progress`, {
          content: progressForm.content,
          progressPercent: progressForm.progressPercent
        });

        if (submitForReview.value && progressForm.progressPercent === 100) {
          await request.post(`/special-rectifications/${currentRectId.value}/submit-review`);
          ElMessage.success('进度提交成功，已申请审核');
        } else {
          ElMessage.success('进度提交成功');
        }
        progressDialogVisible.value = false;
        fetchData();
      } catch (err) {
        console.error(err);
      } finally {
        submittingProgress.value = false;
      }
    }
  });
}

function openAuditDialog(row) {
  currentRect.value = row;
  currentRectId.value = row.id;
  auditForm.result = '';
  auditForm.reason = '';
  auditDialogVisible.value = true;
}

async function handleAudit() {
  if (!auditFormRef.value) return;
  await auditFormRef.value.validate(async (valid) => {
    if (valid) {
      auditing.value = true;
      try {
        const res = await request.post(`/special-rectifications/${currentRectId.value}/audit`, {
          result: auditForm.result,
          reason: auditForm.reason
        });
        ElMessage.success(res.message);
        auditDialogVisible.value = false;
        fetchData();
      } catch (err) {
        console.error(err);
      } finally {
        auditing.value = false;
      }
    }
  });
}

async function viewDetail(row) {
  try {
    const res = await request.get(`/special-rectifications/${row.id}`);
    detailData.value = res.data;
    detailDialogVisible.value = true;
    await nextTick();
    renderSatisfactionTrend(row.id);
  } catch (err) {
    console.error(err);
  }
}

async function renderSatisfactionTrend(rectId) {
  try {
    const res = await request.get(`/special-rectifications/${rectId}/satisfaction-trend`, {
      params: { days: 30 }
    });
    const { trend, rect_start_date } = res.data;

    await nextTick();
    const chartDom = satisfactionTrendRef.value;
    if (!chartDom) return;

    const chart = echarts.init(chartDom);
    chart.setOption({
      tooltip: {
        trigger: 'axis',
        formatter: function(params) {
          const date = params[0].name;
          let result = date + '<br/>';
          params.forEach(p => {
            if (p.value !== null && p.value !== undefined) {
              result += p.marker + p.seriesName + ': ' + p.value + '%<br/>';
            }
          });
          return result;
        }
      },
      legend: {
        data: ['满意度', '整改启动'],
        top: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '15%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: trend.map(d => d.date.substring(5)),
        axisLabel: {
          rotate: 45,
          fontSize: 10
        }
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { formatter: '{value}%' }
      },
      series: [
        {
          name: '满意度',
          type: 'line',
          data: trend.map(d => d.satisfaction_rate ? parseFloat(d.satisfaction_rate) : null),
          smooth: true,
          lineStyle: { width: 2, color: '#409eff' },
          itemStyle: { color: '#409eff' },
          areaStyle: { opacity: 0.1, color: '#409eff' },
          markLine: rect_start_date ? {
            silent: true,
            symbol: 'none',
            lineStyle: {
              color: '#f56c6c',
              type: 'dashed',
              width: 2
            },
            data: [
              {
                xAxis: trend.findIndex(d => d.date >= rect_start_date),
                label: {
                  formatter: '整改启动',
                  color: '#f56c6c'
                }
              }
            ]
          } : {}
        }
      ]
    });
  } catch (err) {
    console.error(err);
  }
}

onMounted(() => {
  fetchDepartments();
  fetchData();

  const preset = localStorage.getItem('presetRectForm');
  if (preset) {
    try {
      const data = JSON.parse(preset);
      createForm.title = data.title;
      createForm.rectificationType = data.rectificationType;
      createForm.targetValue = data.targetValue;
      createForm.targetDescription = data.targetDescription;
      createDialogVisible.value = true;
      localStorage.removeItem('presetRectForm');
    } catch (err) {
      console.error(err);
    }
  }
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

.text-sm {
  font-size: 12px;
}

.text-gray {
  color: #909399;
}

.compare-card {
  text-align: center;
  padding: 20px;
  border-radius: 8px;
  border: 2px solid;
}

.compare-card.before {
  border-color: #909399;
  background: #f4f4f5;
}

.compare-card.after {
  border-color: #67c23a;
  background: #f0f9eb;
}

.compare-card.change {
  border-color: #409eff;
  background: #ecf5ff;
}

.compare-label {
  font-size: 14px;
  color: #606266;
  margin-bottom: 8px;
}

.compare-value {
  font-size: 32px;
  font-weight: bold;
  margin-bottom: 8px;
}

.compare-desc {
  font-size: 12px;
  color: #909399;
}

.text-success {
  color: #67c23a;
}

.text-warning {
  color: #e6a23c;
}

.text-danger {
  color: #f56c6c;
}

.chart {
  width: 100%;
}
</style>
