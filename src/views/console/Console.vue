<template>
  <PageFrame>
    <PageHeader eyebrow="今日运营概览" title="经营工作台" :description="`${currentDate} · ${currentWeekday} · 租赁业务实时概览`">
      <template #actions><StatusBadge :tone="opsTodayCount > 0 ? 'warning' : 'success'">今日待办 {{ opsTodayCount || 0 }} 单</StatusBadge></template>
    </PageHeader>

    <section v-if="statsLoading" class="metric-band metric-band--loading workbench-glass" aria-label="经营指标加载中">
      <p class="cumulative-caption">当前累计，不受下方日历月份影响</p>
      <div class="forecast-metrics" data-metric-skeleton-region="primary" aria-hidden="true">
        <article v-for="index in 2" :key="index" class="primary-metric dashboard-skeleton" data-dashboard-skeleton />
      </div>
      <div class="finance-metrics" data-metric-skeleton-region="finance" aria-hidden="true">
        <div v-for="index in 4" :key="index" class="finance-metric dashboard-skeleton" data-dashboard-skeleton />
      </div>
      <div class="operations-metrics" data-metric-skeleton-region="operations" aria-hidden="true">
        <article v-for="index in 4" :key="index" class="dashboard-skeleton" data-dashboard-skeleton />
      </div>
    </section>
    <section v-else-if="statsError" class="context-state" data-dashboard-error="stats" role="alert">
      <div><strong>统计数据加载失败</strong><p>经营指标暂未返回，日历与订单仍可继续查看。</p></div>
      <el-button type="primary" plain @click="loadStats">重试指标</el-button>
    </section>
    <section v-else-if="statsEmpty" class="context-state context-state--empty" data-dashboard-empty="stats">
      <div><strong>经营指标暂不可用</strong><p>接口已响应，但关键口径不完整。可重试或前往设备档案继续处理。</p></div>
      <ActionGroup><el-button data-empty-retry type="primary" plain @click="loadStats">重新获取</el-button><el-button @click="navigate('/equipment/list')">查看设备档案</el-button></ActionGroup>
    </section>
    <section v-else class="metric-band workbench-glass" :class="{ 'metric-band--mine': stats.dataScope === 'mine' }" aria-label="经营指标">
      <p class="cumulative-caption">当前累计，不受下方日历月份影响</p>
      <div class="forecast-metrics" data-metric-region="primary">
        <article class="primary-metric workbench-liquid-card" :class="stats.estimatedOperatingProfit >= 0 ? 'metric-block--positive' : 'metric-block--negative'" data-dashboard-operating-metric>
          <div class="metric-heading"><span>{{ stats.dataScope === 'mine' ? '我的预计总利润' : '预计经营总利润' }}</span><StatusBadge tone="warning">{{ stats.dataScope === 'mine' ? '个人口径 · 含预计' : '含待结算预计' }}</StatusBadge></div>
          <strong data-financial-value="estimated-operating" :class="stats.estimatedOperatingProfit >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.estimatedOperatingProfit) }}</strong>
          <p>已实现经营利润 ＋ 待结算预计利润（全局已扣确认工资一次）</p>
          <div class="realized-comparison"><span>已实现经营利润</span><strong data-financial-value="operating" :class="stats.totalProfit >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.totalProfit) }}</strong></div>
          <p v-if="stats.dataScope === 'mine'">仅本人订单 / 流水，不扣全公司机器成本</p>
        </article>
        <article v-if="stats.dataScope !== 'mine'" class="primary-metric workbench-liquid-card" :class="stats.estimatedNetTotalProfit >= 0 ? 'metric-block--positive' : 'metric-block--net'" data-dashboard-primary-metric>
          <div class="metric-heading"><span>预计净总利润</span><StatusBadge tone="warning">全局口径 · 含预计</StatusBadge></div>
          <strong data-financial-value="estimated-net" :class="stats.estimatedNetTotalProfit >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.estimatedNetTotalProfit) }}</strong>
          <p>预计经营总利润 − 机器净成本</p>
          <div class="realized-comparison"><span>已实现净利润</span><strong data-financial-value="net-realized" :class="stats.netTotalProfit >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.netTotalProfit) }}</strong></div>
        </article>
      </div>
      <div class="finance-metrics" data-metric-region="finance">
        <div class="finance-metric workbench-liquid-card" :class="stats.totalRentalProfit >= 0 ? 'metric-block--positive' : 'metric-block--negative'" data-profit-detail="completed">
          <span>已结算租赁利润</span><strong data-financial-value="rental" :class="stats.totalRentalProfit >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.totalRentalProfit) }}</strong>
          <div class="rental-estimate"><span>租赁预计合计</span><strong data-financial-value="estimated-rental">¥{{ formatMoney(stats.estimatedRentalProfit) }}</strong></div>
        </div>
        <div class="finance-metric workbench-liquid-card" :class="stats.totalPendingSettlement < 0 ? 'metric-block--negative' : 'metric-block--pending'" data-profit-detail="pending">
          <span>待结算预计利润</span><strong data-financial-value="pending" :class="stats.totalPendingSettlement < 0 ? 'value-negative' : 'value-warning'">¥{{ formatMoney(stats.totalPendingSettlement) }}</strong>
          <small>全部已确认未完成订单，含未来租期</small>
        </div>
        <div class="finance-metric workbench-liquid-card" :class="stats.cfNetAll >= 0 ? 'metric-block--positive' : 'metric-block--negative'" data-profit-detail="cash">
          <span>订单外资金净额</span><strong data-financial-value="cash" :class="stats.cfNetAll >= 0 ? 'value-positive' : 'value-negative'">¥{{ formatMoney(stats.cfNetAll) }}</strong>
          <small>资金入账 − 出账，已计入经营利润</small>
          <router-link v-if="userStore.hasPermission('cash-flow:list')" to="/cash-flow/list?reportOnly=true">查看净额流水</router-link>
        </div>
        <button v-if="stats.dataScope !== 'mine'" type="button" class="finance-metric finance-metric--link metric-block--cost workbench-liquid-card" data-metric-link="cost" data-profit-detail="cost" @click="navigate('/equipment/list')">
          <span>机器净成本</span><strong data-financial-value="cost">¥{{ formatMoney(stats.totalEquipmentCost) }}</strong><small>购买成本减去售出回收金额</small><CaretRight aria-hidden="true" />
        </button>
      </div>
      <div class="profit-notes"><p>已结算按订单已完成统计；待结算为预计收益，不代表已到账。待确认、取消订单不计入。</p><p v-if="stats.totalBenefitIncome != null" data-dashboard-benefit>已结算利润含权益收入 ¥{{ formatMoney(stats.totalBenefitIncome) }} − 平台费 ¥{{ formatMoney(stats.totalBenefitPlatformFee) }} · 待核验 {{ stats.benefitPendingCount || 0 }} 笔</p></div>
      <div class="operations-metrics" data-metric-region="operations">
        <article data-metric-link="available"><button class="metric-block--operation workbench-liquid-card" type="button" @click="navigate({ path: '/equipment/list', query: { status: 'AVAILABLE' } })"><span>可用设备</span><strong>{{ stats.availableDevices || 0 }}</strong><small>台</small><CaretRight aria-hidden="true" /></button></article>
        <article data-metric-link="rented"><button class="metric-block--operation workbench-liquid-card" type="button" @click="navigate({ path: '/equipment/list', query: { status: 'RENTED' } })"><span>在租设备</span><strong>{{ stats.rentedDevices || 0 }}</strong><small>台</small><CaretRight aria-hidden="true" /></button></article>
        <article data-metric-link="pending"><button class="metric-block--operation workbench-liquid-card" type="button" @click="navigate({ path: '/order/list', query: { status: 'PENDING' } })"><span>待确认订单</span><strong>{{ stats.pendingOrders || 0 }}</strong><small>单</small><CaretRight aria-hidden="true" /></button></article>
        <article data-metric-link="today"><button class="metric-block--operation workbench-liquid-card" type="button" @click="navigate('/ops-plan')"><span>今日待办</span><strong>{{ opsTodayCount || 0 }}</strong><small>单</small><CaretRight aria-hidden="true" /></button></article>
      </div>
    </section>

    <SalaryAggregate v-if="!statsLoading && !statsError && !statsEmpty && stats.dataScope !== 'mine'" :data="stats" />
    <div class="dashboard-mobile-tabs" data-dashboard-mobile-tabs role="tablist" aria-label="工作台内容视图">
      <button v-for="tab in dashboardTabs" :key="tab.id" type="button" role="tab" :aria-selected="String(mobileDashboardTab === tab.id)" :class="{ 'is-active': mobileDashboardTab === tab.id }" :data-dashboard-tab="tab.id" @click="mobileDashboardTab = tab.id">{{ tab.label }}</button>
    </div>

    <div class="dashboard-work-area">
      <DataSurface class="calendar-surface" :class="{ 'mobile-panel-active': mobileDashboardTab === 'calendar' }" body-mode="flush" label="收入日历" data-dashboard-calendar>
        <template #header><div class="surface-heading"><div><p>月度收入与利润</p><h2>{{ calendarTitle }} 收入日历</h2></div><ActionGroup class="month-control workbench-glass"><el-button aria-label="上个月" text @click="changeCalendarMonth(-1)"><el-icon><CaretLeft /></el-icon></el-button><el-button aria-label="下个月" text @click="changeCalendarMonth(1)"><el-icon><CaretRight /></el-icon></el-button></ActionGroup></div></template>
        <div v-if="chartLoading" class="calendar-loading" data-dashboard-skeleton aria-label="收入日历加载中"><div class="dashboard-skeleton dashboard-skeleton--summary" /><div class="dashboard-skeleton dashboard-skeleton--calendar" /></div>
        <div v-else-if="chartError" class="context-state context-state--inside" data-dashboard-error="calendar" role="alert"><div><strong>图表数据加载失败</strong><p>可重试当前月份，不影响其他工作台数据。</p></div><el-button type="primary" plain @click="loadChartData">重试日历</el-button></div>
        <div v-else-if="chartEmpty" class="context-state context-state--inside context-state--empty" data-dashboard-empty="calendar"><div><strong>当前月份数据不完整</strong><p>接口已响应，但缺少日历序列或月度汇总。可重试，或使用上方按钮切换月份。</p></div><el-button data-empty-retry type="primary" plain @click="loadChartData">重新获取</el-button></div>
        <div v-else>
          <div v-if="chartMeta" class="calendar-summary workbench-glass" aria-label="月度收入与利润汇总">
            <section v-for="group in calendarSummaryGroups" :key="group.id" :class="['calendar-summary__group', `calendar-summary__group--${group.id}`, 'workbench-liquid-card']" :data-calendar-summary-group="group.id">
              <div v-for="item in group.items" :key="item.label" class="calendar-summary__item" data-calendar-summary-item>
                <span>{{ item.label }}</span><strong :class="item.tone">¥{{ formatMoney(item.value) }}</strong>
              </div>
            </section>
          </div>
          <div class="calendar-grid">
            <div v-for="day in weekdays" :key="day" class="calendar-weekday">{{ day }}</div>
            <div v-for="(day, index) in calendarDays" :key="index" class="calendar-day" :class="{ 'other-month': !day.isCurrentMonth, 'has-profit': day.profit > 0, 'has-pending': day.pending > 0, 'has-expense': day.expense > 0, 'is-mixed': day.typeCount > 1 }">
              <span class="day-number">{{ day.date }}</span><span v-if="day.profit > 0" class="day-entry day-entry--profit">+¥{{ day.profit }}</span><span v-if="day.pending > 0" class="day-entry day-entry--pending">¥{{ day.pending }}</span><span v-if="day.expense > 0" class="day-entry day-entry--expense">-¥{{ day.expense }}</span>
            </div>
          </div>
          <div class="calendar-legend" aria-label="日历图例"><StatusBadge tone="success">已结算</StatusBadge><StatusBadge tone="warning">待结算</StatusBadge><StatusBadge tone="danger">支出</StatusBadge></div>
        </div>
      </DataSurface>

      <DataSurface class="priority-surface" :class="{ 'mobile-panel-active': mobileDashboardTab === 'quick' }" body-mode="flush" title="快捷操作" label="快捷操作">
        <div class="quick-actions"><button v-for="action in quickActions" :key="action.name" type="button" :data-quick-action="action.name" @click="navigate(action.path)"><span class="quick-action__icon"><component :is="action.icon" aria-hidden="true" /></span><span><strong>{{ action.name }}</strong><small>{{ action.description }}</small></span><CaretRight aria-hidden="true" /></button></div>
      </DataSurface>
    </div>

    <DataSurface class="orders-surface" :class="{ 'mobile-panel-active': mobileDashboardTab === 'orders' }" body-mode="inset" label="最近订单">
      <template #header><div class="surface-heading"><div><p>最新业务进展</p><h2>最近订单</h2></div><el-button data-recent-orders-link type="primary" link @click="navigate('/order/list')">查看全部 <el-icon><CaretRight /></el-icon></el-button></div></template>
      <div v-if="ordersLoading" class="orders-loading" data-dashboard-skeleton aria-label="最近订单加载中"><div v-for="index in 5" :key="index" class="dashboard-skeleton dashboard-skeleton--row" /></div>
      <div v-else-if="ordersError" class="context-state context-state--inside" data-dashboard-error="orders" role="alert"><div><strong>订单数据加载失败</strong><p>最近订单暂不可见，可单独重试该区域。</p></div><el-button type="primary" plain @click="loadRecentOrders">重试订单</el-button></div>
      <div v-else-if="recentOrders.length === 0" class="empty-state" data-dashboard-empty="orders"><strong>暂无最近订单</strong><p>新订单创建后会显示在这里。</p><el-button type="primary" plain @click="navigate('/order/list')">前往订单管理</el-button></div>
      <template v-else>
        <div class="desktop-orders"><el-table :data="recentOrders" size="small" :max-height="tableMaxHeight"><el-table-column type="index" label="#" width="45" align="center" :index="orderIndex" /><el-table-column prop="orderNo" label="订单号" width="200" /><el-table-column prop="equipmentName" label="设备" min-width="150" /><el-table-column prop="customerName" label="客户" width="120" /><el-table-column prop="startDate" label="开始日期" width="110" /><el-table-column prop="endDate" label="结束日期" width="110" /><el-table-column prop="totalRentalFee" label="金额" width="120"><template #default="{ row }"><strong class="order-amount">¥{{ row.totalRentalFee }}</strong></template></el-table-column><el-table-column prop="status" label="状态" width="120" align="center"><template #default="{ row }"><StatusBadge :tone="getOrderStatusTone(row.status)" :color="getOrderStatusColor(row.status)">{{ getOrderStatusText(row.status) }}</StatusBadge></template></el-table-column></el-table></div>
        <div class="mobile-orders"><article v-for="order in recentOrders" :key="order.orderNo" :data-recent-order="order.orderNo"><header><strong>{{ order.orderNo }}</strong><StatusBadge :tone="getOrderStatusTone(order.status)" :color="getOrderStatusColor(order.status)">{{ getOrderStatusText(order.status) }}</StatusBadge></header><h3>{{ order.equipmentName }}</h3><dl><div><dt>客户</dt><dd>{{ order.customerName }}</dd></div><div><dt>租期</dt><dd>{{ order.startDate }} — {{ order.endDate }}</dd></div><div><dt>金额</dt><dd>¥{{ order.totalRentalFee }}</dd></div></dl></article></div>
      </template>
      <template #footer><div class="orders-footer"><span>共 {{ pageTotal }} 条</span><div class="mobile-page-sizes" aria-label="每页条数"><button v-for="size in [5, 10, 20, 50]" :key="size" type="button" :class="{ active: pageSize === size }" :data-order-page-size="size" @click="handlePageSizeChange(size)">{{ size }}</button></div><el-pagination v-model:current-page="pageCurrent" v-model:page-size="pageSize" :page-sizes="[5, 10, 20, 50]" :total="pageTotal" layout="sizes, prev, pager, next" size="small" background @current-change="handlePageChange" @size-change="handlePageSizeChange" /></div></template>
    </DataSurface>
  </PageFrame>
