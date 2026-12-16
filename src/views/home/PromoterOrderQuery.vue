<template>
<div class="promoter-query">
  <div class="header">
    <h1>推广员查询</h1>
    <p class="subtitle">输入推广编号，查看您的推广订单和佣金</p>
  </div>

  <el-card class="query-card">
    <div class="search-row">
      <el-input v-model="code" placeholder="推广编号" size="large" clearable @keyup.enter="handleSearch" style="flex:1;" />
      <el-input v-model="password" placeholder="查询密码" size="large" type="password" show-password @keyup.enter="handleSearch" style="flex:1;" />
      <el-button type="primary" size="large" @click="handleSearch" :loading="loading">查询</el-button>
    </div>
  </el-card>

  <div v-if="searched" class="result-area">
    <div v-if="noData" class="empty-state">
      <p>该推广编号暂无关联订单</p>
    </div>

    <template v-else>
      <div class="tab-bar">
        <span :class="['tab', { active: tab === 'monthly' }]" @click="tab = 'monthly'">月度佣金</span>
        <span :class="['tab', { active: tab === 'orders' }]" @click="tab = 'orders'">订单明细</span>
      </div>

      <!-- 月度佣金 -->
      <div v-if="tab === 'monthly'" class="monthly-section">
        <div class="summary-cards">
          <div class="summary-card">
            <div class="card-label">累计佣金</div>
            <div class="card-value">¥{{ formatMoney(totalCommission) }}</div>
          </div>
          <div class="summary-card">
            <div class="card-label">累计订单</div>
            <div class="card-value">{{ totalOrders }}</div>
          </div>
          <div class="summary-card">
            <div class="card-label">有佣金的月份</div>
            <div class="card-value">{{ monthlyData.length }}</div>
          </div>
        </div>

        <div class="monthly-table-wrap">
          <table class="monthly-table">
            <thead>
              <tr>
                <th>月份</th>
                <th>订单数</th>
                <th>佣金总额</th>
                <th>月均每单</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in monthlyData" :key="m.month">
                <td class="month-cell">{{ m.month }}</td>
                <td>{{ m.order_count }}</td>
                <td class="commission-cell">¥{{ formatMoney(m.total_commission) }}</td>
                <td class="avg-cell">¥{{ formatMoney(m.total_commission / m.order_count) }}</td>
              </tr>
              <tr v-if="monthlyData.length === 0">
                <td colspan="4" class="empty-cell">暂无佣金数据</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 订单明细 -->
      <div v-if="tab === 'orders'" class="order-list">
        <div v-for="o in records" :key="o.id" class="order-card">
          <div class="order-header">
            <span class="order-no">{{ o.orderNo }}</span>
            <el-tag :type="statusTag(o.status)" size="small">{{ statusText(o.status) }}</el-tag>
          </div>
          <div class="order-info">
            <div class="info-row"><span class="label">设备：</span><span class="value">{{ o.equipmentName }}</span></div>
            <div class="info-row"><span class="label">客户：</span><span class="value">{{ o.customerName }}</span></div>
            <div class="info-row"><span class="label">手机：</span><span class="value">{{ o.customerMobile }}</span></div>
            <div class="info-row"><span class="label">租期：</span><span class="value">{{ o.startDate }} ~ {{ o.endDate }}（{{ o.rentalDays }}天）</span></div>
            <div class="info-row"><span class="label">租金：</span><span class="value price-hl">¥{{ formatMoney(o.totalRentalFee) }}</span></div>
            <div class="info-row"><span class="label">佣金：</span>
              <span class="value" :style="{ color: o.promoterCommission > 0 ? '#67c23a' : '#999' }">
                ¥{{ formatMoney(o.promoterCommission) }}
                <span v-if="o.promoterCommissionRate" style="font-size: 12px;color:#999;">
                  ({{ (o.promoterCommissionRate * 100).toFixed(1) }}%)
                </span>
              </span>
            </div>
          </div>
        </div>
        <div v-if="total > size" class="pagination-row">
          <PaginationBar
            v-model:current-page="current"
            :page-size="size"
            :total="total"
            desktop-layout="prev, pager, next"
            mobile-layout="prev, pager, next"
            @current-change="onPageChange"
          />
        </div>
      </div>
    </template>
  </div>
</div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { queryPromoterOrders, queryPromoterMonthlyCommission } from '@/api/wechat'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const code = ref('')
const password = ref('')
const loading = ref(false)
const searched = ref(false)
const tab = ref('monthly')
const records = ref([])
const total = ref(0)
const current = ref(1)
const size = ref(5)
const monthlyData = ref([])

const noData = computed(() => records.value.length === 0 && monthlyData.value.length === 0)
const totalCommission = computed(() => monthlyData.value.reduce((s, m) => s + Number(m.total_commission || 0), 0))
const totalOrders = computed(() => monthlyData.value.reduce((s, m) => s + Number(m.order_count || 0), 0))

