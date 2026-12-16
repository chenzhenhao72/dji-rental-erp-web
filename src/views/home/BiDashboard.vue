<template>
  <PageFrame class="bi-page">
    <PageHeader title="经营分析" :description="`${attributionDesc}实线为已完成、虚线为进行中预计；待确认仅计意向。`" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button @click="refreshAnalytics" :loading="loading || overviewLoading">
            <el-icon><Refresh /></el-icon>刷新
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <section v-if="canViewOverview" class="panel overview-panel" data-bi-overview v-loading="overviewLoading">
      <div class="panel-head">
        <h4>累计经营总览</h4>
        <span class="panel-tip">当前累计，不受下方筛选影响</span>
      </div>
      <p v-if="overviewError" class="analytics-error" role="alert">{{ overviewError }}</p>
      <div v-else class="kpi-grid overview-grid">
        <div class="kpi-card">
          <div class="kpi-label">累计经营利润</div>
          <div class="kpi-value">{{ money(overview?.operatingProfit) }}</div>
          <div class="kpi-sub">已完成租赁利润 + 其他资金入账 − 出账 − 已确认工资（个人口径除外）</div>
          <div v-if="overview?.cashFlowNet != null" class="kpi-sub">
            订单外资金净额 {{ money(overview.cashFlowNet) }}
            <router-link v-if="userStore.hasPermission('cash-flow:list')" to="/cash-flow/list?reportOnly=true">查看净额流水</router-link>
          </div>
        </div>
        <div v-if="overview?.dataScope !== 'mine'" class="kpi-card">
          <div class="kpi-label">机器净成本</div>
          <div class="kpi-value">{{ canViewSaleAmounts ? money(overview?.machineNetCost) : '无权限查看' }}</div>
          <div class="kpi-sub">购买价 − 卖出回收；结算不影响金额</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">{{ overview?.dataScope === 'mine' ? '本人净收益' : '净总利润' }}</div>
          <div class="kpi-value" :class="{ good: Number(overview?.netTotalProfit) >= 0 }">
            {{ overview?.dataScope === 'mine' || canViewSaleAmounts ? money(overview?.netTotalProfit) : '无权限查看' }}
          </div>
          <div class="kpi-sub">{{ overview?.dataScope === 'mine' ? '本人经营汇总，不扣全公司机器成本' : '经营利润 − 机器净成本' }}</div>
        </div>
      </div>
    </section>

    <SalaryAggregate v-if="canViewOverview && overview?.dataScope !== 'mine'" :data="overview || {}" />
    <SalaryAggregate v-if="overview?.dataScope !== 'mine' && trend.salaryCostVisible === true" :data="trend" period />
    <div class="analysis-section-head"><h3>区间租赁分析</h3><span class="panel-tip">仅统计租赁业务；不分摊其他资金流水</span></div>
    <!-- 筛选 -->
    <div class="toolbar analytics-filter-panel" data-filter-variant="analytics">
      <div class="analytics-filter-field" data-filter-span="full">
        <el-radio-group v-model="preset" @change="applyPreset">
          <el-radio-button value="30d">近30天</el-radio-button>
          <el-radio-button value="90d">近90天</el-radio-button>
          <el-radio-button value="year">今年</el-radio-button>
          <el-radio-button value="12m">近12个月</el-radio-button>
        </el-radio-group>
      </div>
      <div class="analytics-filter-field analytics-filter-field--date" data-filter-span="full">
        <el-date-picker
          v-model="range"
          type="daterange"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          value-format="YYYY-MM-DD"
          @change="onRangeChange"
        />
      </div>
      <div class="analytics-filter-field" data-filter-span="half">
        <el-select v-model="granularity" @change="loadTrend">
          <el-option label="按日" value="day" />
          <el-option label="按月" value="month" />
          <el-option label="按年" value="year" />
        </el-select>
      </div>
      <div class="analytics-filter-field" data-filter-span="half">
        <el-tooltip placement="bottom">
          <template #content>
            按租期开始日：整笔算在开租那天，和日常对账一致<br/>
            按天摊分：跨月长租按天摊到每个月，月度趋势不被个别长单拉偏
          </template>
          <el-select v-model="attribution" @change="loadAll">
            <el-option label="按租期开始日" value="start" />
            <el-option label="按天摊分" value="accrual" />
          </el-select>
        </el-tooltip>
      </div>
      <div class="analytics-filter-field" data-filter-span="half">
        <el-select v-model="filters.categoryId" placeholder="全部机型" clearable @change="loadAll">
          <el-option v-for="c in options.categories" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </div>
      <div class="analytics-filter-field" data-filter-span="half">
        <el-select v-model="filters.platformName" placeholder="全部平台" clearable @change="loadAll">
          <el-option v-for="p in options.platforms" :key="p" :label="p" :value="p" />
        </el-select>
      </div>
      <div class="analytics-filter-field" data-filter-span="half">
        <el-select v-model="filters.promoterName" placeholder="全部推广员" clearable @change="loadAll">
          <el-option v-for="p in options.promoters" :key="p" :label="p" :value="p" />
        </el-select>
      </div>
      <div class="analytics-filter-actions" data-filter-span="half">
        <el-button
          class="analytics-filter-reset"
          data-analytics-filter-reset
          aria-label="重置经营分析筛选"
          title="重置经营分析筛选"
          @click="resetAnalyticsFilters"
        >
          <el-icon class="analytics-filter-reset__icon" aria-hidden="true"><RefreshLeft /></el-icon>
          <span class="analytics-filter-reset__label">重置</span>
        </el-button>
      </div>
    </div>

    <!-- 核心指标 -->
    <p v-if="periodError" class="analytics-error" role="alert">{{ periodError }}</p>
    <div v-else class="kpi-grid" data-bi-period-kpis v-loading="loading">
      <div v-for="kpi in kpis" :key="kpi.label" class="kpi-card">
        <div class="kpi-label">{{ kpi.label }}</div>
        <div class="kpi-value" :class="kpi.tone">{{ kpi.value }}</div>
        <div class="kpi-sub">{{ kpi.sub }}</div>
      </div>
    </div>

    <section v-if="!periodError" class="benefit-overview" data-bi-benefit-summary aria-label="权益收益分项">
      <span>随心换权益收入 <b>{{ money(trend.summary?.total?.benefitIncome) }}</b></span>
      <span>权益平台费 <b>{{ money(trend.summary?.total?.benefitPlatformFee) }}</b></span>
      <span>租赁＋权益合计 <b>{{ money(trend.summary?.total?.totalRevenue ?? trend.summary?.total?.gmv) }}</b></span>
      <span>待核验 {{ trend.summary?.total?.benefitPendingCount || 0 }} 笔 · {{ money(trend.summary?.total?.benefitPendingAmount) }}</span>
      <small>已完成权益 {{ money(trend.summary?.completed?.benefitIncome) }} · 进行中预计 {{ money(trend.summary?.inflight?.benefitIncome) }}；时间随主租赁单，待核验保留上次确认金额，不增加订单数或出租天数。</small>
    </section>
    <!-- 趋势 -->
    <div class="panel">
      <div class="panel-head">
        <h4>趋势</h4>
        <el-radio-group v-model="trendMetric" size="small">
          <el-radio-button value="gmv">GMV</el-radio-button>
          <el-radio-button value="profit">利润</el-radio-button>
          <el-radio-button value="benefitIncome">权益收入</el-radio-button>
          <el-radio-button value="totalRevenue">合计收入</el-radio-button>
          <el-radio-button value="orderCount">订单数</el-radio-button>
          <el-radio-button value="avgOrderValue">客单价</el-radio-button>
        </el-radio-group>
      </div>
      <EChart :option="trendOption" :loading="loading" height="340px" />
    </div>

    <div class="panel-row">
      <!-- 维度下钻 -->
      <div class="panel">
        <div class="panel-head">
          <h4>维度下钻</h4>
          <el-radio-group v-model="dimension" size="small" @change="loadBreakdown">
            <el-radio-button value="category">机型</el-radio-button>
            <el-radio-button value="equipment">单台设备</el-radio-button>
            <el-radio-button value="platform">平台</el-radio-button>
            <el-radio-button value="promoter">推广员</el-radio-button>
          </el-radio-group>
        </div>
        <EChart :option="breakdownOption" :loading="loading" :height="breakdownChartHeight" />
        <div class="analytics-table-shell analytics-table-shell--dimension">
          <el-table :data="breakdown" size="small" max-height="260" class="dim-table analytics-data-table" data-mobile-card-opt-out>
            <el-table-column
              prop="name"
              label="名称"
              :min-width="dimension === 'equipment' ? 260 : 220"
              class-name="analytics-breakdown-name-cell"
              :show-overflow-tooltip="false"
            >
              <template #default="{ row }">
                <span class="analytics-breakdown-name" :title="row.name">{{ row.name }}</span>
              </template>
            </el-table-column>
            <el-table-column label="已完成收入" width="115" align="right"><template #default="{ row }">{{ money(row.completed?.gmv) }}</template></el-table-column>
            <el-table-column label="已完成利润" width="115" align="right"><template #default="{ row }">{{ money(row.completed?.profit) }}</template></el-table-column>
            <el-table-column label="预计利润" width="115" align="right"><template #default="{ row }">{{ money(row.inflight?.profit) }}</template></el-table-column>
            <el-table-column prop="orderCount" label="单量" width="70" align="right" />
            <el-table-column label="客单价" width="100" align="right">
              <template #default="{ row }">{{ money(row.avgOrderValue) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 租期分布 -->
      <div class="panel">
        <div class="panel-head"><h4>租期分布</h4></div>
        <EChart :option="rentalOption" :loading="loading" height="320px" />
        <div class="mini-stats">
          <div><span>复购客户</span><b>{{ customer.repeatCustomerCount ?? 0 }}</b></div>
          <div><span>客户总数</span><b>{{ customer.customerCount ?? 0 }}</b></div>
          <div><span>复购率</span><b>{{ pct(customer.repeatRate) }}</b></div>
        </div>
      </div>
    </div>

    <!-- 设备收益与回本：累计指标与区间指标分组 -->
    <section class="panel" data-bi-devices v-loading="roiLoading">
      <div class="panel-head">
        <h4>设备收益与回本</h4>
        <div class="roi-filters">
          <el-select v-model="roiCategoryId" placeholder="全部分类" filterable clearable @change="loadRoi" data-bi-device-category-filter aria-label="设备分类">
            <el-option v-for="c in options.categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
          <el-select v-model="assetStatus" @change="loadRoi" data-bi-asset-filter aria-label="设备售出范围" style="width: 140px">
            <el-option label="全部设备" value="ALL" />
            <el-option label="未售出" value="UNSOLD" />
            <el-option label="已售出" value="SOLD" />
          </el-select>
        </div>
      </div>
      <el-alert v-if="roiError" :title="roiError" type="error" :closable="false" show-icon />
      <p class="panel-tip roi-scope-note">区间出租天数按日期去重、截至今天。<b>累计收益按全部可见历史计算，不受区间或渠道筛选影响</b>；预计收益与回本包含全部已确认未完结订单（含未来已确认），已实现值仅含已完成利润与卖出回收；预计达到100%不表示实际已回本。</p>
      <p v-if="!canViewSaleAmounts" class="panel-tip">卖出金额及成本、净收益、回本率需卖出管理权限。</p>
      <div v-if="useRoiCards" class="roi-mobile-list">
        <el-empty v-if="!roi.length" description="暂无匹配设备" :image-size="48" />
        <article v-for="row in roi" :key="row.equipmentId" class="roi-device-card" :data-bi-device-card="row.equipmentId">
          <div class="roi-card-head"><strong>{{ row.name }}</strong><el-tag size="small">{{ getEquipmentStatusText(row.status) }}</el-tag></div>
          <p class="roi-device-meta">{{ row.sn }} · {{ row.categoryName }}</p>
          <h5>所选区间</h5>
          <dl class="roi-card-metrics">
            <div><dt>正式订单</dt><dd>{{ row.orderCount }} 单</dd></div>
            <div><dt>出租 / 服役</dt><dd>{{ row.rentedDays }} / {{ row.serviceDays }} 天</dd></div>
            <div><dt>利用率</dt><dd>{{ pct(row.utilization) }}</dd></div>
            <div><dt>租赁收入（含预计）</dt><dd>{{ money(row.gmv) }}</dd></div>
          </dl>
          <h5>全历史收益</h5>
          <dl class="roi-card-metrics">
            <div><dt>已完成租赁利润</dt><dd>{{ money(row.lifetimeCompletedProfit ?? row.lifetimeProfit) }}</dd></div>
            <div><dt>未完结预计利润</dt><dd>{{ money(row.lifetimeInflightProfit) }}</dd></div>
            <template v-if="canViewSaleAmounts">
              <div><dt>购买价</dt><dd>{{ row.purchasePriceMissing ? '待补充购买价' : money(row.purchasePrice) }}</dd></div>
              <div><dt>卖出价</dt><dd>{{ row.status === 'SOLD' ? money(row.salePrice) : '—' }}</dd></div>
              <div><dt>机器净成本</dt><dd>{{ money(row.machineNetCost) }}</dd></div>
              <div><dt>预计净收益</dt><dd><strong class="roi-projected-value" data-bi-projected-net>{{ projectedMoney(row.lifetimeProjectedNetReturn) }}</strong><small class="roi-realized-value" data-bi-realized-net>已实现 {{ money(row.lifetimeNetReturn) }}</small></dd></div>
            </template>
          </dl>
          <dl v-if="canViewSaleAmounts" class="roi-card-metrics"><div><dt>累计 / 区间工资（已计入净收益）</dt><dd>{{ money(row.salaryAllocatedCost) }} / {{ money(row.periodSalaryCost) }}</dd></div><div><dt>已完成 / 预计净收益</dt><dd>{{ money(row.lifetimeNetReturn) }} / {{ money(row.lifetimeProjectedNetReturn) }}</dd></div><div><dt>预计回本率</dt><dd>{{ row.purchasePriceMissing ? '待补充购买价' : pct(row.projectedPaybackRate) }}</dd></div></dl>
          <div v-if="canViewSaleAmounts" class="roi-payback">
            <span>预计回本进度</span><b data-bi-projected-payback>{{ row.purchasePriceMissing ? '待补充购买价' : projectedPct(row.projectedPaybackRate) }}</b>
            <el-progress v-if="!row.purchasePriceMissing && row.projectedPaybackRate != null" :percentage="clampPct(row.projectedPaybackRate)" :show-text="false" :stroke-width="8" />
            <small class="roi-realized-value roi-realized-payback" data-bi-realized-payback>已实现回本 {{ projectedPct(row.paybackRate) }}</small>
          </div>
          <dl v-if="canViewSettlementDetails && row.status === 'SOLD'" class="roi-card-metrics roi-settlement">
            <div><dt>结算状态</dt><dd>{{ settlementText(row.settlementStatus) }}</dd></div>
            <div><dt>结算日期</dt><dd>{{ row.settlementDate || '—' }}</dd></div>
            <div class="roi-card-full"><dt>结算备注</dt><dd>{{ row.settlementNote || '—' }}</dd></div>
          </dl>
        </article>
      </div>
      <div v-else class="analytics-table-shell analytics-table-shell--roi">
        <table class="roi-table roi-compact-table" data-bi-roi-table aria-label="设备收益与回本">
          <colgroup>
            <col :style="{ width: canViewSaleAmounts ? '26%' : '40%' }" />
            <col :style="{ width: canViewSaleAmounts ? '12%' : '18%' }" />
            <col :style="{ width: canViewSaleAmounts ? '12%' : '18%' }" />
            <col v-if="canViewSaleAmounts" style="width: 14%" />
            <col :style="{ width: canViewSaleAmounts ? '16%' : '24%' }" />
            <col v-if="canViewSaleAmounts" style="width: 10%" />
            <col v-if="canViewSaleAmounts" style="width: 10%" />
          </colgroup>
          <thead>
            <tr class="roi-table-groups">
              <th rowspan="2" scope="col" class="roi-device-column">设备信息</th>
              <th colspan="2" scope="colgroup">所选区间 · 正式租赁</th>
              <th :colspan="canViewSaleAmounts ? 4 : 1" scope="colgroup">全部可见历史</th>
            </tr>
            <tr>
              <th scope="col">区间出租</th>
              <th scope="col">租赁收入<small>含预计</small></th>
              <th v-if="canViewSaleAmounts" scope="col">设备成本</th>
              <th scope="col">累计租赁利润</th>
              <th v-if="canViewSaleAmounts" scope="col">预计净收益</th>
              <th v-if="canViewSaleAmounts" scope="col">预计回本进度</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in roi" :key="row.equipmentId">
              <th scope="row" class="roi-device-column" :data-bi-device-identity="row.equipmentId">
                <strong class="roi-device-name">{{ row.name }}</strong>
                <span class="roi-device-sn">SN：{{ row.sn || '—' }}</span>
                <div class="roi-device-context"><span>{{ row.categoryName }}</span><el-tag size="small">{{ getEquipmentStatusText(row.status) }}</el-tag></div>
              </th>
              <td>
                <dl class="roi-cell-metrics">
                  <div><dt>订单</dt><dd>{{ row.orderCount }} 单</dd></div>
                  <div><dt>出租 / 服役</dt><dd>{{ row.rentedDays }} / {{ row.serviceDays }} 天</dd></div>
                  <div><dt>利用率</dt><dd>{{ pct(row.utilization) }}</dd></div>
                </dl>
              </td>
              <td class="roi-amount">{{ money(row.gmv) }}</td>
              <td v-if="canViewSaleAmounts">
                <dl class="roi-cell-metrics">
                  <div><dt>累计工资</dt><dd>{{ money(row.salaryAllocatedCost) }}</dd></div><div><dt>区间工资</dt><dd>{{ money(row.periodSalaryCost) }}</dd></div><div><dt>购买</dt><dd>{{ row.purchasePriceMissing ? '待补充购买价' : money(row.purchasePrice) }}</dd></div>
                  <div v-if="row.status === 'SOLD'"><dt>卖出</dt><dd>{{ money(row.salePrice) }}</dd></div>
                  <div><dt>净成本</dt><dd>{{ money(row.machineNetCost) }}</dd></div>
                </dl>
              </td>
              <td>
                <dl class="roi-cell-metrics">
                  <div><dt>已完成</dt><dd>{{ money(row.lifetimeCompletedProfit ?? row.lifetimeProfit) }}</dd></div>
                  <div><dt>未完结预计</dt><dd>{{ money(row.lifetimeInflightProfit) }}</dd></div>
                </dl>
              </td>
              <td v-if="canViewSaleAmounts" class="roi-amount" title="工资成本已由服务端计入净收益，原租赁利润保持独立"><strong class="roi-projected-value" data-bi-projected-net>{{ projectedMoney(row.lifetimeProjectedNetReturn) }}</strong><small class="roi-realized-value" data-bi-realized-net>已实现 {{ money(row.lifetimeNetReturn) }}</small></td>
              <td v-if="canViewSaleAmounts" class="roi-payback-cell">
                <strong class="roi-projected-value" data-bi-projected-payback>{{ row.purchasePriceMissing ? '待补充购买价' : projectedPct(row.projectedPaybackRate) }}</strong>
                <el-progress v-if="!row.purchasePriceMissing && row.projectedPaybackRate != null" :percentage="clampPct(row.projectedPaybackRate)" :show-text="false" :stroke-width="6" :status="Number(row.projectedPaybackRate) >= 100 ? 'success' : undefined" />
                <small class="roi-realized-value" data-bi-realized-payback>已实现回本 {{ projectedPct(row.paybackRate) }}</small>
              </td>
            </tr>
            <tr v-if="!roi.length"><td :colspan="canViewSaleAmounts ? 7 : 4"><el-empty description="暂无匹配设备" :image-size="48" /></td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </PageFrame>