</template>

<script setup>
import SalaryAggregate from '@/components/SalaryAggregate.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { PhCalendarCheck as CalendarCheck, PhCamera as Camera, PhCaretLeft as CaretLeft, PhCaretRight as CaretRight, PhClipboardText as ClipboardText, PhWallet as Wallet } from '@phosphor-icons/vue'
import { getDashboardStats, getRevenueChartByDate, getRecentOrders } from '@/api/dashboard'
import { getOrderStatusColor, getOrderStatusText, getOrderStatusTone } from '@/constants/status'
import { useOpsPlanStore } from '@/store/opsPlan'
import { useUserStore } from '@/store/user'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

const router = useRouter()
const userStore = useUserStore()
const opsPlanStore = useOpsPlanStore()
const opsTodayCount = computed(() => opsPlanStore.todayCount)
const stats = ref({})
const chartData = ref([])
const chartMeta = ref(null)
const recentOrders = ref([])
const pageTotal = ref(0)
const pageCurrent = ref(1)
const pageSize = ref(5)
const statsLoading = ref(true)
const chartLoading = ref(true)
const ordersLoading = ref(true)
const statsError = ref(false)
const chartError = ref(false)
const ordersError = ref(false)
const statsEmpty = ref(false)
const chartEmpty = ref(false)
const mobileDashboardTab = ref('calendar')
const dashboardTabs = [
  { id: 'calendar', label: '收入日历' },
  { id: 'quick', label: '快捷操作' },
  { id: 'orders', label: '最近订单' }
]
const tableMaxHeight = computed(() => Math.min(pageSize.value, 5) * 40 + 44)
const calendarMonth = ref(new Date().getMonth() + 1)
const calendarYear = ref(new Date().getFullYear())
const now = new Date()
const currentDate = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const currentWeekday = weekdays[now.getDay()]
const quickActions = computed(() => [
  { icon: CalendarCheck, name: '运营计划', description: `今日待办 ${opsTodayCount.value || 0} 单`, path: '/ops-plan' },
  { icon: ClipboardText, name: '租赁订单', description: '订单查询与处理', path: '/order/list' },
  { icon: Camera, name: '设备管理', description: '档案、状态与分类', path: '/equipment/list' },
  { icon: Wallet, name: '资金流动', description: '收支与结算明细', path: '/cash-flow/list' }
])
const formatMoney = value => (!value && value !== 0) ? '0.000' : Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
const calendarTitle = computed(() => `${calendarYear.value}年${calendarMonth.value}月`)
const calendarSummaryGroups = computed(() => chartMeta.value ? [
  { id: 'current', items: [
    { label: '当月总收入', value: chartMeta.value.monthTotalRevenue, tone: 'value-positive' },
    { label: '当月净利润', value: chartMeta.value.monthTotalProfit, tone: chartMeta.value.monthTotalProfit >= 0 ? 'value-positive' : 'value-negative' }
  ] },
  { id: 'pending', items: [
    { label: '待结算收入', value: chartMeta.value.monthPendingRevenue, tone: 'value-warning' },
    { label: '待结算利润', value: chartMeta.value.monthPendingProfit, tone: 'value-warning' }
  ] },
  { id: 'forecast', items: [
    { label: '当月预计总收入', value: chartMeta.value.monthEstRevenue, tone: 'value-positive' },
    { label: '当月预计净利润', value: chartMeta.value.monthEstProfit, tone: chartMeta.value.monthEstProfit >= 0 ? 'value-positive' : 'value-negative' }
  ] }
] : [])
const calendarDays = computed(() => {
  const days = []
  const firstDay = new Date(calendarYear.value, calendarMonth.value - 1, 1)
  const lastDay = new Date(calendarYear.value, calendarMonth.value, 0)
  for (let index = 0; index < firstDay.getDay(); index += 1) { const date = new Date(calendarYear.value, calendarMonth.value - 1, -firstDay.getDay() + index + 1); days.push({ date: date.getDate(), isCurrentMonth: false, profit: 0, pending: 0, expense: 0, typeCount: 0 }) }
  for (let date = 1; date <= lastDay.getDate(); date += 1) { const dateString = `${calendarYear.value}-${String(calendarMonth.value).padStart(2, '0')}-${String(date).padStart(2, '0')}`; const entry = chartData.value.find(item => item.date === dateString); const profit = entry?.profit || 0; const pending = entry?.pending || 0; const expense = entry?.expense || 0; days.push({ date, isCurrentMonth: true, profit, pending, expense, typeCount: [profit, pending, expense].filter(value => value > 0).length }) }
  for (let date = 1; days.length < 42; date += 1) days.push({ date, isCurrentMonth: false, profit: 0, pending: 0, expense: 0, typeCount: 0 })
  return days
})
const navigate = destination => router.push(destination)
const orderIndex = index => (pageCurrent.value - 1) * pageSize.value + index + 1
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key)
const isFiniteAmount = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value))
const hasCompleteStats = data => {
  if (!data || !['all', 'mine'].includes(data.dataScope)) return false
  const required = ['netTotalProfit', 'totalProfit', 'totalRentalProfit', 'cfNetAll', 'totalPendingSettlement', 'estimatedRentalProfit', 'estimatedOperatingProfit', 'estimatedNetTotalProfit', 'availableDevices', 'rentedDevices', 'pendingOrders']
  if (data.dataScope !== 'mine') required.push('totalEquipmentCost')
  return required.every(key => hasOwn(data, key) && isFiniteAmount(data[key]))
}
const hasCompleteChart = data => {
  if (!data) return false
  const series = ['dates', 'profitValues', 'pendingValues', 'expenseValues']
  const summaries = ['monthTotalRevenue', 'monthTotalProfit', 'monthPendingRevenue', 'monthPendingProfit', 'monthEstRevenue', 'monthEstProfit']
  if (!series.every(key => Array.isArray(data[key])) || !summaries.every(key => hasOwn(data, key))) return false
  return series.slice(1).every(key => data[key].length === data.dates.length)
}
const loadStats = async () => { statsLoading.value = true; statsError.value = false; statsEmpty.value = false; try { const response = await getDashboardStats(); const data = response.data || {}; if (!hasCompleteStats(data)) { stats.value = {}; statsEmpty.value = true } else stats.value = data } catch (_) { statsError.value = true; ElMessage.warning('统计数据加载失败') } finally { statsLoading.value = false } }
const loadChartData = async () => {
  chartLoading.value = true; chartError.value = false; chartEmpty.value = false
  try { const startDate = `${calendarYear.value}-${String(calendarMonth.value).padStart(2, '0')}-01`; const endDate = `${calendarYear.value}-${String(calendarMonth.value).padStart(2, '0')}-${new Date(calendarYear.value, calendarMonth.value, 0).getDate()}`; const response = await getRevenueChartByDate(startDate, endDate); const data = response.data || {}; if (!hasCompleteChart(data)) { chartMeta.value = null; chartData.value = []; chartEmpty.value = true; return } const dates = data.dates; const profits = data.profitValues; const pending = data.pendingValues; const expenses = data.expenseValues; chartMeta.value = { monthTotalRevenue: data.monthTotalRevenue, monthTotalProfit: data.monthTotalProfit, monthPendingRevenue: data.monthPendingRevenue, monthPendingProfit: data.monthPendingProfit, monthEstRevenue: data.monthEstRevenue, monthEstProfit: data.monthEstProfit }; chartData.value = dates.map((date, index) => ({ date, profit: profits[index] || 0, pending: pending[index] || 0, expense: expenses[index] || 0 })) }
  catch (_) { chartError.value = true; ElMessage.warning('图表数据加载失败') } finally { chartLoading.value = false }
}
const loadRecentOrders = async () => { ordersLoading.value = true; ordersError.value = false; try { const response = await getRecentOrders(pageCurrent.value, pageSize.value); const data = response.data || {}; recentOrders.value = data.records || []; pageTotal.value = data.total || 0 } catch (_) { ordersError.value = true; ElMessage.warning('订单数据加载失败') } finally { ordersLoading.value = false } }
const changeCalendarMonth = delta => { calendarMonth.value += delta; if (calendarMonth.value > 12) { calendarMonth.value = 1; calendarYear.value += 1 } else if (calendarMonth.value < 1) { calendarMonth.value = 12; calendarYear.value -= 1 } loadChartData() }
const handlePageChange = page => { pageCurrent.value = page; loadRecentOrders() }
const handlePageSizeChange = size => { pageSize.value = size; pageCurrent.value = 1; loadRecentOrders() }
onMounted(async () => { void Promise.all([loadStats(), loadChartData(), loadRecentOrders()]); await Promise.resolve(userStore.refreshPermissions()); if (userStore.hasPermission('ops-plan:list')) opsPlanStore.refreshTodayCount() })
onMounted(() => window.addEventListener('rental-benefit-changed', loadStats))
onUnmounted(() => window.removeEventListener('rental-benefit-changed', loadStats))
</script>

