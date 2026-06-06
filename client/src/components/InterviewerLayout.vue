<template>
  <el-container class="layout-container">
    <el-aside width="200px" class="sidebar">
      <div class="logo">
        <el-icon :size="24"><Phone /></el-icon>
        <span class="logo-text">回访操作台</span>
      </div>
      <el-menu
        :default-active="activeTab"
        class="sidebar-menu"
        background-color="transparent"
        text-color="#fff"
        active-text-color="#ffd04b"
        @select="handleTabChange"
      >
        <el-menu-item index="pending">
          <el-icon><Clock /></el-icon>
          <span>待回访</span>
          <el-badge v-if="pendingCount > 0" :value="pendingCount" class="badge" />
        </el-menu-item>
        <el-menu-item index="completed">
          <el-icon><CircleCheck /></el-icon>
          <span>已完成</span>
        </el-menu-item>
        <el-menu-item index="overdue">
          <el-icon><Warning /></el-icon>
          <span>已超期</span>
          <el-badge v-if="overdueCount > 0" :value="overdueCount" class="badge" type="danger" />
        </el-menu-item>
      </el-menu>
    </el-aside>
    
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <h2 class="page-title">{{ pageTitle }}</h2>
        </div>
        <div class="header-right">
          <div class="stats">
            <span class="stat-item">
              <el-icon :size="16" color="#e6a23c"><Clock /></el-icon>
              待回访 {{ pendingCount }}
            </span>
            <span class="stat-item">
              <el-icon :size="16" color="#67c23a"><CircleCheck /></el-icon>
              已完成 {{ completedCount }}
            </span>
            <span class="stat-item">
              <el-icon :size="16" color="#f56c6c"><Warning /></el-icon>
              超期 {{ overdueCount }}
            </span>
          </div>
          <el-dropdown @command="handleCommand" style="margin-left: 24px;">
            <div class="user-info">
              <el-avatar :size="32">
                {{ userStore.userName?.charAt(0) }}
              </el-avatar>
              <span class="username">{{ userStore.userName }}</span>
              <el-icon><CaretBottom /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      
      <el-main class="main-content">
        <div class="toolbar mb-24">
          <el-input 
            v-model="searchKeyword" 
            placeholder="搜索任务编号、诉求标题、群众姓名"
            style="width: 320px;"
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
        
        <el-table 
          :data="tableData" 
          v-loading="loading"
          stripe
          style="width: 100%"
        >
          <el-table-column prop="task_no" label="任务编号" width="160" />
          <el-table-column prop="matter_no" label="诉求编号" width="160" />
          <el-table-column prop="title" label="诉求标题" min-width="200" show-overflow-tooltip />
          <el-table-column prop="citizen_name" label="群众姓名" width="100" />
          <el-table-column prop="citizen_phone" label="联系电话" width="130" />
          <el-table-column prop="matter_type" label="诉求类型" width="120" />
          <el-table-column prop="department_name" label="承办部门" width="140" />
          <el-table-column prop="callback_round" label="回访轮次" width="100">
            <template #default="{ row }">
              第 {{ row.callback_round }} 轮
            </template>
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
              <el-button 
                v-else
                size="small"
                @click="viewDetail(row)"
              >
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
      </el-main>
    </el-container>
  </el-container>
  
  <el-dialog 
    v-model="dialogVisible" 
    :title="dialogTitle" 
    width="600px"
    :close-on-click-modal="false"
  >
    <el-form v-if="currentTask" :model="callbackForm" :rules="callbackRules" ref="callbackFormRef" label-width="100px">
      <el-divider content-position="left">诉求信息</el-divider>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="诉求编号">{{ currentTask.matter_no }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{ currentTask.matter_type }}</el-descriptions-item>
        <el-descriptions-item label="诉求标题" :span="2">{{ currentTask.title }}</el-descriptions-item>
        <el-descriptions-item label="群众姓名">{{ currentTask.citizen_name }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ currentTask.citizen_phone }}</el-descriptions-item>
        <el-descriptions-item label="承办部门">{{ currentTask.department_name }}</el-descriptions-item>
        <el-descriptions-item label="办结时间">{{ formatDate(currentTask.completed_at) }}</el-descriptions-item>
        <el-descriptions-item label="回访轮次">第 {{ currentTask.callback_round }} 轮</el-descriptions-item>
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
        <span style="margin-left: 8px; color: #909399;">群众是否有新的诉求</span>
      </el-form-item>
      
      <el-form-item v-if="callbackForm.hasNewDemand" label="新诉求内容" prop="newDemandContent">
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
        <el-descriptions-item label="诉求编号">{{ viewRecord.matter_no }}</el-descriptions-item>
        <el-descriptions-item label="诉求类型">{{ viewRecord.matter_type }}</el-descriptions-item>
        <el-descriptions-item label="办理结果">{{ viewRecord.result_score }} 分</el-descriptions-item>
        <el-descriptions-item label="办事效率">{{ viewRecord.efficiency_score }} 分</el-descriptions-item>
        <el-descriptions-item label="服务态度">{{ viewRecord.attitude_score }} 分</el-descriptions-item>
        <el-descriptions-item label="总分">{{ viewRecord.total_score }} 分</el-descriptions-item>
        <el-descriptions-item label="满意度">
          <el-tag :type="viewRecord.is_satisfied ? 'success' : 'danger'">
            {{ viewRecord.is_satisfied ? '满意' : '不满意' }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="回访时间">{{ formatDate(viewRecord.callback_time) }}</el-descriptions-item>
        <el-descriptions-item label="群众反馈" :span="2">{{ viewRecord.feedback }}</el-descriptions-item>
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
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import request from '@/utils/request'
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'
import {
  Phone, Clock, CircleCheck, Warning, CaretBottom,
  Search, Refresh
} from '@element-plus/icons-vue'

const router = useRouter()
const userStore = useUserStore()

const activeTab = ref('pending')
const searchKeyword = ref('')
const loading = ref(false)
const tableData = ref([])
const dialogVisible = ref(false)
const isViewMode = ref(false)
const submitting = ref(false)
const currentTask = ref(null)
const viewRecord = ref(null)
const callbackFormRef = ref(null)

const pendingCount = ref(0)
const completedCount = ref(0)
const overdueCount = ref(0)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const callbackForm = reactive({
  resultScore: 3,
  efficiencyScore: 3,
  attitudeScore: 3,
  feedback: '',
  hasNewDemand: false,
  newDemandContent: ''
})

const callbackRules = {
  resultScore: [{ required: true, message: '请评分', trigger: 'change' }],
  efficiencyScore: [{ required: true, message: '请评分', trigger: 'change' }],
  attitudeScore: [{ required: true, message: '请评分', trigger: 'change' }],
  feedback: [{ required: true, message: '请填写反馈', trigger: 'blur' }]
}

const totalScore = computed(() => 
  callbackForm.resultScore + callbackForm.efficiencyScore + callbackForm.attitudeScore
)

const satisfactionText = computed(() => {
  if (totalScore.value >= 14) return '非常满意'
  if (totalScore.value >= 12) return '满意'
  if (totalScore.value >= 9) return '一般'
  if (totalScore.value >= 6) return '不满意'
  return '很不满意'
})

const pageTitle = computed(() => {
  const titles = {
    pending: '待回访任务',
    completed: '已完成回访',
    overdue: '已超期任务'
  }
  return titles[activeTab.value]
})

const dialogTitle = computed(() => {
  if (isViewMode.value) return '查看回访记录'
  return `第${currentTask.value?.callback_round || 1}轮回访`
})

function handleTabChange(tab) {
  activeTab.value = tab
  pagination.page = 1
  fetchData()
}

function handleSearch() {
  pagination.page = 1
  fetchData()
}

function refresh() {
  pagination.page = 1
  fetchData()
  fetchStats()
}

async function fetchStats() {
  try {
    const [pending, completed, overdue] = await Promise.all([
      request.get('/callback-tasks', { params: { status: 'assigned', pageSize: 1 } }),
      request.get('/callback-tasks', { params: { status: 'completed', pageSize: 1 } }),
      request.get('/callback-tasks', { params: { status: 'overdue', pageSize: 1 } })
    ])
    pendingCount.value = pending.data.total
    completedCount.value = completed.data.total
    overdueCount.value = overdue.data.total
  } catch (err) {
    console.error(err)
  }
}

async function fetchData() {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    
    if (activeTab.value === 'pending') {
      params.status = 'assigned'
    } else if (activeTab.value === 'completed') {
      params.status = 'completed'
    } else if (activeTab.value === 'overdue') {
      params.status = 'overdue'
    }
    
    if (searchKeyword.value) {
      params.keyword = searchKeyword.value
    }
    
    const res = await request.get('/callback-tasks', { params })
    tableData.value = res.data.list
    pagination.total = res.data.total
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

function getStatusText(status) {
  const map = {
    pending: '待分配',
    assigned: '待回访',
    processing: '回访中',
    completed: '已完成',
    overdue: '已超期',
    rectifying: '整改中',
    closed: '已归档'
  }
  return map[status] || status
}

function formatDate(date) {
  return date ? dayjs(date).format('YYYY-MM-DD HH:mm') : '-'
}

function isOverdue(row) {
  return row.status === 'overdue' || (row.status === 'assigned' && dayjs().isAfter(row.callback_deadline))
}

function openCallbackDialog(row) {
  currentTask.value = row
  isViewMode.value = false
  viewRecord.value = null
  callbackForm.resultScore = 3
  callbackForm.efficiencyScore = 3
  callbackForm.attitudeScore = 3
  callbackForm.feedback = ''
  callbackForm.hasNewDemand = false
  callbackForm.newDemandContent = ''
  dialogVisible.value = true
}

async function viewDetail(row) {
  try {
    const records = await request.get(`/matters/${row.matter_id}/callback-records`)
    if (records.data && records.data.length > 0) {
      const latestRecord = records.data[records.data.length - 1]
      viewRecord.value = { ...latestRecord, ...row }
      isViewMode.value = true
      currentTask.value = null
      dialogVisible.value = true
    } else {
      ElMessage.info('暂无回访记录')
    }
  } catch (err) {
    console.error(err)
  }
}

async function submitCallback() {
  if (!callbackFormRef.value) return
  
  await callbackFormRef.value.validate(async (valid) => {
    if (valid) {
      submitting.value = true
      try {
        await request.post(`/callback-tasks/${currentTask.value.id}/submit`, {
          resultScore: callbackForm.resultScore,
          efficiencyScore: callbackForm.efficiencyScore,
          attitudeScore: callbackForm.attitudeScore,
          feedback: callbackForm.feedback,
          hasNewDemand: callbackForm.hasNewDemand,
          newDemandContent: callbackForm.newDemandContent
        })
        
        ElMessage.success(totalScore.value >= 12 ? '回访完成，已归档为好评案例' : '回访完成，已转原部门整改')
        dialogVisible.value = false
        fetchData()
        fetchStats()
      } catch (err) {
        console.error(err)
      } finally {
        submitting.value = false
      }
    }
  })
}

function handleCommand(command) {
  if (command === 'logout') {
    ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(() => {
      userStore.logout()
      ElMessage.success('已退出登录')
      router.push('/login')
    }).catch(() => {})
  }
}

onMounted(() => {
  fetchData()
  fetchStats()
})
</script>

<style scoped>
.layout-container {
  height: 100vh;
}

.sidebar {
  background: linear-gradient(180deg, #409eff 0%, #667eea 100%);
  display: flex;
  flex-direction: column;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.sidebar-menu {
  flex: 1;
  border-right: none;
  padding-top: 16px;
}

.sidebar-menu .el-menu-item {
  height: 56px;
  line-height: 56px;
  margin: 4px 8px;
  border-radius: 4px;
  position: relative;
}

.badge {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
}

.header {
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  height: 60px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.header-right {
  display: flex;
  align-items: center;
}

.stats {
  display: flex;
  gap: 24px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #606266;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 8px 12px;
  border-radius: 4px;
  transition: background 0.2s;
}

.user-info:hover {
  background: #f5f7fa;
}

.username {
  font-size: 14px;
  color: #303133;
}

.main-content {
  padding: 24px;
  overflow-y: auto;
  background: #f0f2f5;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pagination {
  display: flex;
  justify-content: flex-end;
}
</style>