</template>

<script setup>
import SalaryAggregate from '@/components/SalaryAggregate.vue'
import { ref, reactive, computed, onMounted } from 'vue'
import { Refresh, RefreshLeft } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { getEquipmentStatusText } from '@/constants/status'
import EChart from '@/components/EChart.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import {
  getBiTrend, getBiBreakdown, getBiEquipmentRoi,
  getBiRentalProfile, getBiCustomer, getBiFilterOptions, getBiOverview
} from '@/api/bi'

const loading = ref(false)
const userStore = useUserStore()
const { isMobile, width: viewportWidth } = useBreakpoint()
const useRoiCards = computed(() => isMobile.value || viewportWidth.value < 1200)
const canViewOverview = computed(() => userStore.permissions.includes('bi:view') && userStore.permissions.includes('dashboard:list'))
const canViewSaleAmounts = computed(() => userStore.permissions.includes('equipment:sell'))
const canViewSettlementDetails = computed(() => userStore.permissions.includes('equipment:settle'))
const overview = ref(null)
const overviewLoading = ref(false)
const overviewError = ref('')
const periodError = ref('')
const assetStatus = ref('UNSOLD')
const roiCategoryId = ref(null)
const roiLoading = ref(false)
const roiError = ref('')
let roiVersion = 0
let periodVersion = 0
let overviewVersion = 0
const preset = ref('30d')
const granularity = ref('day')
const attribution = ref('start')
const dimension = ref('category')
const trendMetric = ref('gmv')
const range = ref([])

