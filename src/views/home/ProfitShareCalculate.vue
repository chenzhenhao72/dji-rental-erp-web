<template>
  <PageFrame class="profit-share-calculate-workbench">
    <PageHeader title="分账计算" description="按月查看已结算记录，或按所选分账组核算未结算月份。" mobile-compact />

    <!-- 计算条件 -->
    <el-card shadow="never" class="compute-filter-surface" data-filter-variant="compute">
      <el-form :inline="true" class="compute-filter-form">
        <el-form-item label="分账组" data-filter-span="half">
          <el-select v-model="groupId" :loading="groupsLoading" :disabled="groupsLoading || !!groupError" placeholder="选择分账组" style="width: 200px;">
            <el-option v-for="g in groupList" :key="g.id" :label="g.name" :value="g.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="统计月份" data-filter-span="half">
          <el-select v-model="month" :loading="monthsLoading" :disabled="!groupId || monthsLoading || !!monthsError" placeholder="选择月份" style="width: 160px;" clearable>
            <el-option
              v-for="item in availableMonths"
              :key="item.month"
              :label="item.month"
              :value="item.month"
            >
              <span class="month-dot" :class="item.status === 'SETTLED' ? 'dot-green' : item.status === 'UNSETTLED' ? 'dot-orange' : 'dot-gray'" />
              {{ item.month }} · {{ statusLabel(item.status) }}
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item class="compute-filter-action" data-filter-span="full">
          <el-button type="primary" @click="handleCalculate" :loading="calculating" :disabled="!groupId || !selectedMonth || monthsLoading || !!monthsError" v-permission="'profit-share:calculate'">
            {{ selectedMonth?.status === 'SETTLED' ? '查看已结算记录' : '一键计算' }}
          </el-button>
        </el-form-item>
      </el-form>
      <div v-if="groupError || monthsError || resultError" class="share-notice" role="alert">
        <span>{{ groupError || monthsError || resultError }}</span>
        <el-button size="small" @click="retry">重试</el-button>
      </div>
      <p v-else-if="!groupsLoading && !groupList.length" class="share-notice">暂无分账组。</p>
      <p v-else-if="groupId && !monthsLoading && !availableMonths.length" class="share-notice">暂无可查看的月份。</p>
    </el-card>

    <SettledShareRecords v-if="result?.settledRecords?.length" :month="month" :records="result.settledRecords" />
    <template v-else-if="result">
      <SalaryAggregate :data="result" />
      <el-alert v-if="result.settlementBlockedReason" :title="result.settlementBlockedReason" type="warning" :closable="false" />
      <p>工资确认：{{ result.salaryConfirmed === true ? '已确认' : result.salaryConfirmed === false ? '未确认' : '待返回' }} · 工资版本 {{ result.payrollVersion ?? '待返回' }}</p>
      <!-- 汇总卡片 -->
      <el-row :gutter="12" style="margin-bottom: 16px;">
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">总收入</div>
            <div class="stat-value income-value">¥{{ formatMoney3(result.grandTotalIncome) }}</div>
            <small>其中权益收入 ¥{{ formatMoney3(result.totalBenefitIncome) }}</small>
            <div class="stat-sub">订单¥{{ formatMoney3(result.totalIncome) }}<br>入账¥{{ formatMoney3(result.totalFlowIncome) }}</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">快递成本</div>
            <div class="stat-value">¥{{ formatMoney3(result.totalExpressCost) }}</div>
            <div class="stat-sub">&nbsp;</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">押金服务费</div>
            <div class="stat-value">¥{{ formatMoney3(result.totalNiuniuCost) }}</div>
            <div class="stat-sub">按平台费率</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">平台软件服务费</div>
            <div class="stat-value">¥{{ formatMoney3(result.totalCashCost) }}</div>
            <small>另：权益平台费 ¥{{ formatMoney3(result.totalBenefitPlatformFee) }}</small>
            <div class="stat-sub">按平台费率</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">资金流水成本</div>
            <div class="stat-value">¥{{ formatMoney3(result.totalFlowCost) }}</div>
            <div class="stat-sub">{{ result.cashFlowCount }}笔流水</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">推广费</div>
            <div class="stat-value">¥{{ formatMoney3(result.totalPromoterCost) }}</div>
            <div class="stat-sub">&nbsp;</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">总成本</div>
            <div class="stat-value cost-value">¥{{ formatMoney3(result.totalCost) }}</div>
            <div class="stat-sub">&nbsp;</div>
          </el-card>
        </el-col>
        <el-col :span="3">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">纯利润</div>
            <div class="stat-value profit-value" :style="{ color: result.pureProfit >= 0 ? '#67c23a' : '#f56c6c' }">
              ¥{{ formatMoney3(result.pureProfit) }}
            </div>
            <div class="stat-sub">&nbsp;</div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 分账明细 -->
      <el-card shadow="never" style="margin-bottom: 16px;">
        <template #header>
          <span style="font-weight: bold; font-size: 15px;">分账明细</span>
        </template>
        <div style="width:100%;overflow-x:auto;">
          <table class="plain-split-table">
            <thead>
              <tr>
                <th style="width:50px;">成员</th>
                <th style="width:65px;">成本比例</th>
                <th style="width:65px;">利润比例</th>
                <th style="width:85px;">订单收入</th>
                <th style="width:85px;">资金入账</th>
                <th style="width:85px;">实际成本</th><th style="width:85px;">本人支付工资</th>
                <th style="width:85px;">利润分成</th>
                <th style="width:105px;">本人到账金额</th>
                <th style="width:85px;">需分出金额</th>
                <th style="width:70px;">结算状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in result.members" :key="row.userName">
                <td style="text-align:center;">{{ row.userName }}</td>
                <td style="text-align:center;"><strong>{{ (row.costRatio * 100).toFixed(0) }}%</strong></td>
                <td style="text-align:center;"><strong>{{ (row.profitRatio * 100).toFixed(0) }}%</strong></td>
                <td style="text-align:center;">¥{{ formatMoney3(row.myOrderIncome) }}</td>
                <td style="text-align:center;">¥{{ formatMoney3(row.myFlowIncome) }}</td>
                <td style="text-align:center;"><strong>¥{{ formatMoney3(row.myActualCost) }}</strong></td><td>{{ row.mySalaryPaid == null ? '待返回' : '¥' + formatMoney3(row.mySalaryPaid) }}</td>
                <td style="text-align:center;"><strong style="color: #67c23a;">¥{{ formatMoney3(row.myProfitShare) }}</strong></td>
                <td style="text-align:center;">
                  <el-tag :type="row.flowSettlement >= 0 ? 'success' : 'info'" size="small">
                    {{ row.flowSettlement >= 0 ? '+' : '' }}¥{{ formatMoney3(row.flowSettlement) }}
                  </el-tag>
                </td>
                <td style="text-align:center;">
                  <strong style="color: #409eff; font-size: 14px;">¥{{ formatMoney3(row.finalAmount) }}</strong>
                </td>
                <td v-if="index === 0" :rowspan="result.members.length" class="settle-status-cell" style="text-align:center;vertical-align:middle;">
                  <el-tag v-if="settleStatus === 'NOT_BILLABLE'" type="info" size="small" style="color: #888;">未出账</el-tag>
                  <el-dropdown v-else-if="settleStatus === 'UNSETTLED' && !result.settlementBlockedReason && userStore.hasPermission('profit-share:settle')" @command="handleSettle">
                    <el-tag type="warning" size="small" style="cursor: pointer;">
                      未结算
                    </el-tag>
                    <template #dropdown>
                      <el-dropdown-item command="SETTLED">标记已结算</el-dropdown-item>
                    </template>
                  </el-dropdown>
                  <el-tag v-else-if="settleStatus === 'UNSETTLED'" type="warning" size="small">未结算</el-tag>
                  <el-tag v-else-if="settleStatus === 'SETTLED'" type="success" size="small">已结算</el-tag>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </el-card>

      <!-- 资金流动明细 -->
      <el-card shadow="never" style="margin-bottom: 16px;" v-if="result.costDetails && result.costDetails.length > 0">
        <template #header>
          <span style="font-weight: bold;">资金流动明细（共 {{ result.costDetails.length }} 笔）</span>
        </template>
        <el-table :data="costDetailsPage" border size="small">
          <el-table-column prop="occurTime" label="流动日期" width="140">
            <template #default="{ row }">{{ row.occurTime ? row.occurTime.substring(0, 10) : '-' }}</template>
          </el-table-column>
          <el-table-column prop="creatorName" label="创建人" width="95" align="center" />
          <el-table-column prop="type" label="类型" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.type === '资金入账' ? 'success' : 'danger'" size="small">{{ row.type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="amount" label="金额" width="130" align="right">
            <template #default="{ row }">
              <span :style="{ color: row.type === '资金入账' ? '#67c23a' : '#f56c6c' }">
                {{ row.type === '资金入账' ? '+' : '-' }}¥{{ formatMoney3(row.amount) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="120" show-overflow-tooltip />
        </el-table>
        <PaginationBar v-if="result.costDetails.length > 5"
            v-model:current-page="costDetailsPageNum"
            v-model:page-size="costDetailsPageSize"
            :page-sizes="[5, 10, 20]"
            :total="result.costDetails.length"
            small
        />
      </el-card>

      <!-- 订单明细 -->
      <el-card shadow="never">
        <template #header>
          <span style="font-weight: bold;">订单明细（共 {{ result.orderDetails.length }} 笔）</span>
        </template>
        <el-table :data="orderDetailsPage" border size="small">
          <el-table-column prop="orderNo" label="订单号" width="200" show-overflow-tooltip />
          <el-table-column prop="creatorName" label="创建人" width="90" />
          <el-table-column prop="customerName" label="客户" width="70" />
          <el-table-column prop="equipmentName" label="设备" width="200" show-overflow-tooltip />
          <el-table-column label="收入" width="160" align="left">
            <template #default="{ row }">
              ¥{{ formatMoney3(row.income) }}
              <small v-if="row.benefitOrderNo">权益 {{ row.benefitOrderNo }}：¥{{ formatMoney3(row.benefitIncome) }} / 手续费 ¥{{ formatMoney3(row.benefitPlatformFee) }}；{{ row.benefitIncomeUserName }}（来源店铺）</small>
              <span style="color:#999;font-size:11px;margin-left:3px;">{{ row.incomeUserName || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="快递费" width="140" align="left">
            <template #default="{ row }">
              ¥{{ formatMoney3(row.sendCost) }}
              <span style="color:#999;font-size:11px;margin-left:3px;">{{ row.expressUserName || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="押金平台" width="100" align="left">
            <template #default="{ row }">
              {{ row.depositPlatformName || '-' }}
            </template>
          </el-table-column>
          <el-table-column label="押金服务费" min-width="240" align="left">
            <template #default="{ row }">
              <span v-if="row.niuniuCost > 0" style="color: #e6a23c;">
                ¥{{ formatMoney3(row.niuniuCost) }}
                <span style="color: #aaa; font-weight: normal; font-size: 11px;">
                  ({{ (Number(row.depositFeeRate || 0) * 100).toFixed(1) }}%·{{ row.depositPlatformName || '默认押金平台' }})
                </span>

                <span style="color: #999; font-size: 11px;">{{ row.depositFeeUserName || '-' }}</span>
              </span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="平台软件服务费" min-width="260" align="left">
            <template #default="{ row }">
              <span v-if="row.cashCost > 0" style="color: #e6a23c;">
                ¥{{ formatMoney3(row.cashCost) }}
                <span style="color: #aaa; font-weight: normal; font-size: 11px;">
                  ({{ (Number(row.feeRate || 0) * 100).toFixed(1) }}%·{{ row.platformName || '默认平台' }})
                </span>
                <span style="color: #999; font-size: 11px;">{{ row.softwareFeeUserName || '-' }}</span>
              </span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="推广费" min-width="200" align="left">
            <template #default="{ row }">
              <span v-if="row.promoterCommission > 0" style="color: #e6a23c;">
                ¥{{ formatMoney3(row.promoterCommission) }}
                <span style="color: #aaa; font-weight: normal; font-size: 11px;">
                  ({{ (Number(row.promoterCommissionRate || 0) * 100).toFixed(1) }}%·{{ row.promoterName || '-' }})
                </span>
                <span style="color: #999; font-size: 11px; margin-left: 3px;">{{ row.promoterCommissionUserName || '-' }}</span>
              </span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column prop="orderProfit" label="本单利润" width="110" align="left">
            <template #default="{ row }">
              <strong :style="{ color: row.orderProfit >= 0 ? '#67c23a' : '#f56c6c' }">
                ¥{{ formatMoney3(row.orderProfit) }}
              </strong>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="100" align="center">
            <template #default="{ row }">
              <span class="status-dot" :style="{ color: getOrderStatusColor(row.status) }">
                ● {{ getOrderStatusText(row.status) }}
              </span>
            </template>
          </el-table-column>
        </el-table>
        <PaginationBar v-if="result.orderDetails.length > 5"
            v-model:current-page="orderDetailsPageNum"
            v-model:page-size="orderDetailsPageSize"
            :page-sizes="[5, 10, 20]"
            :total="result.orderDetails.length"
            small
        />
      </el-card>
    </template>
  </PageFrame>
</template>

<script setup>
import SettledShareRecords from '@/components/SettledShareRecords.vue'
import SalaryAggregate from '@/components/SalaryAggregate.vue'
import { ref, computed, onMounted, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { ElMessage } from 'element-plus'
import { getProfitShareGroupList, calculateProfitShare, getSettlementStatus, updateSettlementStatus, getAvailableMonths } from '@/api/profitShare'
import { getOrderStatusColor, getOrderStatusText } from '@/constants/status'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

// 格式化金额保留3位小数
function formatMoney3(val) {
  if (val === null || val === undefined) return '0.000'
  return Number(val).toFixed(3)
}

const userStore = useUserStore()
const groupList = ref([])
const groupId = ref(null)
const month = ref('')
const availableMonths = ref([])
let availableMonthsRequestSeq = 0
let calculateRequestSeq = 0
let groupRequestSeq = 0
let settlementRequestSeq = 0

const groupsLoading = ref(true)
const monthsLoading = ref(false)
const groupError = ref('')
const monthsError = ref('')
const resultError = ref('')
const selectedMonth = computed(() => availableMonths.value.find(item => item.month === month.value))
const statusLabel = status => ({ SETTLED: '已结算', UNSETTLED: '未结算', NOT_BILLABLE: '未出账' })[status] || '状态未知'

async function loadAvailableMonths() {
  const requestSeq = ++availableMonthsRequestSeq
  const requestedGroupId = groupId.value
  monthsError.value = ''
  monthsLoading.value = !!requestedGroupId
  if (!requestedGroupId) return
  try {
    const res = await getAvailableMonths(requestedGroupId)
    if (requestSeq !== availableMonthsRequestSeq || requestedGroupId !== groupId.value) return
    if (!Array.isArray(res.data)) throw new Error('月份列表格式错误')
    availableMonths.value = res.data
    if (!selectedMonth.value) {
      month.value = res.data.find(item => item.month === getCurrentMonth())?.month || res.data[0]?.month || ''
    }
  } catch (error) {
    if (requestSeq !== availableMonthsRequestSeq || requestedGroupId !== groupId.value) return
    availableMonths.value = []
    month.value = ''
    monthsError.value = '月份加载失败：' + (error.message || '请重试')
  } finally {
    if (requestSeq === availableMonthsRequestSeq) monthsLoading.value = false
  }
}

const calculating = ref(false)
const result = ref(null)
const resultContext = ref(null)
const settleStatus = ref('')

const costDetailsPageNum = ref(1)
const costDetailsPageSize = ref(5)
const orderDetailsPageNum = ref(1)
const orderDetailsPageSize = ref(5)

const costDetailsPage = computed(() => {
  if (!result.value?.costDetails) return []
  const sorted = [...result.value.costDetails].sort((a, b) => {
    return (b.occurTime || '').localeCompare(a.occurTime || '')
  })
  const start = (costDetailsPageNum.value - 1) * costDetailsPageSize.value
  return sorted.slice(start, start + costDetailsPageSize.value)
})

const orderDetailsPage = computed(() => {
  if (!result.value?.orderDetails) return []
  const sorted = [...result.value.orderDetails].sort((a, b) => {
    return (b.startDate || '').localeCompare(a.startDate || '')
  })
  const start = (orderDetailsPageNum.value - 1) * orderDetailsPageSize.value
  return sorted.slice(start, start + orderDetailsPageSize.value)
})

function normalizeProfitResult(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  return {
    ...data,
    members: Array.isArray(data.members) ? data.members : [],
    costDetails: Array.isArray(data.costDetails) ? data.costDetails : [],
    orderDetails: Array.isArray(data.orderDetails) ? data.orderDetails : []
  }
}

function computeSettleStatus(data, month) {
  const orders = data.orderDetails || []
  const allCompleted = orders.every(o => o.status === 'COMPLETED')
  const isPastMonth = month < getCurrentMonth()
  if (!allCompleted || !isPastMonth) {
    return 'NOT_BILLABLE'
  }
  if (isPastMonth && allCompleted) {
    return 'UNSETTLED'
  }
  return 'NOT_BILLABLE'
}

function getCurrentMonth() {
  const d = new Date()
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
}

async function handleCalculate() {
  if (!groupId.value || !selectedMonth.value || monthsLoading.value || monthsError.value) {
    ElMessage.warning('请选择分账组和月份')
    return
  }
  const requestSeq = ++calculateRequestSeq
  const requestedGroupId = groupId.value
  const requestedMonth = month.value
  calculating.value = true
  resultError.value = ''
  result.value = null
  resultContext.value = null
  settleStatus.value = ''
  costDetailsPageNum.value = 1
  costDetailsPageSize.value = 5
  orderDetailsPageNum.value = 1
  orderDetailsPageSize.value = 5
  try {
    const res = await calculateProfitShare(requestedGroupId, requestedMonth)
    if (requestSeq !== calculateRequestSeq || requestedGroupId !== groupId.value || requestedMonth !== month.value) return
    const normalized = normalizeProfitResult(res.data)
    if (!normalized) throw new Error('分账计算返回为空')
    if (normalized.settledRecords != null && !Array.isArray(normalized.settledRecords)) {
      throw new Error('结算记录格式错误')
    }
    if (!normalized.settledRecords?.length && res.data.grandTotalIncome == null && !Array.isArray(res.data.members)) {
      throw new Error('未收到有效的分账明细')
    }
    if (normalized.settledRecords?.some(record => !record || typeof record !== 'object')) {
      throw new Error('结算记录格式错误')
    }
    if (normalized.settledRecords?.length) {
      // 每条记录属于其原分账组；不调用按当前分账组查询或更新状态的接口。
      settleStatus.value = 'SETTLED'
    } else if (selectedMonth.value?.status === 'SETTLED') {
      // 兼容直接返回已结算原生快照的接口版本。
      settleStatus.value = 'SETTLED'
    } else {
      const settlement = await getSettlementStatus(requestedGroupId, requestedMonth)
      if (requestSeq !== calculateRequestSeq || requestedGroupId !== groupId.value || requestedMonth !== month.value) return
      settleStatus.value = settlement.data?.status === 'SETTLED' ? 'SETTLED'
        : selectedMonth.value?.status === 'NOT_BILLABLE' ? 'NOT_BILLABLE' : computeSettleStatus(normalized, requestedMonth)
    }
    result.value = normalized
    resultContext.value = { groupId: requestedGroupId, month: requestedMonth }
  } catch (error) {
    if (requestSeq !== calculateRequestSeq || requestedGroupId !== groupId.value || requestedMonth !== month.value) return
    result.value = null
    resultContext.value = null
    settleStatus.value = ''
    resultError.value = '分账结果加载失败：' + (error.message || '请重试')
  } finally {
    if (requestSeq === calculateRequestSeq) calculating.value = false
  }
}

async function handleSettle(val) {
  if (result.value?.settlementBlockedReason) { ElMessage.warning(result.value.settlementBlockedReason); return }
  if (val !== 'SETTLED' || settleStatus.value !== 'UNSETTLED' || result.value?.settledRecords?.length) return
  const requestSeq = ++settlementRequestSeq
  const requestedGroupId = groupId.value
  const requestedMonth = month.value
  const calculatedResult = result.value
  const context = resultContext.value
  if (
    !requestedGroupId ||
    !requestedMonth ||
    !calculatedResult ||
    context?.groupId !== requestedGroupId ||
    context?.month !== requestedMonth
  ) return
  const params = {
    groupId: requestedGroupId,
    month: requestedMonth,
    status: val
  }
  if (val === 'SETTLED') {
    params.resultData = JSON.stringify(calculatedResult)
  }
  await updateSettlementStatus(params)
  if (
    requestSeq !== settlementRequestSeq ||
    requestedGroupId !== groupId.value ||
    requestedMonth !== month.value ||
    calculatedResult !== result.value
  ) return
  settleStatus.value = val
  loadAvailableMonths()
}

async function loadGroups() {
  groupsLoading.value = true
  groupError.value = ''
  const requestSeq = ++groupRequestSeq
  try {
    const res = await getProfitShareGroupList({ current: 1, size: 1000 })
    if (requestSeq !== groupRequestSeq) return
    if (!Array.isArray(res.data?.records)) throw new Error('分账组列表格式错误')
    groupList.value = res.data.records
    if (groupList.value.length > 0) groupId.value = groupList.value[0].id
  } catch (error) {
    if (requestSeq !== groupRequestSeq) return
    groupId.value = null
    groupList.value = []
    groupError.value = '分账组加载失败：' + (error.message || '请重试')
  } finally {
    if (requestSeq === groupRequestSeq) groupsLoading.value = false
  }
}

onMounted(loadGroups)

function retry() {
  if (groupError.value) return loadGroups()
  if (monthsError.value) return loadAvailableMonths()
  return handleCalculate()
}

watch(groupId, () => {
  calculateRequestSeq++
  settlementRequestSeq++
  calculating.value = false
  resultError.value = ''
  month.value = ''
  availableMonths.value = []
  result.value = null
  resultContext.value = null
  settleStatus.value = ''
  loadAvailableMonths()
})

watch(month, () => {
  resultError.value = ''
  calculateRequestSeq++
  settlementRequestSeq++
  calculating.value = false
  result.value = null
  resultContext.value = null
  settleStatus.value = ''
})
</script>

<style scoped>
.share-notice { display: flex; align-items: center; gap: 12px; margin: 12px 0 0; font-size: 13px; }
.compute-filter-surface { margin-bottom: 16px; }
.compute-filter-form { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; }
.compute-filter-form :deep(.el-form-item) { margin: 0; }

.stat-card {
  text-align: center;
  padding: 8px 0;
  min-height: 90px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.stat-label {
  color: #888;
  font-size: 12px;
  margin-bottom: 4px;
  white-space: nowrap;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stat-value {
  font-weight: bold;
  color: #303133;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.income-value {
  color: #67c23a;
  font-size: 16px;
}
.cost-value {
  color: #e6a23c;
  font-size: 16px;
}
.profit-value {
  font-size: 18px;
  font-weight: bold;
}
.stat-sub {
  color: #aaa;
  font-size: 11px;
  margin-top: 2px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1.4;
}

.month-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: middle;
}
.dot-green { background: #67c23a; }
.dot-orange { background: #e6a23c; }
.dot-gray { background: #909399; }

@media (max-width: 767px) {
  .compute-filter-surface { border-radius: 10px !important; }
  .compute-filter-surface :deep(.el-card__body) { padding: 10px 12px; }
  .compute-filter-form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .compute-filter-form :deep(.el-form-item) { display: block; min-width: 0; }
  .compute-filter-form :deep(.el-form-item__label) { display: block; height: auto; margin-bottom: 4px; line-height: 1.4; text-align: left; }
  .compute-filter-form :deep(.el-form-item__content),
  .compute-filter-form :deep(.el-select) { width: 100% !important; min-width: 0; }
  .compute-filter-form :deep(.el-select__wrapper),
  .compute-filter-surface :deep(.el-button) { min-height: 44px !important; border-radius: 10px !important; }
  .compute-filter-action { grid-column: 1 / -1; }
  .compute-filter-action :deep(.el-button) { width: 100%; margin: 0; }
}

@media (max-width: 339px) {
  .compute-filter-form { grid-template-columns: minmax(0, 1fr); }
  .compute-filter-form :deep([data-filter-span]) { grid-column: 1; }
}

</style>

<style>
.home-container {
  height: auto !important;
  overflow: visible !important;
}

.plain-split-table {
  width: auto;
  min-width: 500px;
  table-layout: auto;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
  background: var(--bg-card);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.plain-split-table thead th {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-3);
  background: var(--bg-page);
  padding: 10px 12px;
  text-align: center;
  border-right: 1px solid rgba(0,0,0,0.05);
  border-bottom: 1px solid rgba(0,0,0,0.05);
  white-space: nowrap;
}
.plain-split-table thead th:last-child {
  border-right: none;
}
.plain-split-table tbody td {
  font-size: 14px;
  padding: 10px 12px;
  border-right: 1px solid rgba(0,0,0,0.05);
  border-bottom: 1px solid rgba(0,0,0,0.05);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 0.15s ease;
  text-align: center;
}
.plain-split-table tbody td:last-child {
  border-right: none;
}
.plain-split-table tbody tr:last-child td {
  border-bottom: none;
}
.plain-split-table tbody tr {
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
  animation: psRowEnter 0.25s ease-out both;
}
.plain-split-table tbody tr:hover td:not(.settle-status-cell) {
  background: var(--primary-light) !important;
}
.plain-split-table tbody tr:hover {
  transform: scale(1.001);
}

@keyframes psRowEnter {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
.plain-split-table tbody tr:nth-child(1) { animation-delay: 0s; }
.plain-split-table tbody tr:nth-child(2) { animation-delay: 0.02s; }
.plain-split-table tbody tr:nth-child(3) { animation-delay: 0.04s; }
.plain-split-table tbody tr:nth-child(4) { animation-delay: 0.06s; }
.plain-split-table tbody tr:nth-child(5) { animation-delay: 0.08s; }
</style>
