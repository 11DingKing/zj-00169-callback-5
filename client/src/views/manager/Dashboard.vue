<template>
  <div class="page-container">
    <el-row :gutter="24" class="mb-24">
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-primary">
                {{ overview.totalTasks }}
              </div>
              <div class="stat-label">回访任务总数</div>
            </div>
            <el-icon :size="32" color="#409eff"><Document /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-success">
                {{ overview.completionRate }}%
              </div>
              <div class="stat-label">回访完成率</div>
            </div>
            <el-icon :size="32" color="#67c23a"><CircleCheck /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-warning">
                {{ overview.satisfactionRate }}%
              </div>
              <div class="stat-label">群众满意度</div>
            </div>
            <el-icon :size="32" color="#e6a23c"><Star /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-danger">
                {{ overview.overdueTasks }}
              </div>
              <div class="stat-label">超期未回访</div>
            </div>
            <el-icon :size="32" color="#f56c6c"><Warning /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value text-primary">
                {{ specialRectOverview.total || 0 }}
              </div>
              <div class="stat-label">专项整改总数</div>
            </div>
            <el-icon :size="32" color="#409eff"><Operation /></el-icon>
          </div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="stat-card">
          <div class="flex-between">
            <div>
              <div class="stat-value" style="color: #909399">
                {{ specialRectOverview.processing || 0 }}
              </div>
              <div class="stat-label">进行中整改</div>
            </div>
            <el-icon :size="32" color="#909399"><Clock /></el-icon>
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
      <el-col :span="16">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">回访员绩效综合排行</h3>
            <el-radio-group v-model="rankingPeriod" size="small">
              <el-radio-button label="all">全部</el-radio-button>
              <el-radio-button label="month">本月</el-radio-button>
              <el-radio-button label="week">本周</el-radio-button>
            </el-radio-group>
          </div>
          <div
            ref="performanceRankingRef"
            class="chart"
            style="height: 320px"
          ></div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">回访员工作负荷</h3>
            <el-button type="primary" link @click="$router.push('/tasks')"
              >派单中心</el-button
            >
          </div>
          <div ref="workloadRef" class="chart" style="height: 320px"></div>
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

    <el-row :gutter="24" class="mb-24">
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">专项整改进度</h3>
            <el-button
              type="primary"
              link
              @click="$router.push('/special-rectifications')"
              >查看全部</el-button
            >
          </div>
          <el-table
            :data="specialRectList"
            v-loading="specialRectLoading"
            size="small"
          >
            <el-table-column prop="project_no" label="项目编号" width="140" />
            <el-table-column
              prop="title"
              label="整改项目"
              show-overflow-tooltip
            />
            <el-table-column
              prop="department_name"
              label="责任部门"
              width="120"
            />
            <el-table-column label="整改进度" width="160">
              <template #default="{ row }">
                <el-progress
                  :percentage="row.current_progress || 0"
                  :stroke-width="12"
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
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag
                  :type="getSpecialRectStatusType(row.status)"
                  size="small"
                >
                  {{ getSpecialRectStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">专项整改满意度对比</h3>
          </div>
          <div ref="rectCompareRef" class="chart" style="height: 300px"></div>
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
import {
  Document,
  CircleCheck,
  Star,
  Warning,
  Operation,
  Clock,
} from "@element-plus/icons-vue";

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
const rankingPeriod = ref("all");
const completionTrendRef = ref(null);
const satisfactionDistRef = ref(null);
const scoreBreakdownRef = ref(null);
const deptSatisfactionRef = ref(null);
const rectificationRef = ref(null);
const performanceRankingRef = ref(null);
const workloadRef = ref(null);

const recentCases = ref([]);
const pendingRectifications = ref([]);
const casesLoading = ref(false);
const rectLoading = ref(false);

const specialRectOverview = ref({
  total: 0,
  pending: 0,
  processing: 0,
  reviewing: 0,
  completed: 0,
  escalated: 0,
  active_list: [],
});
const specialRectList = ref([]);
const specialRectLoading = ref(false);
const rectCompareRef = ref(null);
let rectCompareChart = null;

let completionTrendChart = null;
let satisfactionDistChart = null;
let scoreBreakdownChart = null;
let deptSatisfactionChart = null;
let rectificationChart = null;
let performanceRankingChart = null;
let workloadChart = null;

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

async function fetchSpecialRectOverview() {
  try {
    const res = await request.get("/statistics/special-rectification-overview");
    specialRectOverview.value = res.data;
    specialRectList.value = res.data.active_list || [];
  } catch (err) {
    console.error(err);
  }
}

async function fetchSpecialRectList() {
  specialRectLoading.value = true;
  try {
    const res = await request.get("/special-rectifications", {
      params: { pageSize: 5 },
    });
    specialRectList.value = res.data.list;
  } catch (err) {
    console.error(err);
  } finally {
    specialRectLoading.value = false;
  }
}

async function fetchRectCompareChart() {
  try {
    const res = await request.get("/special-rectifications", {
      params: { pageSize: 10 },
    });
    const list = res.data.list.filter(
      (item) => item.before_stats && item.before_stats.total_count > 0,
    );

    await nextTick();
    if (!rectCompareChart && rectCompareRef.value) {
      rectCompareChart = echarts.init(rectCompareRef.value);
    }
    if (rectCompareChart && list.length > 0) {
      rectCompareChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: function (params) {
            const name = params[0].name;
            let result = name + "<br/>";
            params.forEach((p) => {
              result += p.marker + p.seriesName + ": " + p.value + "%<br/>";
            });
            return result;
          },
        },
        legend: {
          data: ["整改前满意度", "整改后满意度"],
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
          data: list.map((d) =>
            d.title.length > 8 ? d.title.substring(0, 8) + "..." : d.title,
          ),
          axisLabel: {
            interval: 0,
            rotate: 30,
          },
        },
        yAxis: {
          type: "value",
          min: 0,
          max: 100,
          axisLabel: { formatter: "{value}%" },
        },
        series: [
          {
            name: "整改前满意度",
            type: "bar",
            data: list.map((d) =>
              parseFloat(d.before_stats?.satisfaction_rate || 0),
            ),
            itemStyle: { color: "#909399" },
            label: {
              show: true,
              position: "top",
              formatter: "{c}%",
            },
          },
          {
            name: "整改后满意度",
            type: "bar",
            data: list.map((d) =>
              parseFloat(d.after_stats?.satisfaction_rate || 0),
            ),
            itemStyle: { color: "#67c23a" },
            label: {
              show: true,
              position: "top",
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

async function fetchPerformanceRanking() {
  try {
    const res = await request.get(
      "/statistics/interviewer-performance-ranking",
      {
        params: { period: rankingPeriod.value, limit: 10 },
      },
    );
    await nextTick();
    if (!performanceRankingChart && performanceRankingRef.value) {
      performanceRankingChart = echarts.init(performanceRankingRef.value);
    }
    if (performanceRankingChart) {
      const data = res.data;
      performanceRankingChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: function (params) {
            const item = data[params[0].dataIndex];
            let result = `
              <div style="font-weight: bold; margin-bottom: 4px">
                第${item.rank}名 - ${item.name}
              </div>
              <div>综合绩效分: ${item.performance_score}分</div>
              <div>完成回访: ${item.total_count}件</div>
              <div>按时完成率: ${item.on_time_rate}%</div>
              <div>满意度: ${item.satisfaction_rate}%</div>
              <div>二次回访: ${item.followup_count}件</div>
              <div>待处理: ${item.pending_count}件</div>
            `;
            return result;
          },
        },
        grid: {
          left: "3%",
          right: "8%",
          bottom: "3%",
          top: "10%",
          containLabel: true,
        },
        xAxis: {
          type: "value",
          max: 100,
          axisLabel: { formatter: "{value}分" },
        },
        yAxis: {
          type: "category",
          data: data.map((d) => `${d.rank}. ${d.name}`).reverse(),
          axisLabel: { interval: 0 },
        },
        series: [
          {
            type: "bar",
            data: data
              .map((d, index) => ({
                value: d.performance_score,
                itemStyle: {
                  color:
                    index === 0
                      ? "#ffd700"
                      : index === 1
                        ? "#c0c0c0"
                        : index === 2
                          ? "#cd7f32"
                          : d.performance_score >= 80
                            ? "#67c23a"
                            : d.performance_score >= 60
                              ? "#409eff"
                              : "#f56c6c",
                  borderRadius: [0, 4, 4, 0],
                },
              }))
              .reverse(),
            label: {
              show: true,
              position: "right",
              formatter: "{c}分",
            },
            barWidth: "60%",
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchWorkload() {
  try {
    const res = await request.get("/statistics/interviewer-workload");
    const data = res.data.list.slice(0, 8);
    await nextTick();
    if (!workloadChart && workloadRef.value) {
      workloadChart = echarts.init(workloadRef.value);
    }
    if (workloadChart) {
      workloadChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: function (params) {
            const item = data[params[0].dataIndex];
            let result = `
              <div style="font-weight: bold; margin-bottom: 4px">${item.name}</div>
              <div>总负荷: ${item.total_load}件</div>
              <div>待回访: ${item.status_assigned}件</div>
              <div>处理中: ${item.status_processing}件</div>
              <div>已超期: ${item.status_overdue}件</div>
              <div>整改中: ${item.status_rectifying}件</div>
            `;
            return result;
          },
        },
        legend: {
          data: ["待回访", "处理中", "已超期", "整改中"],
          bottom: 0,
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "18%",
          top: "5%",
          containLabel: true,
        },
        xAxis: {
          type: "category",
          data: data.map((d) => d.name),
          axisLabel: { interval: 0, rotate: 30 },
        },
        yAxis: {
          type: "value",
        },
        series: [
          {
            name: "待回访",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.status_assigned),
            itemStyle: { color: "#409eff" },
          },
          {
            name: "处理中",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.status_processing),
            itemStyle: { color: "#e6a23c" },
          },
          {
            name: "已超期",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.status_overdue),
            itemStyle: { color: "#f56c6c" },
          },
          {
            name: "整改中",
            type: "bar",
            stack: "total",
            data: data.map((d) => d.status_rectifying),
            itemStyle: { color: "#909399" },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

function getSpecialRectStatusType(status) {
  const map = {
    pending: "warning",
    processing: "primary",
    reviewing: "info",
    completed: "success",
    rejected: "danger",
    escalated: "danger",
  };
  return map[status] || "info";
}

function getSpecialRectStatusText(status) {
  const map = {
    pending: "待启动",
    processing: "整改中",
    reviewing: "审核中",
    completed: "已完成",
    rejected: "已退回",
    escalated: "已升级",
  };
  return map[status] || status;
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
  fetchRectCompareChart();
  fetchPerformanceRanking();
  fetchWorkload();
}

watch(trendDays, () => {
  fetchCompletionTrend();
});

watch(rankingPeriod, () => {
  fetchPerformanceRanking();
});

onMounted(() => {
  fetchOverview();
  initCharts();
  fetchRecentCases();
  fetchPendingRectifications();
  fetchSpecialRectOverview();
  fetchSpecialRectList();

  window.addEventListener("resize", () => {
    completionTrendChart?.resize();
    satisfactionDistChart?.resize();
    scoreBreakdownChart?.resize();
    deptSatisfactionChart?.resize();
    rectificationChart?.resize();
    rectCompareChart?.resize();
    performanceRankingChart?.resize();
    workloadChart?.resize();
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