const filters = reactive({ categoryId: null, platformName: null, promoterName: null })
const options = reactive({ categories: [], platforms: [], promoters: [] })
const trend = reactive({ buckets: [], completed: {}, inflight: {}, summary: {}, periodSalaryCost: null, salaryCostVisible: false })
const breakdown = ref([])
const roi = ref([])
const rental = ref([])
const customer = ref({})

const breakdownLabelLines = (name) => Math.max(1, Math.ceil([...String(name || '')].length / 12))
const breakdownChartHeight = computed(() => {
  const rows = breakdown.value.slice(0, 12)
  const labelHeight = rows.reduce((total, row) => total + Math.max(36, breakdownLabelLines(row.name) * 18 + 8), 0)
  return `${Math.max(320, labelHeight + 70)}px`
})

const fmtDate = (d) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 预设区间同时决定默认粒度：跨度大就按月，避免日线密到看不清 */
const applyPreset = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = type => Number(parts.find(p => p.type === type)?.value)
  const today = new Date(part('year'), part('month') - 1, part('day'))
  const end = new Date(today)
  const start = new Date(today)
  if (preset.value === '30d') { start.setDate(start.getDate() - 29); granularity.value = 'day' }
  else if (preset.value === '90d') { start.setDate(start.getDate() - 89); granularity.value = 'day' }
  else if (preset.value === 'year') { start.setMonth(0, 1); granularity.value = 'month' }
  else { start.setMonth(start.getMonth() - 11, 1); granularity.value = 'month' }
  range.value = [fmtDate(start), fmtDate(end)]
  loadAll()
}

