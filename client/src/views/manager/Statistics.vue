<template>
  <div class="page-container">
    <el-row :gutter="24" class="mb-24">
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">办事效率偏低事项类型</h3>
            <el-button
              type="primary"
              link
              @click="openRectFromType('efficiency')"
            >
              发起整改
            </el-button>
          </div>
          <div ref="lowEfficiencyRef" class="chart" style="height: 350px"></div>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">服务态度待改进部门</h3>
            <el-button
              type="primary"
              link
              @click="openRectFromType('attitude')"
            >
              发起整改
            </el-button>
          </div>
          <div ref="lowAttitudeRef" class="chart" style="height: 350px"></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24" class="mb-24">
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">共性问题关键词排行</h3>
          </div>
          <el-table :data="commonProblems" v-loading="problemsLoading">
            <el-table-column prop="keyword" label="关键词" width="120">
              <template #default="{ row }">
                <el-tag type="danger" effect="dark">{{ row.keyword }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="count" label="出现次数" width="100">
              <template #default="{ row }">
                <el-badge :value="row.count" class="item" :max="999" />
              </template>
            </el-table-column>
            <el-table-column prop="relatedTypes" label="相关事项类型">
              <template #default="{ row }">
                <el-tag
                  v-for="(type, index) in row.relatedTypes"
                  :key="index"
                  size="small"
                  style="margin-right: 4px"
                >
                  {{ type }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="relatedDepts" label="相关部门" width="200">
              <template #default="{ row }">
                <el-tag
                  v-for="(dept, index) in row.relatedDepts"
                  :key="index"
                  size="small"
                  type="warning"
                  style="margin-right: 4px"
                >
                  {{ dept }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" align="center">
              <template #default="{ row }">
                <el-button
                  size="small"
                  type="primary"
                  link
                  @click="openRectFromKeyword(row)"
                >
                  发起整改
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">多轮回访满意度变化趋势</h3>
          </div>
          <div ref="multiCallbackRef" class="chart" style="height: 350px"></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24" class="mb-24">
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">事项类型满意度排行</h3>
          </div>
          <div
            ref="typeSatisfactionRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">回访员绩效构成分析</h3>
          </div>
          <div
            ref="performanceBreakdownRef"
            class="chart"
            style="height: 300px"
          ></div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">近期不满意反馈</h3>
          </div>
          <el-table
            :data="recentUnsatisfied"
            v-loading="unsatisfiedLoading"
            size="small"
          >
            <el-table-column prop="matter_no" label="诉求编号" width="140" />
            <el-table-column
              prop="title"
              label="诉求标题"
              show-overflow-tooltip
            />
            <el-table-column
              prop="total_score"
              label="总分"
              width="80"
              align="center"
            >
              <template #default="{ row }">
                <el-tag type="danger" size="small"
                  >{{ row.total_score }}分</el-tag
                >
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="24" class="mb-24">
      <el-col :span="24">
        <div class="card">
          <div class="flex-between mb-16">
            <h3 class="card-title">回访员绩效综合排行榜</h3>
            <el-radio-group v-model="rankingPeriod" size="small">
              <el-radio-button label="all">全部</el-radio-button>
              <el-radio-button label="month">本月</el-radio-button>
              <el-radio-button label="week">本周</el-radio-button>
            </el-radio-group>
          </div>
          <el-table
            :data="performanceRanking"
            v-loading="rankingLoading"
            size="small"
          >
            <el-table-column label="排名" width="80" align="center">
              <template #default="{ row }">
                <el-tag
                  v-if="row.rank === 1"
                  type="warning"
                  effect="dark"
                  size="large"
                >
                  🥇 第{{ row.rank }}名
                </el-tag>
                <el-tag
                  v-else-if="row.rank === 2"
                  type="info"
                  effect="dark"
                  size="large"
                >
                  🥈 第{{ row.rank }}名
                </el-tag>
                <el-tag
                  v-else-if="row.rank === 3"
                  type="danger"
                  effect="dark"
                  size="large"
                >
                  🥉 第{{ row.rank }}名
                </el-tag>
                <el-tag v-else type="info" size="small">
                  第{{ row.rank }}名
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="name" label="回访员" width="120" />
            <el-table-column
              prop="performance_score"
              label="综合绩效分"
              width="120"
              align="center"
            >
              <template #default="{ row }">
                <span
                  class="font-bold"
                  :class="
                    row.performance_score >= 80
                      ? 'text-success'
                      : row.performance_score >= 60
                        ? 'text-primary'
                        : 'text-danger'
                  "
                >
                  {{ row.performance_score }}
                </span>
              </template>
            </el-table-column>
            <el-table-column
              prop="total_count"
              label="完成回访量"
              width="110"
              align="center"
            />
            <el-table-column label="按时完成率" width="130" align="center">
              <template #default="{ row }">
                <el-progress
                  :percentage="parseFloat(row.on_time_rate)"
                  :stroke-width="10"
                  :color="
                    row.on_time_rate >= 90
                      ? '#67c23a'
                      : row.on_time_rate >= 70
                        ? '#e6a23c'
                        : '#f56c6c'
                  "
                />
              </template>
            </el-table-column>
            <el-table-column label="满意度" width="130" align="center">
              <template #default="{ row }">
                <el-progress
                  :percentage="parseFloat(row.satisfaction_rate)"
                  :stroke-width="10"
                  :color="
                    row.satisfaction_rate >= 80
                      ? '#67c23a'
                      : row.satisfaction_rate >= 60
                        ? '#e6a23c'
                        : '#f56c6c'
                  "
                />
              </template>
            </el-table-column>
            <el-table-column
              prop="avg_score"
              label="平均评分"
              width="100"
              align="center"
            >
              <template #default="{ row }">
                <span
                  :class="
                    row.avg_score >= 12
                      ? 'text-success'
                      : row.avg_score >= 9
                        ? 'text-warning'
                        : 'text-danger'
                  "
                >
                  {{ row.avg_score }}
                </span>
              </template>
            </el-table-column>
            <el-table-column
              prop="followup_count"
              label="二次回访量"
              width="100"
              align="center"
            />
            <el-table-column
              prop="pending_count"
              label="待办任务"
              width="90"
              align="center"
            >
              <template #default="{ row }">
                <el-tag
                  :type="
                    row.pending_count >= 10
                      ? 'danger'
                      : row.pending_count >= 5
                        ? 'warning'
                        : 'info'
                  "
                  size="small"
                >
                  {{ row.pending_count }}件
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, watch } from "vue";
import * as echarts from "echarts";
import request from "@/utils/request";

const lowEfficiencyRef = ref(null);
const lowAttitudeRef = ref(null);
const multiCallbackRef = ref(null);
const typeSatisfactionRef = ref(null);
const performanceBreakdownRef = ref(null);

const rankingPeriod = ref("all");
const commonProblems = ref([]);
const interviewerStats = ref([]);
const performanceRanking = ref([]);
const recentUnsatisfied = ref([]);
const lowEfficiencyData = ref([]);
const lowAttitudeData = ref([]);

const problemsLoading = ref(false);
const interviewerLoading = ref(false);
const rankingLoading = ref(false);
const unsatisfiedLoading = ref(false);

let lowEfficiencyChart = null;
let lowAttitudeChart = null;
let multiCallbackChart = null;
let typeSatisfactionChart = null;
let performanceBreakdownChart = null;

async function fetchLowEfficiency() {
  try {
    const res = await request.get("/statistics/common-problems");
    lowEfficiencyData.value = res.data.lowEfficiency;
    const data = res.data.lowEfficiency.slice(0, 10);

    await nextTick();
    if (!lowEfficiencyChart && lowEfficiencyRef.value) {
      lowEfficiencyChart = echarts.init(lowEfficiencyRef.value);
    }
    if (lowEfficiencyChart) {
      lowEfficiencyChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "3%",
          containLabel: true,
        },
        xAxis: {
          type: "value",
          max: 5,
          axisLabel: { formatter: "{value} 分" },
        },
        yAxis: {
          type: "category",
          data: data.map((d) =>
            d.type.length > 6 ? d.type.substring(0, 6) + "..." : d.type,
          ),
        },
        series: [
          {
            type: "bar",
            data: data.map((d) => ({
              value: d.avg_score,
              itemStyle: {
                color:
                  d.avg_score >= 4
                    ? "#67c23a"
                    : d.avg_score >= 3
                      ? "#e6a23c"
                      : "#f56c6c",
              },
            })),
            label: {
              show: true,
              position: "right",
              formatter: "{c} 分",
            },
            barWidth: "50%",
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchLowAttitude() {
  try {
    const res = await request.get("/statistics/common-problems");
    lowAttitudeData.value = res.data.lowAttitude;
    const data = res.data.lowAttitude.slice(0, 10);

    await nextTick();
    if (!lowAttitudeChart && lowAttitudeRef.value) {
      lowAttitudeChart = echarts.init(lowAttitudeRef.value);
    }
    if (lowAttitudeChart) {
      lowAttitudeChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "3%",
          containLabel: true,
        },
        xAxis: {
          type: "value",
          max: 5,
          axisLabel: { formatter: "{value} 分" },
        },
        yAxis: {
          type: "category",
          data: data.map((d) =>
            d.department.length > 6
              ? d.department.substring(0, 6) + "..."
              : d.department,
          ),
        },
        series: [
          {
            type: "bar",
            data: data.map((d) => ({
              value: d.avg_score,
              itemStyle: {
                color:
                  d.avg_score >= 4
                    ? "#67c23a"
                    : d.avg_score >= 3
                      ? "#e6a23c"
                      : "#f56c6c",
              },
            })),
            label: {
              show: true,
              position: "right",
              formatter: "{c} 分",
            },
            barWidth: "50%",
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchCommonProblems() {
  problemsLoading.value = true;
  try {
    const res = await request.get("/statistics/common-problems");
    commonProblems.value = res.data.commonProblems;
  } catch (err) {
    console.error(err);
  } finally {
    problemsLoading.value = false;
  }
}

async function fetchMultiCallbackTrend() {
  try {
    const res = await request.get("/statistics/multi-callback-trend");
    const data = res.data;

    await nextTick();
    if (!multiCallbackChart && multiCallbackRef.value) {
      multiCallbackChart = echarts.init(multiCallbackRef.value);
    }
    if (multiCallbackChart) {
      multiCallbackChart.setOption({
        tooltip: {
          trigger: "axis",
        },
        legend: {
          data: ["平均评分", "满意度(%)"],
        },
        grid: {
          left: "3%",
          right: "4%",
          bottom: "3%",
          containLabel: true,
        },
        xAxis: {
          type: "category",
          data: data.map((d) => `第${d.callback_round}轮`),
        },
        yAxis: [
          {
            type: "value",
            name: "评分",
            min: 0,
            max: 15,
          },
          {
            type: "value",
            name: "满意度(%)",
            min: 0,
            max: 100,
          },
        ],
        series: [
          {
            name: "平均评分",
            type: "bar",
            data: data.map((d) => d.avg_score),
            itemStyle: { color: "#409eff" },
            label: {
              show: true,
              position: "top",
              formatter: "{c}分",
            },
          },
          {
            name: "满意度(%)",
            type: "line",
            yAxisIndex: 1,
            data: data.map((d) => d.satisfaction_rate),
            smooth: true,
            itemStyle: { color: "#67c23a" },
            lineStyle: { width: 3 },
            areaStyle: { opacity: 0.1 },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchTypeSatisfaction() {
  try {
    const res = await request.get("/statistics/type-satisfaction");
    const data = res.data;

    await nextTick();
    if (!typeSatisfactionChart && typeSatisfactionRef.value) {
      typeSatisfactionChart = echarts.init(typeSatisfactionRef.value);
    }
    if (typeSatisfactionChart) {
      typeSatisfactionChart.setOption({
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
          data: data.map((d) =>
            d.type.length > 6 ? d.type.substring(0, 6) + "..." : d.type,
          ),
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

async function fetchInterviewerStats() {
  interviewerLoading.value = true;
  try {
    const res = await request.get("/statistics/interviewer-stats");
    interviewerStats.value = res.data;
  } catch (err) {
    console.error(err);
  } finally {
    interviewerLoading.value = false;
  }
}

async function fetchPerformanceRanking() {
  rankingLoading.value = true;
  try {
    const res = await request.get(
      "/statistics/interviewer-performance-ranking",
      {
        params: { period: rankingPeriod.value, limit: 20 },
      },
    );
    performanceRanking.value = res.data;
  } catch (err) {
    console.error(err);
  } finally {
    rankingLoading.value = false;
  }
}

async function fetchPerformanceBreakdown() {
  try {
    const res = await request.get("/statistics/interviewer-stats");
    const data = res.data.slice(0, 6);
    await nextTick();
    if (!performanceBreakdownChart && performanceBreakdownRef.value) {
      performanceBreakdownChart = echarts.init(performanceBreakdownRef.value);
    }
    if (performanceBreakdownChart) {
      performanceBreakdownChart.setOption({
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
        },
        legend: {
          data: ["负荷分", "数量分", "质量分", "跟进分"],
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
          max: 100,
        },
        series: [
          {
            name: "负荷分",
            type: "bar",
            stack: "total",
            data: data.map((d) => {
              const loadScore = Math.max(0, 100 - d.current_load * 10);
              return Math.round(loadScore * 0.2);
            }),
            itemStyle: { color: "#909399" },
          },
          {
            name: "数量分",
            type: "bar",
            stack: "total",
            data: data.map((d) => {
              const quantityScore = Math.min(100, d.total_count * 5);
              return Math.round(quantityScore * 0.3);
            }),
            itemStyle: { color: "#409eff" },
          },
          {
            name: "质量分",
            type: "bar",
            stack: "total",
            data: data.map((d) => {
              const qualityScore =
                d.satisfaction_rate * 0.4 +
                d.on_time_rate * 0.3 +
                (d.avg_score / 15) * 100 * 0.3;
              return Math.round(qualityScore * 0.35);
            }),
            itemStyle: { color: "#67c23a" },
          },
          {
            name: "跟进分",
            type: "bar",
            stack: "total",
            data: data.map((d) => {
              const followupScore =
                d.followup_count > 0 ? Math.min(100, d.followup_rate) : 100;
              return Math.round(followupScore * 0.15);
            }),
            itemStyle: { color: "#e6a23c" },
          },
        ],
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchRecentUnsatisfied() {
  unsatisfiedLoading.value = true;
  try {
    const res = await request.get("/callback-records/unsatisfied", {
      params: { pageSize: 8 },
    });
    recentUnsatisfied.value = res.data.list;
  } catch (err) {
    console.error(err);
  } finally {
    unsatisfiedLoading.value = false;
  }
}

async function openRectFromType(type) {
  let rectType, targetValue, targetDesc, title;

  if (type === "efficiency") {
    const top = lowEfficiencyData.value[0];
    if (!top) return;
    rectType = "matter_type";
    targetValue = top.type;
    targetDesc = `针对${top.type}类事项办事效率偏低的问题，平均效率评分${top.avg_score}分，涉及${top.count}个案例`;
    title = `${top.type}办事效率专项整改`;
  } else {
    const top = lowAttitudeData.value[0];
    if (!top) return;
    rectType = "department";
    targetValue = String(top.department);
    targetDesc = `针对${top.department}服务态度投诉较多的问题，平均态度评分${top.avg_score}分，涉及${top.count}个案例`;
    title = `${top.department}服务态度专项整治`;
  }

  localStorage.setItem(
    "presetRectForm",
    JSON.stringify({
      title,
      rectificationType: rectType,
      targetValue,
      targetDescription: targetDesc,
    }),
  );

  window.location.href = "/special-rectifications";
}

async function openRectFromKeyword(row) {
  const title = `关键词"${row.keyword}"专项整改`;
  const targetDesc = `针对反馈中频繁出现"${row.keyword}"的问题，涉及${row.count}个案例，相关事项类型：${row.relatedTypes.join("、")}，相关部门：${row.relatedDepts.join("、")}`;

  localStorage.setItem(
    "presetRectForm",
    JSON.stringify({
      title,
      rectificationType: "keyword",
      targetValue: row.keyword,
      targetDescription: targetDesc,
    }),
  );

  window.location.href = "/special-rectifications";
}

watch(rankingPeriod, () => {
  fetchPerformanceRanking();
});

onMounted(() => {
  fetchLowEfficiency();
  fetchLowAttitude();
  fetchCommonProblems();
  fetchMultiCallbackTrend();
  fetchTypeSatisfaction();
  fetchInterviewerStats();
  fetchPerformanceRanking();
  fetchPerformanceBreakdown();
  fetchRecentUnsatisfied();

  window.addEventListener("resize", () => {
    lowEfficiencyChart?.resize();
    lowAttitudeChart?.resize();
    multiCallbackChart?.resize();
    typeSatisfactionChart?.resize();
    performanceBreakdownChart?.resize();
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

.item {
  margin-top: 6px;
}
</style>