<style scoped>
.metric-band {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
  overflow: hidden;
  padding: 12px;
  border: 1px solid var(--workbench-glass-border);
  border-radius: var(--workbench-panel-radius);
  background: var(--workbench-glass);
  box-shadow: 0 18px 46px rgba(18, 32, 61, .07), inset 0 1px 0 color-mix(in srgb, #fff 82%, transparent);
}
.primary-metric {
  min-width: 0;
  padding: 24px;
  border: 1px solid color-mix(in srgb, var(--workbench-glass-border) 78%, var(--workbench-divider));
  border-radius: var(--workbench-inner-radius);
  box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 78%, transparent), 0 8px 24px rgba(18, 32, 61, .045);
}
.cumulative-caption { grid-column: 1 / -1; margin: 0; padding: 4px 8px; color: var(--workbench-text-muted); font-size: 13px; }
.forecast-metrics { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.metric-band--mine .forecast-metrics { grid-template-columns: 1fr; }
.realized-comparison { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--workbench-divider); font-size: 13px; color: var(--workbench-text-muted); }
.realized-comparison strong { min-width: 0; font-size: 20px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.profit-notes { grid-column: 1 / -1; padding: 0 8px; color: var(--workbench-text-muted); font-size: 12px; line-height: 1.6; }
.profit-notes p { margin: 2px 0; }
.rental-estimate { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline; color: var(--workbench-text-muted); font-size: 12px; }
.finance-metric .rental-estimate strong { font-size: 15px; color: var(--workbench-text); }
/* 工作台数据块使用纯色语义分区；液态材质只保留模糊、边缘与内高光。 */
.metric-band .workbench-liquid-card,
.calendar-summary__group {
  background-color: var(--dashboard-solid-fill);
  background-image: none;
}
.metric-band .workbench-liquid-card::after,
.calendar-summary__group::after { display: none; }
.metric-block--net,
.metric-block--negative { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-danger) 9%, var(--workbench-surface)); }
.metric-block--positive { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-success) 9%, var(--workbench-surface)); }
.metric-block--pending { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-warning) 11%, var(--workbench-surface)); }
.metric-block--cost,
.metric-block--operation { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)); }
.metric-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; color: var(--workbench-text-muted); font-size: 14px; font-weight: 680; }
.primary-metric > strong { display: block; margin-top: 18px; font-size: clamp(28px, 2.7vw, 38px); line-height: 1.2; letter-spacing: -.035em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.primary-metric p { margin: 15px 0 0; color: var(--workbench-text-muted); font-size: 12px; }
.value-positive { color: var(--workbench-success); }
.value-warning { color: var(--workbench-warning); }
.value-negative { color: var(--workbench-danger); }
.finance-metrics { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.metric-band--mine .finance-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.finance-metric {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 8px;
  padding: 20px;
  border: 1px solid color-mix(in srgb, var(--workbench-glass-border) 78%, var(--workbench-divider));
  border-radius: var(--workbench-inner-radius);
  color: var(--workbench-text);
  box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 72%, transparent), 0 8px 22px rgba(18, 32, 61, .035);
  text-align: left;
  transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast);
}
.finance-metric > span { color: var(--workbench-text-muted); font-size: 13px; font-weight: 680; }
.finance-metric strong { font-size: clamp(19px, 1.5vw, 24px); letter-spacing: -.025em; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.finance-metric small { color: var(--workbench-text-muted); font-size: 12px; line-height: 1.5; }
.finance-metric svg { position: absolute; top: 18px; right: 14px; width: 14px; color: var(--workbench-primary); }
.finance-metric--link { cursor: pointer; }
.finance-metric--link:hover { background: color-mix(in srgb, var(--workbench-primary) 5%, transparent); }
.finance-metric--link:active { transform: scale(.98); }
.operations-metrics { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.operations-metrics article { min-width: 0; }
.operations-metrics button {
  width: 100%;
  height: 100%;
  min-height: 72px;
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: baseline;
  gap: 5px;
  padding: 14px 20px;
  border: 1px solid color-mix(in srgb, var(--workbench-glass-border) 78%, var(--workbench-divider));
  border-radius: var(--workbench-inner-radius);
  color: var(--workbench-text);
  box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 68%, transparent), 0 7px 20px rgba(18, 32, 61, .03);
  cursor: pointer;
  text-align: left;
  transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast);
}
.operations-metrics button:hover { background: color-mix(in srgb, var(--workbench-primary) 5%, transparent); }
.operations-metrics button:active { transform: scale(.98); }
.operations-metrics span { grid-column: 1 / -1; color: var(--workbench-text-muted); font-size: 11px; font-weight: 680; }
.operations-metrics strong { font-size: 23px; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.operations-metrics small { color: var(--workbench-text-muted); }
.operations-metrics svg { width: 14px; color: var(--workbench-primary); }
:global(html.dark) .metric-band { box-shadow: 0 14px 38px rgba(0, 0, 0, .2), inset 0 1px 0 rgba(255, 255, 255, .045); }

.dashboard-skeleton { min-height: 106px; border-radius: var(--workbench-inner-radius); background: linear-gradient(90deg, color-mix(in srgb, var(--workbench-divider) 30%, transparent), color-mix(in srgb, var(--workbench-surface-raised) 88%, transparent), color-mix(in srgb, var(--workbench-divider) 30%, transparent)); background-size: 200% 100%; animation: skeleton-shift 1.4s ease-in-out infinite; }
.metric-band--loading .primary-metric.dashboard-skeleton { min-height: 224px; }
.metric-band--loading .finance-metric.dashboard-skeleton { min-height: 100%; }
.metric-band--loading .operations-metrics .dashboard-skeleton { min-height: 76px; }
@keyframes skeleton-shift { from { background-position: 100% 0; } to { background-position: -100% 0; } }

.dashboard-mobile-tabs { display: none; }
.dashboard-work-area { display: grid; grid-template-columns: minmax(0, 2fr) minmax(270px, .72fr); gap: 20px; align-items: stretch; }
.calendar-surface, .priority-surface { height: 100%; }
.surface-heading { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.surface-heading p { margin: 0 0 4px; color: var(--workbench-text-muted); font-size: 11px; font-weight: 620; }
.surface-heading h2 { margin: 0; font-size: 17px; letter-spacing: -.025em; }
.month-control { gap: 2px; padding: 2px; border: 1px solid var(--workbench-glass-border); border-radius: 13px; }
.month-control :deep(.el-button) { width: 36px; min-height: 34px; margin: 0; padding: 0; border-radius: 10px !important; }
.calendar-loading, .orders-loading { display: grid; gap: 10px; padding: 18px; }
.dashboard-skeleton--summary { min-height: 72px; }
.dashboard-skeleton--calendar { min-height: 334px; }
.dashboard-skeleton--row { min-height: 56px; border-radius: 12px; }
.calendar-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 0 16px; padding: 12px; border: 1px solid var(--workbench-glass-border); border-radius: var(--workbench-inner-radius); background: var(--workbench-glass); box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 78%, transparent), 0 9px 28px rgba(18, 32, 61, .045); }
.calendar-summary__group { min-width: 0; display: grid; gap: 12px; padding: 13px 14px; border: 1px solid color-mix(in srgb, var(--workbench-glass-border) 72%, transparent); border-radius: 14px; box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 66%, transparent); }
.calendar-summary__group--current { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-primary) 9%, var(--workbench-surface)); }
.calendar-summary__group--pending { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-warning) 11%, var(--workbench-surface)); }
.calendar-summary__group--forecast { --dashboard-solid-fill: color-mix(in srgb, var(--workbench-success) 10%, var(--workbench-surface)); }
.calendar-summary__item { min-width: 0; text-align: center; }
.calendar-summary span { display: block; color: var(--workbench-text-muted); font-size: 10px; font-weight: 650; }
.calendar-summary strong { display: block; margin-top: 4px; overflow: hidden; font-size: 13px; letter-spacing: -.01em; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; padding: 10px 16px 14px; }
.calendar-weekday { min-height: 36px; display: grid; place-items: center; color: var(--workbench-text-muted); font-size: 10px; font-weight: 680; text-align: center; }
.calendar-day { min-width: 0; min-height: 60px; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px; padding: 7px 4px; border-radius: 11px; background: color-mix(in srgb, var(--workbench-surface-soft) 86%, var(--workbench-canvas)); text-align: center; box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 62%, transparent); }
.calendar-day.has-profit:not(.has-pending):not(.has-expense) { background: color-mix(in srgb, var(--workbench-success) 13%, var(--workbench-surface)); }
.calendar-day.has-pending:not(.has-profit):not(.has-expense) { background: color-mix(in srgb, var(--workbench-warning) 15%, var(--workbench-surface)); }
.calendar-day.has-expense:not(.has-profit):not(.has-pending) { background: color-mix(in srgb, var(--workbench-danger) 11%, var(--workbench-surface)); }
.calendar-day.is-mixed { background: color-mix(in srgb, var(--workbench-primary) 12%, var(--workbench-surface)); }
:global(html.dark) .calendar-day { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .035); }
.calendar-day.other-month { opacity: .34; }
.day-number { font-size: 10px; font-weight: 750; }
.day-entry { max-width: 100%; overflow: hidden; font-size: 9px; font-weight: 680; text-overflow: ellipsis; white-space: nowrap; }
.day-entry--profit { color: var(--workbench-success); }
.day-entry--pending { color: var(--workbench-warning); }
.day-entry--expense { color: var(--workbench-danger); }
.calendar-legend { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 16px; }
.quick-actions { display: grid; gap: 0; padding: 0; }
.quick-actions button { min-height: 76px; display: grid; grid-template-columns: 42px 1fr 17px; align-items: center; gap: 12px; padding: 14px 16px; border: 0; border-radius: 0; background: transparent; color: var(--workbench-text); cursor: pointer; text-align: left; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.quick-actions button + button { border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 66%, transparent); }
.quick-actions button:hover { background: color-mix(in srgb, var(--workbench-primary) 5%, transparent); }
.quick-actions button:active { transform: scale(.98); }
.quick-action__icon { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 14px; background: var(--workbench-primary-soft); color: var(--workbench-primary); }
.quick-action__icon svg { width: 21px; height: 21px; }
.quick-actions button > span:nth-child(2) { display: flex; flex-direction: column; gap: 4px; }
.quick-actions strong { font-size: 13px; }
.quick-actions small { color: var(--workbench-text-muted); font-size: 11px; }
.quick-actions button > svg { width: 15px; color: var(--workbench-primary); }
.context-state { min-height: 116px; display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 20px 22px; border: 1px solid color-mix(in srgb, var(--workbench-danger) 28%, var(--workbench-divider)); border-radius: var(--workbench-panel-radius); background: color-mix(in srgb, var(--workbench-danger) 5%, var(--workbench-surface)); box-shadow: var(--workbench-shadow-soft); }
.context-state--empty { border-color: color-mix(in srgb, var(--workbench-warning) 26%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-warning) 5%, var(--workbench-surface)); }
.context-state p, .empty-state p { margin: 5px 0 0; color: var(--workbench-text-muted); font-size: 12px; }
.context-state--inside { min-height: 280px; border: 0; border-radius: 0; box-shadow: none; }
.empty-state { min-height: 210px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; text-align: center; }
.empty-state .el-button { margin-top: 16px; }
.orders-footer { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--workbench-text-muted); font-size: 11px; }
.mobile-page-sizes { display: none; }
.order-amount { color: var(--workbench-success); }
.mobile-orders { display: none; }