const onRangeChange = () => { preset.value = ''; loadAll() }

const resetAnalyticsFilters = () => {
  preset.value = '30d'
  granularity.value = 'day'
  attribution.value = 'start'
  assetStatus.value = 'UNSOLD'
  roiCategoryId.value = null
  filters.categoryId = null
  filters.platformName = null
  filters.promoterName = null
  applyPreset()
}

const attributionDesc = computed(() => attribution.value === 'accrual'
  ? '金额按天摊到整条租期（跨月长租分摊到各月），'
  : '按租期开始日归属统计，')

const params = () => ({
  startDate: range.value?.[0],
  endDate: range.value?.[1],
  attribution: attribution.value,
  categoryId: filters.categoryId || undefined,
  platformName: filters.platformName || undefined,
  promoterName: filters.promoterName || undefined
})

const loadRoi = async () => {
  const version = ++roiVersion
  roiLoading.value = true
  roiError.value = ''
  try {
    const response = await getBiEquipmentRoi({ ...params(), categoryId: roiCategoryId.value || undefined, assetStatus: assetStatus.value })
    if (version === roiVersion) roi.value = response.data || []
  } catch {
    if (version !== roiVersion) return
    roi.value = []
    roiError.value = '设备收益加载失败，请刷新重试。'
  } finally {
    if (version === roiVersion) roiLoading.value = false
  }
}

