<template>
  <PageFrame class="monitor-page">
    <PageHeader title="运维监控" description="查看接口、任务、慢 SQL 与告警运行状态。" mobile-compact>
      <template #actions>
        <ActionGroup data-monitor-toolbar>
          <el-button @click="loadData">刷新</el-button>
          <el-button type="primary" @click="exportSnapshot('all')">导出快照CSV</el-button>
          <el-switch v-model="autoRefresh" active-text="自动刷新(30s)" />
        </ActionGroup>
      </template>
    </PageHeader>

    <section class="monitor-summary" aria-label="运维摘要" data-monitor-summary>
      <div class="monitor-sampling-time" data-monitor-sampling-time>
        <span>采样时间</span>
        <strong>{{ overview.samplingTime || '-' }}</strong>
      </div>
      <article class="stat-card stat-card--primary" data-monitor-metric="api-total">
        <p class="stat-label">接口总请求</p>
        <p class="stat-value">{{ (overview.summary && overview.summary.totalCalls) || 0 }}</p>
      </article>
      <article class="stat-card" data-monitor-metric="api-success">
        <p class="stat-label">接口成功率</p>
        <p class="stat-value">{{ formatRate(overview.summary && overview.summary.successRate) }}</p>
      </article>
      <article class="stat-card" data-monitor-metric="task-success">
        <p class="stat-label">任务成功率</p>
        <p class="stat-value">{{ formatRate(taskSuccessRate) }}</p>
      </article>
      <article class="stat-card stat-card--warning" data-monitor-metric="slow-sql">
        <p class="stat-label">慢SQL Top20</p>
        <p class="stat-value">{{ counters.slowSqlCount || 0 }}</p>
      </article>
      <article class="stat-card stat-card--danger" data-monitor-metric="alerts">
        <p class="stat-label">告警数</p>
        <p class="stat-value">{{ counters.alertCount || 0 }}</p>
      </article>
    </section>

    <nav class="monitor-tabs" aria-label="运维明细" data-monitor-tabs>
      <button v-for="item in monitorTabs" :key="item.id" type="button" :class="{ 'is-active': activePanel === item.id }" :aria-selected="activePanel === item.id" @click="activePanel = item.id">{{ item.label }}</button>
    </nav>

    <section v-show="!isMobile || activePanel === 'api'" class="panel" data-monitor-panel="api">
      <div class="panel-title">接口成功率 / 耗时 Top</div>
      <el-table :data="apiMetrics" stripe border v-loading="loading" class="monitor-api-table" data-mobile-card-opt-out>
        <el-table-column prop="api" label="接口路径" min-width="220" show-overflow-tooltip />
        <el-table-column prop="method" label="方法" width="100" align="center" />
        <el-table-column prop="totalCalls" label="总请求" width="90" align="center" />
        <el-table-column prop="successCalls" label="成功" width="90" align="center" />
        <el-table-column prop="failCalls" label="失败" width="90" align="center" />
        <el-table-column label="成功率" width="100" align="center">
          <template #default="{ row }">{{ formatRate(row.successRate) }}</template>
        </el-table-column>
        <el-table-column prop="avgLatencyMs" label="平均耗时(ms)" width="140" align="center" />
        <el-table-column prop="maxCostMs" label="最大耗时(ms)" width="140" align="center" />
        <el-table-column prop="lastCostMs" label="最近耗时(ms)" width="140" align="center" />
        <el-table-column label="最后命中" width="170" align="center">
          <template #default="{ row }">{{ formatTime(row.lastSeenAt) }}</template>
        </el-table-column>
      </el-table>
    </section>

    <section v-show="!isMobile || activePanel === 'task'" class="panel" data-monitor-panel="task">
      <div class="panel-title">后台任务执行</div>
      <el-table :data="taskMetrics" stripe border v-loading="loading" class="monitor-task-table" data-mobile-card-opt-out>
        <el-table-column prop="taskName" label="任务名" min-width="220" show-overflow-tooltip />
        <el-table-column prop="totalCalls" label="执行次数" width="110" align="center" />
        <el-table-column prop="successCalls" label="成功" width="90" align="center" />
        <el-table-column prop="failCalls" label="失败" width="90" align="center" />
        <el-table-column label="成功率" width="100" align="center">
          <template #default="{ row }">{{ formatRate(row.successRate) }}</template>
        </el-table-column>
        <el-table-column prop="avgLatencyMs" label="平均耗时(ms)" width="140" align="center" />
        <el-table-column prop="lastCostMs" label="上次耗时(ms)" width="140" align="center" />
        <el-table-column label="上次执行" width="170" align="center">
          <template #default="{ row }">{{ formatTime(row.lastRunAt) }}</template>
        </el-table-column>
        <el-table-column label="失败原因" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.lastMessage || '-' }}</template>
        </el-table-column>
      </el-table>
    </section>

    <section v-show="!isMobile || activePanel === 'slowSql'" class="panel" data-monitor-panel="slowSql">
      <div class="panel-title">慢SQL Top20</div>
      <el-table :data="slowSql" stripe border v-loading="loading" class="monitor-slow-sql-table" data-mobile-card-opt-out>
        <el-table-column prop="statementId" label="Statement ID" min-width="240" show-overflow-tooltip />
        <el-table-column prop="costMs" label="耗时(ms)" width="110" align="center" />
        <el-table-column prop="sql" label="SQL（Top20）" min-width="320" show-overflow-tooltip />
        <el-table-column label="时间" width="170" align="center">
          <template #default="{ row }">{{ formatTime(row.at) }}</template>
        </el-table-column>
      </el-table>
    </section>

    <section v-show="!isMobile || activePanel === 'alerts'" class="panel" data-monitor-panel="alerts">
      <div class="panel-title">告警</div>
      <el-table :data="alerts" stripe border v-loading="loading" class="monitor-alert-table" data-mobile-card-opt-out>
        <el-table-column prop="level" label="级别" width="90" align="center" />
        <el-table-column prop="source" label="来源" width="140" />
        <el-table-column prop="message" label="告警信息" min-width="320" show-overflow-tooltip />
        <el-table-column label="时间" width="170" align="center">
          <template #default="{ row }">{{ formatTime(row.at) }}</template>
        </el-table-column>
      </el-table>
    </section>
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getMonitorOverview } from '@/api/monitor'
import { exportMonitorSnapshot } from '@/api/monitor'
import { useBreakpoint } from '@/composables/useBreakpoint'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'