@media (max-width: 767px) {
  .metric-band { grid-template-columns: 1fr; gap: 8px; padding: 8px; }
  .forecast-metrics { grid-template-columns: 1fr; gap: 8px; }
  .primary-metric { padding: 20px; }
  .metric-band--loading .primary-metric.dashboard-skeleton { min-height: 224px; }
  .finance-metrics { grid-column: auto; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .metric-band--mine .finance-metrics { grid-template-columns: 1fr; }
  .finance-metric { min-height: 82px; padding: 14px; }
  .metric-band--loading .finance-metric.dashboard-skeleton { min-height: 82px; }
  .operations-metrics { grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .operations-metrics button { min-height: 78px; padding: 12px 14px; }
  .dashboard-mobile-tabs { position: sticky; top: 70px; z-index: 22; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent); border-radius: 16px; background: color-mix(in srgb, var(--workbench-surface-raised) 96%, var(--workbench-canvas)); box-shadow: var(--workbench-shadow-soft); }
  .dashboard-mobile-tabs button { min-height: 42px; border: 0; border-radius: 12px; background: transparent; color: var(--workbench-text-muted); font-size: 12px; font-weight: 680; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast), box-shadow var(--workbench-motion-fast); }
  .dashboard-mobile-tabs button.is-active { background: var(--workbench-surface-raised); color: var(--workbench-primary); box-shadow: 0 5px 16px rgba(18, 32, 61, .08); }
  .dashboard-mobile-tabs button:active { transform: scale(.96); }
  .dashboard-work-area { grid-template-columns: 1fr; gap: 0; }
  .dashboard-work-area .calendar-surface:not(.mobile-panel-active),
  .dashboard-work-area .priority-surface:not(.mobile-panel-active),
  .orders-surface:not(.mobile-panel-active) { display: none; }
  .calendar-summary { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0 9px; padding: 8px; }
  .calendar-summary__group { gap: 11px; padding: 10px 5px; border-radius: 11px; }
  .calendar-summary span { font-size: 8px; }
  .calendar-summary strong { font-size: clamp(10px, 2.8vw, 12px); }
  .calendar-grid { gap: 4px; padding: 8px 9px 12px; }
  .calendar-weekday { font-size: 9px; }
  .calendar-day { min-height: 55px; padding: 5px 3px; border-radius: 9px; }
  .day-entry { font-size: 8px; letter-spacing: -.03em; }
  .calendar-legend { padding-inline: 12px; }
  .quick-actions { padding: 0; }
  .quick-actions button { min-height: 76px; }
  .desktop-orders { display: none; }
  .mobile-orders { display: grid; gap: 10px; padding: 10px; }
  .mobile-orders article { padding: 16px; border: 1px solid color-mix(in srgb, var(--workbench-divider) 70%, transparent); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface); box-shadow: 0 8px 24px rgba(18, 32, 61, .045); }
  .mobile-orders header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .mobile-orders header > strong { overflow: hidden; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
  .mobile-orders h3 { margin: 13px 0 10px; font-size: 15px; }
  .mobile-orders dl { display: grid; gap: 7px; margin: 0; }
  .mobile-orders dl > div { display: flex; justify-content: space-between; gap: 12px; font-size: 11px; }
  .mobile-orders dt { color: var(--workbench-text-muted); }
  .mobile-orders dd { margin: 0; text-align: right; }
  .orders-footer > .el-pagination { display: none; }
  .mobile-page-sizes { display: flex; gap: 5px; }
  .mobile-page-sizes button { width: 36px; min-height: 36px; border: 1px solid var(--workbench-divider); border-radius: 10px; background: var(--workbench-surface-raised); color: var(--workbench-text-muted); transition: background-color var(--workbench-motion-fast), border-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
  .mobile-page-sizes button.active { border-color: var(--workbench-primary-border); background: var(--workbench-primary-soft); color: var(--workbench-primary); }
  .mobile-page-sizes button:active { transform: scale(.96); }
  .context-state { align-items: stretch; flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) { .dashboard-skeleton { animation: none; } }
</style>