const loadAll = async () => {
  loadRoi()
  const version = ++periodVersion
  const query = params()
  loading.value = true
  periodError.value = ''
  try {
    const [trendRes, breakdownRes, rentalRes, customerRes] = await Promise.all([
      getBiTrend({ ...query, granularity: granularity.value }),
      getBiBreakdown({ ...query, dimension: dimension.value }),
      getBiRentalProfile(query), getBiCustomer(query)
    ])
    if (version !== periodVersion) return
    Object.assign(trend, { periodSalaryCost: null, salaryCostVisible: false }, trendRes.data || {})
    breakdown.value = breakdownRes.data || []
    rental.value = rentalRes.data?.buckets || []
    customer.value = customerRes.data || {}
  } catch {
    if (version !== periodVersion) return
    periodError.value = '区间分析加载失败，请刷新重试。'
    Object.assign(trend, { buckets: [], completed: {}, inflight: {}, summary: {}, periodSalaryCost: null, salaryCostVisible: false })
    breakdown.value = []; rental.value = []; customer.value = {}
  } finally {
    if (version === periodVersion) loading.value = false
  }
}

const loadTrend = () => loadAll()
const loadBreakdown = () => loadAll()
const loadOverview = async () => {
  if (!canViewOverview.value) return
  const version = ++overviewVersion
  overviewLoading.value = true
  overviewError.value = ''
  try {
    const response = await getBiOverview()
    if (version === overviewVersion) overview.value = response.data || null
  } catch {
    if (version === overviewVersion) {
      overview.value = null
      overviewError.value = '累计总览加载失败，请刷新重试。'
    }
  } finally {
    if (version === overviewVersion) overviewLoading.value = false
  }
}
const refreshAnalytics = () => Promise.all([loadAll(), loadOverview()])

