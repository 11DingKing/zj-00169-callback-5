<template>
  <div class="page-container">
    <el-row :gutter="24" class="mb-24">
      <el-col :span="6">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-primary">
                {{ overview.totalTasks }}
              </div>
              <div class="stat-label">回访任务总数</div>
            </div>
            <el-icon :size="40" color="#409eff"><Document /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-success">
                {{ overview.completionRate }}%
              </div>
              <div class="stat-label">回访完成率</div>
            </div>
            <el-icon :size="40" color="#67c23a"><CircleCheck /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-warning">
                {{ overview.satisfactionRate }}%
              </div>
              <div class="stat-label">群众满意度</div>
            </div>
            <el-icon :size="40" color="#e6a23c"><Star /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-danger">
                {{ overview.overdueTasks }}
              </div>
              <div class="stat-label">超期未回访</div>
            </div>
            <el-icon :size="40" color="#f56c6c"><Warning /></el-icon>
          </div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24" class="mb-24">
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">回访完成趋势</h3>
            <el-radio-group v-model="trendDays" size="small">
              <el-radio-button :label="7">近7天</el-radio-button>
              <el-radio-button :label="15">近15天</el-radio-button>
              <el-radio-button :label="30">近30天</el-radio-button>
            </el-radio-group>
          </div>
          <div
            ref="completionTrendRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">满意度分布</h3>
          </div>
          <div
            ref="satisfactionDistRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24" class="mb-24">
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">评分维度分析</h3>
          </div>
          <div
            ref="scoreBreakdownRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">部门满意度排行</h3>
          </div>
          <div
            ref="deptSatisfactionRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">整改完成情况</h3>
          </div>
          <div ref="rectificationRef" class="chart" style="height: 300px"></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24">
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">近期好评案例</h3>
            <el-button type="primary" link @click="$router.push('/cases')"
              >查看全部</el-button
            >
          </div>
          <el-table :data="recentCases" v-loading="casesLoading">
            <el-table-column
              prop="title"
              label="诉求标题"
              show-overflow-tooltip
            />
            <el-table-column prop="citizen_name" label="群众" width="80" />
            <el-table-column prop="department_name" label="部门" width="120" />
            <el-table-column
              prop="feedback"
              label="群众评价"
              show-overflow-tooltip
            />
          </el-table>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">待处理整改</h3>
            <el-button
              type="primary"
              link
              @click="$router.push('/rectifications')"
              >查看全部</el-button
            >
          </div>
          <el-table :data="pendingRectifications" v-loading="rectLoading">
            <el-table-column prop="matter_no" label="诉求编号" width="140" />
            <el-table-column
              prop="title"
              label="诉求标题"
              show-overflow-tooltip
            />
            <el-table-column
              prop="department_name"
              label="责任部门"
              width="120"
            />
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag
                  :type="row.status === 'pending' ? 'warning' : 'primary'"
                >
                  {{ row.status === "pending" ? "待处理" : "处理中" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="deadline" label="截止日期" width="160">
              <template #default="{ row }">
                <span :class="{ 'text-danger': isOverdue(row.deadline) }">
                  {{ formatDate(row.deadline) }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, nextTick } from "vue";
import * as echarts from "echarts";
import dayjs from "dayjs";
import request from "@/utils/request";
import { Document, CircleCheck, Star, Warning } from "@element-plus/icons-vue";

const overview = ref({
  totalTasks: 0,
  completedTasks: 0,
  pendingTasks: 0,
  overdueTasks: 0,
  completionRate: 0,
  totalRecords: 0,
  satisfiedRecords: 0,
  satisfactionRate: 0,
  pendingRectifications: 0,
  completedRectifications: 0,
});

const trendDays = ref(7);
const completionTrendRef = ref(null);
const satisfactionDistRef = ref(null);
const scoreBreakdownRef = ref(null);
const deptSatisfactionRef = ref(null);
const rectificationRef = ref(null);

const recentCases = ref([]);
const pendingRectifications = ref([]);
const casesLoading = ref(false);
const rectLoading = ref(false);

let completionTrendChart = null;
let satisfactionDistChart = null;
let scoreBreakdownChart = null;
let deptSatisfactionChart = null;
let rectificationChart = null;

async function fetchOverview() {
  try {
    const res = await request.get("/statistics/overview");
    overview.value = res.data;
  } catch (err) {
    console.error(err);
  }
}

async function fetchCompletionTrend() {
  try {
    const res = await request.get("/statistics/completion-trend", {
      params: { days: trendDays.value },
    });
    await nextTick();
    if (!completionTrendChart && completionTrendRef.value) {
      completionTrendChart = echarts.init(completionTrendRef.value);
    }
    if (completionTrendChart) {
      const data = res.data;
      completionTrendChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "cross" },
        },
        legend: {
          data: ["累计任务", "已完成", "完成率"],
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "3%",
          containLabel: true,
        },
        xAxis: {
          type: "category",
          boundaryGap: false,
          data: data.map((d) => d.date.substring(5)),
        },
        yAxis: [
          {
            type: "value",
            name: "数量",
          },
          {
            type: "value",
            name: "完成率(%)",
            min: 0,
            max: 100,
          },
        ],
        series: [
          {
            name: "累计任务",
            type: "line",
            data: data.map((d) => d.total),
            smooth: true,
            areaStyle: { opacity: 0.1 },
          },
          {
            name: "已完成",
            type: "line",
            data: data.map((d) => d.completed),
            smooth: true,
            areaStyle: { opacity: 0.1 },
          },
          {
            name: "完成率",
            type: "line",
            yAxisIndex: 1,
            data: data.map((d) => parseFloat(d.rate)),
            smooth: true,
            lineStyle: { type: "dashed" },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchSatisfactionDist() {
  try {
    const res = await request.get("/statistics/satisfaction-distribution");
    await nextTick();
    if (!satisfactionDistChart && satisfactionDistRef.value) {
      satisfactionDistChart = echarts.init(satisfactionDistRef.value);
    }
    if (satisfactionDistChart) {
      satisfactionDistChart.setOption({
        tooltip: {
          trigger: "item",
          formatter: "{b}: {c} ({d}%)",
        },
        legend: {
          orient: "vertical",
          right: "5%",
          top: "center",
        },
        series: [
          {
            type: "pie",
            radius: ["40%", "70%"],
            center: ["40%", "50%"],
            avoidLabelOverlap: false,
            itemStyle: {
              borderRadius: 10,
              borderColor: "#fff",
              borderWidth: 2,
            },
            label: {
              show: false,
            },
            data: res.data.map((item, index) => ({
              ...item,
              itemStyle: {
                color: ["#67c23a", "#85ce61", "#e6a23c", "#f56c6c", "#d9001b"][
                  index
                ],
              },
            })),
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchScoreBreakdown() {
  try {
    const res = await request.get("/statistics/score-breakdown");
    await nextTick();
    if (!scoreBreakdownChart && scoreBreakdownRef.value) {
      scoreBreakdownChart = echarts.init(scoreBreakdownRef.value);
    }
    if (scoreBreakdownChart) {
      scoreBreakdownChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: "{b}: {c} 分",
        },
        radar: {
          indicator: res.data.map((d) => ({ name: d.name, max: 5 })),
          radius: "70%",
        },
        series: [
          {
            type: "radar",
            data: [
              {
                value: res.data.map((d) => d.value),
                name: "平均评分",
                areaStyle: { opacity: 0.3 },
                lineStyle: { width: 2 },
                itemStyle: { color: "#409eff" },
              },
            ],
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchDeptSatisfaction() {
  try {
    const res = await request.get("/statistics/department-satisfaction");
    await nextTick();
    if (!deptSatisfactionChart && deptSatisfactionRef.value) {
      deptSatisfactionChart = echarts.init(deptSatisfactionRef.value);
    }
    if (deptSatisfactionChart) {
      const data = res.data.slice(0, 8);
      deptSatisfactionChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: "{b}<br/>满意度: {c}%",
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "3%",
          containLabel: true,
        },
        xAxis: {
          type: "value",
          max: 100,
          axisLabel: { formatter: "{value}%" },
        },
        yAxis: {
          type: "category",
          data: data.map((d) => d.department),
        },
        series: [
          {
            type: "bar",
            data: data.map((d) => ({
              value: parseFloat(d.satisfaction_rate),
              itemStyle: {
                color:
                  d.satisfaction_rate >= 90
                    ? "#67c23a"
                    : d.satisfaction_rate >= 70
                      ? "#e6a23c"
                      : "#f56c6c",
              },
            })),
            label: {
              show: true,
              position: "right",
              formatter: "{c}%",
            },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchRectificationProgress() {
  try {
    const res = await request.get("/statistics/rectification-progress");
    await nextTick();
    if (!rectificationChart && rectificationRef.value) {
      rectificationChart = echarts.init(rectificationRef.value);
    }
    if (rectificationChart) {
      const data = res.data.slice(0, 6);
      rectificationChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
        },
        legend: {
          data: ["已完成", "处理中", "待处理"],
          bottom: 0,
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "15%",
          containLabel: true,
        },
        xAxis: {
          type: "category",
          data: data.map((d) =>
            d.department.length > 4
              ? d.department.substring(0, 4) + "..."
              : d.department,
          ),
        },
        yAxis: {
          type: "value",
        },
        series: [
          {
            name: "已完成",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.completed_count),
            itemStyle: { color: "#67c23a" },
          },
          {
            name: "处理中",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.processing_count),
            itemStyle: { color: "#409eff" },
          },
          {
            name: "待处理",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.pending_count),
            itemStyle: { color: "#e6a23c" },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchRecentCases() {
  casesLoading.value = true;
  try {
    const res = await request.get("/statistics/good-cases", {
      params: { pageSize: 5 },
    });
    recentCases.value = res.data.list;
  } catch (err) {
    console.error(err);
  } finally {
    casesLoading.value = false;
  }
}

async function fetchPendingRectifications() {
  rectLoading.value = true;
  try {
    const res = await request.get("/rectifications", {
      params: { status: "pending", pageSize: 5 },
    });
    pendingRectifications.value = res.data.list;
  } catch (err) {
    console.error(err);
  } finally {
    rectLoading.value = false;
  }
}

function formatDate(date) {
  return date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-";
}

function isOverdue(date) {
  return date && dayjs().isAfter(date);
}

function initCharts() {
  fetchCompletionTrend();
  fetchSatisfactionDist();
  fetchScoreBreakdown();
  fetchDeptSatisfaction();
  fetchRectificationProgress();
}

watch(trendDays, () => {
  fetchCompletionTrend();
});

onMounted(() => {
  fetchOverview();
  initCharts();
  fetchRecentCases();
  fetchPendingRectifications();

  window.addEventListener("resize", () => {
    completionTrendChart?.resize();
    satisfactionDistChart?.resize();
    scoreBreakdownChart?.resize();
    deptSatisfactionChart?.resize();
    rectificationChart?.resize();
  });
});
</script>

<style scoped>
.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.chart {
  width: 100%;
}
</style>