const loading = ref(false)
const autoRefresh = ref(true)
const { isMobile } = useBreakpoint()
const activePanel = ref('api')
const monitorTabs = Object.freeze([
  { id: 'api', label: '接口' },
  { id: 'task', label: '任务' },
  { id: 'slowSql', label: '慢 SQL' },
  { id: 'alerts', label: '告警' }
])
let timer = null

const overview = ref({})
const apiMetrics = ref([])
const taskMetrics = ref([])
const slowSql = ref([])
const alerts = ref([])
const counters = ref({
  apiCount: 0,
  taskCount: 0,
  slowSqlCount: 0,
  alertCount: 0
})

const taskSuccessRate = computed(() => {
  if (!taskMetrics.value.length) return 100
  let total = 0
  let success = 0
  for (const item of taskMetrics.value) {
    total += Number(item.totalCalls || 0)
    success += Number(item.successCalls || 0)
  }
  if (!total) return 100
  return ((success * 10000) / total / 100).toFixed(2)
})

const loadData = async () => {
  loading.value = true
  try {
    const res = await getMonitorOverview()
    const data = res.data || {}
    overview.value = data
    apiMetrics.value = data.apiMetrics || []
    taskMetrics.value = data.taskMetrics || []
    slowSql.value = data.slowSqlTop || []
    alerts.value = data.alerts || []
    counters.value = data.counters || counters.value
  } catch (e) {
    // ignore
  } finally {
    loading.value = false
  }
}

const formatRate = (value) => {
  if (value === undefined || value === null) return '0.00%'
  const num = typeof value === 'number' ? value : Number(value)
  if (Number.isNaN(num)) return '0.00%'
  return `${num.toFixed(2)}%`
}

const formatTime = (value) => {
  if (!value) return '-'
  const v = Number(value)
  if (!v && v !== 0) return '-'
  return new Date(v).toLocaleString()
}

const exportSnapshot = async (type) => {
  try {
    const res = await exportMonitorSnapshot({ type, format: 'csv' })
    const fileName = `monitor-snapshot-${type}-${Date.now()}.csv`
    const url = window.URL.createObjectURL(new Blob([res], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch (e) {
    ElMessage.error('导出失败')
  }
}

const startTimer = () => {
  stopTimer()
  if (!autoRefresh.value) return
  timer = window.setInterval(() => {
    loadData()
  }, 30000)
}

const stopTimer = () => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

onMounted(() => {
  loadData()
  startTimer()
})

onUnmounted(() => {
  stopTimer()
})

watch(autoRefresh, () => {
  startTimer()
})

</script>

<style scoped>
.monitor-summary { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
.monitor-sampling-time { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 38px; padding: 8px 12px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-control-radius); background: color-mix(in srgb, var(--workbench-surface-raised) 82%, transparent); color: var(--workbench-text-muted); font-size: 12px; }
.monitor-sampling-time strong { color: var(--workbench-text); font-size: 13px; font-variant-numeric: tabular-nums; }
.stat-card { min-width: 0; padding: 12px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface); }
.stat-card--primary { grid-column: span 1; }
.stat-card--warning { border-color: color-mix(in srgb, var(--workbench-warning) 32%, var(--workbench-divider)); }
.stat-card--danger { border-color: color-mix(in srgb, var(--workbench-danger) 32%, var(--workbench-divider)); }
.stat-label {
  margin: 0;
  color: #64748b;
  font-size: 13px;
}
.stat-value {
  margin: 10px 0 0;
  color: var(--workbench-text);
  font-size: 22px;
  font-weight: 700;
}
.panel {
  margin-top: 4px;
}
.panel-title {
  font-weight: 600;
  margin: 12px 0;
  color: var(--workbench-text);
}
.monitor-tabs { display: none; }

@media (max-width: 767px) {
  .monitor-page { gap: 12px; }
  .monitor-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .monitor-sampling-time { min-height: 36px; padding: 7px 10px; font-size: 11px; }
  .monitor-sampling-time strong { font-size: 12px; }
  .stat-card { min-height: 88px; padding: 12px; }
  .stat-card--primary { grid-column: 1 / -1; min-height: 74px; }
  .stat-label { font-size: 11px; }
  .stat-value { margin-top: 6px; font-size: 20px; }
  .monitor-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding: 4px; border: 1px solid var(--workbench-divider); border-radius: 12px; background: var(--workbench-surface-raised); }
  .monitor-tabs button { min-width: 0; min-height: 36px; padding: 6px 4px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--workbench-text-muted); font: inherit; font-size: 12px; font-weight: 680; white-space: nowrap; }
  .monitor-tabs button.is-active { border-color: color-mix(in srgb, var(--workbench-primary) 32%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-primary) 10%, var(--workbench-surface)); color: var(--workbench-primary); }
  .panel { min-width: 0; margin-top: 0; overflow: hidden; }
  .panel-title { margin: 2px 0 8px; font-size: 13px; }
  .panel :deep(.el-table) { min-width: 0; }
}
</style>