// ── 展示 ──────────────────────────────────────────────
const money = (v) => (v == null ? '-' : `¥${Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
const projectedMoney = (v) => v == null ? '—' : money(v)
const projectedPct = (v) => v == null ? '—' : pct(v)
const pct = (v) => (v == null ? '-' : `${Number(v).toFixed(1)}%`)
const clampPct = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)))
const utilColor = (v) => (Number(v) >= 70 ? '#23b064' : Number(v) >= 40 ? '#e6a23c' : '#f56c6c')

const settlementText = value => value === 'SETTLED' ? '已结算' : value === 'UNSETTLED' ? '未结算' : '—'
const kpis = computed(() => {
  const done = trend.summary?.completed || {}
  const fly = trend.summary?.inflight || {}
  const all = trend.summary?.total || {}
  return [
    { label: '已完成租赁收入', value: money(done.gmv), tone: '', sub: `已完成 ${done.orderCount ?? 0} 单` },
    { label: '已完成租赁利润', value: money(done.profit), tone: 'good', sub: '含权益净贡献，不含卖出或其他流水' },
    { label: '进行中预计利润', value: money(fly.profit), tone: 'forecast', sub: `预计收入 ${money(fly.gmv)} · ${fly.orderCount ?? 0} 单` },
    { label: '正式订单数', value: all.orderCount ?? 0, tone: '', sub: `待确认意向 ${trend.summary?.pendingCount ?? 0}（不计收益）` }
  ]
})

const metricLabel = computed(() => ({
  benefitIncome: '权益收入', totalRevenue: '合计收入', gmv: '租赁收入', profit: '订单利润', orderCount: '订单数', avgOrderValue: '客单价'
}[trendMetric.value]))

const isMoneyMetric = computed(() => trendMetric.value !== 'orderCount')

const trendOption = computed(() => ({
  tooltip: {
    trigger: 'axis',
    valueFormatter: (v) => (isMoneyMetric.value ? money(v) : v)
  },
  legend: { data: [`${metricLabel.value}·已完成`, `${metricLabel.value}·进行中预计`], top: 0 },
  grid: { left: 60, right: 20, top: 40, bottom: 40 },
  xAxis: { type: 'category', data: trend.buckets || [], boundaryGap: false },
  yAxis: { type: 'value', axisLabel: { formatter: (v) => (isMoneyMetric.value ? `¥${v}` : v) } },
  dataZoom: (trend.buckets?.length || 0) > 45
    ? [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 8 }] : undefined,
  series: [
    {
      name: `${metricLabel.value}·已完成`,
      type: 'line', smooth: true, showSymbol: false,
      data: trend.completed?.[trendMetric.value] || [],
      areaStyle: { opacity: 0.12 },
      itemStyle: { color: '#2563eb' }
    },
    {
      name: `${metricLabel.value}·进行中预计`,
      type: 'line', smooth: true, showSymbol: false,
      data: trend.inflight?.[trendMetric.value] || [],
      lineStyle: { type: 'dashed' },
      itemStyle: { color: '#e6a23c' }
    }
  ]
}))

const breakdownOption = computed(() => {
  const rows = [...breakdown.value].slice(0, 12).reverse()
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => money(v) },
    legend: { data: ['已完成收入', '预计收入'], top: 0 },
    grid: { left: 205, right: 30, top: 34, bottom: 24 },
    xAxis: { type: 'value', axisLabel: { formatter: (v) => `¥${v}` } },
    yAxis: {
      type: 'category',
      data: rows.map(r => r.name),
      axisLabel: {
        width: 188,
        overflow: 'break',
        lineHeight: 16
      }
    },
    series: [
      { name: '已完成收入', type: 'bar', data: rows.map(r => Number(r.completed?.gmv)), itemStyle: { color: '#2563eb' } },
      { name: '预计收入', type: 'bar', data: rows.map(r => Number(r.inflight?.gmv)), itemStyle: { color: '#e6a23c' } }
    ]
  }
})

const rentalOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: (p) => `${p.name}<br/>单量 ${p.value} 单（${p.percent}%）` },
  legend: { bottom: 0, type: 'scroll' },
  series: [{
    type: 'pie',
    radius: ['42%', '68%'],
    center: ['50%', '45%'],
    avoidLabelOverlap: true,
    itemStyle: { borderRadius: 6, borderColor: 'transparent', borderWidth: 2 },
    label: { formatter: '{b}\n{d}%' },
    data: rental.value
      .filter(b => b.orderCount > 0)
      .map(b => ({ name: b.label, value: b.orderCount }))
  }]
}))

onMounted(async () => {
  const overviewRequest = loadOverview()
  try {
    const res = await getBiFilterOptions()
    Object.assign(options, res.data || {})
  } catch { /* 选项拉不到不影响主体数据 */ }
  applyPreset()
  await overviewRequest
})
</script>

<style scoped>
.overview-panel { margin-top: 16px; }
.overview-grid { margin-bottom: 0 !important; }
.analysis-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-top: 24px; flex-wrap: wrap; }
.analysis-section-head h3 { margin: 0; font-size: 16px; }
.analytics-error { color: var(--el-color-danger); padding: 12px 0; }
.kpi-value.forecast { color: var(--el-color-warning); }
.roi-scope-note { line-height: 1.65; margin-bottom: 14px; }
.roi-mobile-list { display: grid; gap: 12px; }
.roi-device-card { min-width: 0; padding: 14px; border: 1px solid var(--border-light); border-radius: 12px; }
.roi-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.roi-card-head strong { overflow-wrap: anywhere; }
.roi-card-head .el-tag { flex: none; }
.roi-device-meta { font-size: 12px; color: var(--text-3); overflow-wrap: anywhere; margin: 6px 0 14px; }
.roi-filters { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
.roi-filters :deep(.el-select) { width: 180px; max-width: 100%; }
@media (max-width: 767px) {
  [data-bi-devices] .panel-head { flex-wrap: wrap; gap: 12px; }
  .roi-filters { width: 100%; }
  .roi-filters :deep(.el-select) { flex: 1; width: auto !important; min-width: 0; }
  .roi-filters :deep(.el-select__wrapper) { min-height: 44px; }
}
.roi-device-card h5 { margin: 14px 0 8px; color: var(--text-2); font-size: 12px; }
.roi-card-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; }
.roi-card-metrics dt { color: var(--text-3); font-size: 11px; margin-bottom: 3px; }
.roi-card-metrics dd { margin: 0; font-size: 13px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.roi-card-full { grid-column: 1 / -1; }
.roi-projected-value { display: block; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.roi-realized-value { display: block; margin-top: 5px; font-size: 11px; line-height: 1.5; color: var(--text-3); font-weight: 400; overflow-wrap: anywhere; }
.roi-realized-payback { grid-column: 1 / -1; text-align: right; }
.roi-payback { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-top: 14px; font-size: 12px; }
.roi-payback .el-progress { grid-column: 1 / -1; }
.roi-settlement { border-top: 1px solid var(--border-light); margin-top: 14px; padding-top: 12px; }
@media (min-width: 768px) and (max-width: 1199px) {
  .roi-mobile-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .overview-grid, .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
  .overview-grid .kpi-card:first-child { grid-column: 1 / -1; }
  .kpi-value { overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
}
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 16px 0; }
.analytics-filter-field { min-width: 0; }
.analytics-filter-field :deep(.el-select) { width: 140px; }
.analytics-filter-field--date :deep(.el-date-editor) { width: 250px; }
.analytics-filter-actions { display: flex; align-items: center; min-width: 0; }
.analytics-filter-reset {
  height: 40px;
  min-height: 40px;
  margin-left: 0 !important;
  border: 1px solid color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
  color: var(--workbench-primary) !important;
  box-shadow: none !important;
}
.analytics-filter-reset:hover,
.analytics-filter-reset:focus-visible {
  border-color: color-mix(in srgb, var(--workbench-primary) 58%, var(--workbench-divider)) !important;
  background: color-mix(in srgb, var(--workbench-primary) 14%, var(--workbench-surface)) !important;
}
.analytics-filter-reset__icon { display: none; font-size: 16px; }
.analytics-filter-reset__icon + .analytics-filter-reset__label { margin-left: 0 !important; }

@media (min-width: 768px) {
  .analytics-filter-reset {
    width: 64px;
    padding-inline: 0 !important;
  }
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.kpi-card { background: var(--bg-page); border-radius: 10px; padding: 14px 16px; }
.kpi-label { font-size: 12px; color: var(--text-3); }
.kpi-value { font-size: 22px; font-weight: 600; margin: 6px 0 4px; color: var(--text-1); }
.kpi-value.good { color: #23b064; }
.kpi-sub { font-size: 11px; color: var(--text-3); }

.panel {
  border: 1px solid var(--border-light);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 16px;
  min-width: 0;
}
.panel-row { display: grid; grid-template-columns: 1.35fr 1fr; gap: 16px; }
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.panel-head h4 { margin: 0; font-size: 14px; }
.panel-tip { font-size: 11px; color: var(--text-3); }

.analytics-table-shell {
  overflow: hidden;
  margin-top: 10px;
  border-radius: 8px;
  background: transparent;
}
.analytics-table-shell--roi { max-height: 520px; overflow: auto; scrollbar-gutter: stable; isolation: isolate; }
.roi-compact-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  color: var(--text-1);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.roi-compact-table th, .roi-compact-table td {
  padding: 10px;
  border-bottom: 1px solid var(--border-light);
  border-right: 1px solid var(--border-light);
  vertical-align: middle;
  overflow-wrap: anywhere;
  white-space: normal;
}
.roi-compact-table th:last-child, .roi-compact-table td:last-child { border-right: 0; }
.roi-compact-table thead th {
  position: sticky;
  top: 34px;
  z-index: 2;
  height: 44px;
  box-sizing: border-box;
  padding-block: 6px;
  background: color-mix(in srgb, var(--workbench-canvas) 76%, var(--bg-page));
  color: var(--text-2);
  font-weight: 600;
  text-align: center;
}
.roi-compact-table .roi-table-groups th { top: 0; height: 34px; font-size: 12px; }
.roi-compact-table thead small { display: block; font-size: 11px; font-weight: 400; margin-top: 2px; }
.roi-compact-table tbody tr { --roi-row-surface: var(--bg-page); }
.roi-compact-table tbody tr:nth-child(even) { --roi-row-surface: color-mix(in srgb, var(--workbench-primary) 3%, var(--bg-page)); }
.roi-compact-table tbody tr:hover { --roi-row-surface: color-mix(in srgb, var(--workbench-primary) 6%, var(--bg-page)); }
.roi-compact-table tbody th, .roi-compact-table tbody td { background: var(--roi-row-surface); }
.roi-compact-table .roi-device-column { position: sticky; left: 0; z-index: 1; text-align: left; }
.roi-compact-table thead .roi-device-column { top: 0; z-index: 3; }
.roi-device-name, .roi-device-sn { display: block; overflow-wrap: anywhere; white-space: normal; text-overflow: clip; }
.roi-device-name { font-size: 13px; font-weight: 600; line-height: 1.5; }
.roi-device-sn { margin-top: 4px; font-size: 12px; font-weight: 400; color: var(--text-2); }
.roi-device-context { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; margin-top: 4px; font-size: 12px; font-weight: 400; color: var(--text-2); }
.roi-device-context span { min-width: 0; overflow-wrap: anywhere; }
.roi-cell-metrics { display: grid; gap: 6px; margin: 0; }
.roi-cell-metrics div { display: flex; justify-content: space-between; gap: 4px; flex-wrap: wrap; }
.roi-cell-metrics dt { font-size: 11px; line-height: 1.6; color: var(--text-2); }
.roi-cell-metrics dd { margin: 0 0 0 auto; text-align: right; }
.roi-amount, .roi-payback-cell { text-align: right; }
.roi-payback-cell :deep(.el-progress) { margin-top: 8px; }
.analytics-data-table {
  --el-table-border-color: color-mix(in srgb, var(--border-light) 72%, transparent);
  --el-table-header-bg-color: color-mix(in srgb, var(--workbench-canvas) 76%, var(--bg-page));
  --el-table-row-hover-bg-color: color-mix(in srgb, var(--workbench-primary) 4%, var(--bg-page));
  --el-table-tr-bg-color: transparent;
  --el-table-bg-color: transparent;
  color: var(--text-2);
}
:deep(.analytics-data-table::before),
:deep(.analytics-data-table .el-table__inner-wrapper::before) { height: 0; }
:deep(.analytics-data-table th.el-table__cell) {
  height: 40px;
  padding: 0;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .01em;
}
:deep(.analytics-data-table th.el-table__cell:first-child) { border-top-left-radius: 8px; }
:deep(.analytics-data-table th.el-table__cell:last-child) { border-top-right-radius: 8px; }
:deep(.analytics-data-table td.el-table__cell) {
  height: 42px;
  padding: 0;
  color: var(--text-2);
  font-size: 12px;
}
:deep(.analytics-data-table .cell) { line-height: 20px; }
:deep(.analytics-data-table td.el-table__cell.is-right .cell) { font-variant-numeric: tabular-nums; }
:deep(.analytics-data-table .el-table__row:last-child td.el-table__cell) { border-bottom: 0; }
:deep(.analytics-breakdown-name-cell .cell) {
  padding-top: 9px;
  padding-bottom: 9px;
  white-space: normal;
  word-break: break-word;
}
.analytics-breakdown-name { display: block; white-space: normal; word-break: break-word; }
.analytics-table-shell--roi { margin-top: 12px; }
.mini-stats { display: flex; gap: 18px; justify-content: center; margin-top: 6px; }
.mini-stats > div { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.mini-stats span { font-size: 11px; color: var(--text-3); }
.mini-stats b { font-size: 16px; color: var(--text-1); }
.muted { color: var(--text-3); font-size: 12px; }

@media (max-width: 1100px) {
  .panel-row { grid-template-columns: 1fr; }
}

@media (max-width: 767px) {
  .analytics-table-shell { margin-top: 8px; border-radius: 10px; }
  .analytics-table-shell--roi { margin-top: 10px; }
  :deep(.analytics-data-table th.el-table__cell) { height: 38px; }
  :deep(.analytics-data-table td.el-table__cell) { height: 40px; }
  .analytics-filter-panel {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0 0 12px;
    padding: 10px 12px;
    border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent);
    border-radius: 10px;
    background: color-mix(in srgb, var(--workbench-surface) 92%, var(--workbench-canvas));
  }
  .analytics-filter-field[data-filter-span="full"] { grid-column: 1 / -1; }
  .analytics-filter-field :deep(.el-select),
  .analytics-filter-field :deep(.el-date-editor) { width: 100% !important; min-width: 0; }
  .analytics-filter-field :deep(.el-select__wrapper),
  .analytics-filter-field :deep(.el-date-editor.el-input__wrapper) { min-height: 44px !important; border-radius: 10px !important; }
  .analytics-filter-field :deep(.el-radio-group) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); width: 100%; }
  .analytics-filter-field :deep(.el-radio-button) { min-width: 0; }
  .analytics-filter-field :deep(.el-radio-button__inner) { width: 100%; min-height: 44px !important; height: 44px; padding-inline: 4px; }
  .analytics-filter-field :deep(.el-radio-button:first-child .el-radio-button__inner) { border-radius: 10px 0 0 10px !important; }
  .analytics-filter-field :deep(.el-radio-button:last-child .el-radio-button__inner) { border-radius: 0 10px 10px 0 !important; }
  .analytics-filter-actions { align-items: stretch; }
  .analytics-filter-reset {
    width: 100%;
    height: 44px;
    min-height: 44px;
    border-color: color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
    border-radius: 10px !important;
    background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
    color: var(--workbench-primary) !important;
  }
}

@media (max-width: 339px) {
  .analytics-filter-panel { grid-template-columns: minmax(0, 1fr); }
  .analytics-filter-field[data-filter-span] { grid-column: 1; }
  .analytics-filter-actions { justify-content: flex-end; }
  .analytics-filter-reset {
    width: 44px;
    min-width: 44px;
    padding-inline: 0 !important;
  }
  .analytics-filter-reset__icon { display: inline-flex; }
  .analytics-filter-reset__label { display: none; }
}
</style>

<!-- 全局台账基础样式带有 html body 的高权重选择器；经营分析在这里明确覆盖，避免局部表格退化为默认 Element 表格。 -->
<style>
html body .bi-page .analytics-data-table {
  --el-table-bg-color: var(--workbench-surface);
  --el-table-tr-bg-color: var(--workbench-surface);
  --el-table-header-bg-color: color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-canvas));
  --el-table-border-color: color-mix(in srgb, var(--workbench-divider) 78%, transparent);
  border-radius: 8px;
  overflow: hidden;
}
html body .bi-page .analytics-data-table .el-table__header th.el-table__cell {
  height: 40px;
  padding: 0 !important;
  background-color: color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-canvas)) !important;
  border-bottom-color: color-mix(in srgb, var(--workbench-divider) 86%, transparent) !important;
  color: var(--workbench-text-muted) !important;
  font-size: 12px;
  font-weight: 650 !important;
}
html body .bi-page .analytics-data-table .el-table__body td.el-table__cell {
  height: 42px;
  padding: 0 !important;
  background-color: var(--workbench-surface) !important;
  border-bottom-color: color-mix(in srgb, var(--workbench-divider) 72%, transparent) !important;
  color: var(--workbench-text) !important;
}
html body .bi-page .analytics-data-table .el-table__body tr:nth-child(even) > td.el-table__cell {
  background-color: color-mix(in srgb, var(--workbench-primary) 2.5%, var(--workbench-surface)) !important;
}
html body .bi-page .analytics-data-table .el-table__body tr:hover > td.el-table__cell {
  background-color: color-mix(in srgb, var(--workbench-primary) 7%, var(--workbench-surface)) !important;
}
html body .bi-page .analytics-data-table .el-table__body tr:last-child > td.el-table__cell {
  border-bottom-color: transparent !important;
}
html body .bi-page .analytics-data-table .cell {
  padding: 0 12px;
  line-height: 20px;
}
html body .bi-page .analytics-data-table td.el-table__cell.is-right .cell {
  font-variant-numeric: tabular-nums;
}
@media (max-width: 767px) {
  html body .bi-page .analytics-data-table .el-table__header th.el-table__cell { height: 38px; }
  html body .bi-page .analytics-data-table .el-table__body td.el-table__cell { height: 40px; }
  html body .bi-page .analytics-data-table .cell { padding: 0 10px; }
}
</style>

<style scoped>.benefit-overview{display:flex;flex-wrap:wrap;gap:10px 24px;padding:14px 16px;margin:0 0 20px;background:var(--workbench-surface-soft,#f5f7fb);border:1px solid var(--workbench-border,#dce3ed);border-radius:12px;font-size:13px}.benefit-overview small{flex-basis:100%;color:var(--workbench-text-muted,#64748b);line-height:1.6}</style>
