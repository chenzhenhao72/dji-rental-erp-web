<template>
  <span v-if="current" class="sf-waybill-fee-status" data-sf-waybill-fee-status>
    <el-tag size="small" :type="tone" effect="plain">{{ label }}</el-tag>
    <el-button
      v-if="canRetry"
      v-permission="'rental-order:update'"
      size="small"
      link
      type="primary"
      :loading="retrying"
      @click="retry"
    >重试费用查询</el-button>
    <el-button
      v-if="ledgerCurrent"
      v-permission="'logistics-bill:list'"
      size="small"
      link
      type="primary"
      @click="openLedger"
    >查看物流账单</el-button>
  </span>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { getOrderLogisticsBillItems, getSfWaybillFeeQueries, retrySfWaybillFeeQuery } from '@/api/order'

const props = defineProps({ order: { type: Object, required: true } })
const emit = defineEmits(['changed'])
const router = useRouter()
const records = ref([])
const ledgerRecords = ref([])
const retrying = ref(false)

const isSf = computed(() => String(props.order?.logisticsCompanyName || '').includes('顺丰'))
const ledgerCurrent = computed(() => ledgerRecords.value[0] || null)
const current = computed(() => ledgerCurrent.value || records.value[0] || null)
const tone = computed(() => ({
  APPLIED: 'success', PENDING: 'warning', QUERYING: 'warning', RETRY: 'warning',
  MANUAL_REVIEW: 'danger', PERMISSION_DENIED: 'danger', SKIPPED: 'info', ROLLED_BACK: 'info'
}[current.value?.status] || 'info'))
const label = computed(() => {
  const item = current.value
  if (!item) return ''
  const amount = Number(item.amount ?? item.calculatedAmount ?? 0).toFixed(2)
  if (item.sourceType === 'SF_APP_BILL') {
    if (item.status === 'APPLIED') return `顺丰App账单已回填 ¥${amount}`
    if (item.status === 'PENDING_CONFIRMATION') return `顺丰App账单待确认 ¥${amount}`
    if (item.status === 'EXISTING_COST') return '顺丰App账单：订单已有成本'
    if (item.status === 'ROLLED_BACK') return '顺丰App账单回填已回滚'
    if (item.status === 'MATCH_CONFLICT') return '顺丰App账单匹配冲突'
    return '顺丰App账单待人工核对'
  }
  if (item.status === 'APPLIED') return `顺丰API费用已回填 ¥${amount}`
  if (item.status === 'PERMISSION_DENIED') return '顺丰费用查询未开通'
  if (item.status === 'MANUAL_REVIEW') return '顺丰费用待人工核对'
  if (item.status === 'SKIPPED') return '顺丰费用未自动回填'
  if (item.status === 'ROLLED_BACK') return '顺丰费用回填已回滚'
  return '顺丰费用待查询'
})
const canRetry = computed(() => ['RETRY', 'MANUAL_REVIEW', 'PERMISSION_DENIED'].includes(current.value?.status)
  && ['SHIPPED', 'DELIVERED'].includes(props.order?.status))

const refresh = async () => {
  if (!props.order?.id || !props.order?.trackingNoSend || !isSf.value) {
    records.value = []
    ledgerRecords.value = []
    return
  }
  try {
    const [queryRes, ledgerRes] = await Promise.all([
      getSfWaybillFeeQueries(props.order.id),
      getOrderLogisticsBillItems(props.order.id)
    ])
    records.value = Array.isArray(queryRes.data) ? queryRes.data : []
    ledgerRecords.value = Array.isArray(ledgerRes.data) ? ledgerRes.data : []
  } catch (error) {
    records.value = []
    ledgerRecords.value = []
  }
}

const openLedger = () => router.push({ path: '/logistics/bills', query: { orderNo: props.order?.orderNo } })

const retry = async () => {
  try {
    retrying.value = true
    const res = await retrySfWaybillFeeQuery(props.order.id)
    ElMessage.success(res.data > 0 ? '已重新加入顺丰费用查询队列' : '当前没有可重试的顺丰费用查询')
    await refresh()
    emit('changed')
  } catch (error) {
    ElMessage.error(error?.data?.msg || error?.message || '重试顺丰费用查询失败')
  } finally {
    retrying.value = false
  }
}

onMounted(refresh)
watch(() => [props.order?.id, props.order?.trackingNoSend, props.order?.status, props.order?.logisticsCompanyName], refresh)
</script>

<style scoped>
.sf-waybill-fee-status { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; }
</style>