const statusMap = {
  PENDING: { text: '待确认', tag: 'warning' },
  CONFIRMED: { text: '已确认', tag: 'primary' },
  SHIPPED: { text: '已发货', tag: 'success' },
  DELIVERED: { text: '已送达', tag: 'success' },
  RETURNING: { text: '退货中', tag: 'warning' },
  COMPLETED: { text: '已完成', tag: 'success' },
  CANCELLED: { text: '已取消', tag: 'danger' }
}

function statusText(s) { return statusMap[s]?.text || s }
function statusTag(s) { return statusMap[s]?.tag || '' }

function formatMoney(v) {
  if (v == null) return '0'
  return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

async function fetchData() {
  loading.value = true
  try {
    const params = { promoterCode: code.value.trim(), password: password.value.trim() }
    const [orderRes, monthlyRes] = await Promise.all([
      queryPromoterOrders({ ...params, current: current.value, size: size.value }),
      queryPromoterMonthlyCommission(params)
    ])
    const d = orderRes.data
    records.value = d.records || []
    total.value = d.total || 0
    monthlyData.value = monthlyRes.data || []
    searched.value = true
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '查询失败')
    records.value = []
    total.value = 0
    monthlyData.value = []
    searched.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  if (!code.value.trim()) {
    ElMessage.warning('请输入推广编号')
    return
  }
  if (!password.value.trim()) {
    ElMessage.warning('请输入查询密码')
    return
  }
  current.value = 1
  tab.value = 'monthly'
  fetchData()
}

async function onPageChange(val) {
  current.value = val
  try {
    const res = await queryPromoterOrders({
      promoterCode: code.value.trim(),
      password: password.value.trim(),
      current: current.value,
      size: size.value
    })
    records.value = res.data.records || []
    total.value = res.data.total || 0
  } catch (e) {
    ElMessage.error(e?.message || '分页查询失败')
  }
}

</script>

<style scoped>
.promoter-query {
  max-width: 640px;
  margin: 40px auto;
  padding: 0 20px;
}
.header {
  text-align: center;
  margin-bottom: 24px;
}
.header h1 { margin: 0 0 8px; font-size: 22px; color: #303133; }
.subtitle { color: #909399; margin: 0; font-size: 14px; }

.query-card { margin-bottom: 20px; }
.search-row {
  display: flex;
  gap: 12px;
}
.search-row .el-input { flex: 1; }

.result-area { margin-top: 16px; }
.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: #909399;
  font-size: 15px;
}

/* Tab Bar */
.tab-bar {
  display: flex;
  gap: 0;
  margin-bottom: 16px;
  border-bottom: 2px solid #e4e7ed;
}
.tab {
  padding: 10px 24px;
  cursor: pointer;
  font-size: 14px;
  color: #909399;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  transition: background-color .2s, border-color .2s, color .2s, box-shadow .2s, transform .2s;
}
.tab:hover { color: #409eff; }
.tab.active {
  color: #409eff;
  border-bottom-color: #409eff;
  font-weight: 600;
}

/* Monthly Summary */
.summary-cards {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}
.summary-card {
  flex: 1;
  background: #eef3ff;
  color: var(--workbench-text);
  border: 1px solid var(--workbench-divider);
  border-radius: 10px;
  padding: 18px 16px;
  text-align: center;
}
.summary-card:nth-child(2) { background: #fff2f3; }
.summary-card:nth-child(3) { background: #edf8f3; }
.card-label { font-size: 12px; opacity: .85; margin-bottom: 6px; }
.card-value { font-size: 22px; font-weight: 700; }

.monthly-table-wrap {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #ebeef5;
  overflow: hidden;
}
.monthly-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.monthly-table th {
  background: #f5f7fa;
  padding: 12px 16px;
  text-align: left;
  color: #606266;
  font-weight: 600;
}
.monthly-table td {
  padding: 12px 16px;
  border-top: 1px solid #ebeef5;
  color: #303133;
}
.month-cell { font-weight: 600; }
.commission-cell { color: #67c23a; font-weight: 600; }
.avg-cell { color: #909399; }
.empty-cell { text-align: center; color: #909399; padding: 40px 16px; }

/* Order List */
.order-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.order-card {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 16px;
  background: #fff;
}
.order-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.order-no { font-weight: 600; font-size: 14px; color: #303133; }

.order-info { font-size: 14px; line-height: 2.2; }
.info-row { display: flex; }
.info-row .label { color: #909399; min-width: 70px; flex-shrink: 0; }
.info-row .value { color: #303133; }
.price-hl { color: #f56c6c; font-weight: 600; }

.pagination-row {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

@media (max-width: 640px) {
  .promoter-query { margin: 20px auto; padding: 0 12px; }
  .header h1 { font-size: 18px; }
  .search-row { flex-direction: column; }
  .search-row .el-button { width: 100%; }
  .summary-cards { flex-direction: column; }
  .info-row { flex-wrap: wrap; }
  .info-row .label { min-width: 60px; }
}
</style>
