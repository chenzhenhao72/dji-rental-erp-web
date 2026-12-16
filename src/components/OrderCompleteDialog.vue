<template>
  <el-dialog
    v-model="visible"
    title="完成订单"
    width="92%"
    style="max-width: 520px"
    class="workbench-sheet workbench-sheet--compact order-complete-sheet"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting && !recoveryBusy"
    :show-close="!submitting && !recoveryBusy"
    @closed="reset"
  >
    <section v-if="order" class="order-complete" aria-label="订单完成确认">
      <div class="order-complete__intro">
        <span class="order-complete__eyebrow">最后核对</span>
        <p>请确认设备已回收、验机无误且无需继续扣款。</p>
      </div>

      <div class="order-complete__summary">
        <div class="order-complete__summary-item order-complete__summary-item--wide">
          <span>订单编号</span>
          <strong>{{ display(order.orderNo) }}</strong>
        </div>
        <div class="order-complete__summary-item order-complete__summary-item--wide">
          <span>设备</span>
          <strong>{{ display(order.equipmentName) }}</strong>
          <small v-if="order.equipmentSn">SN · {{ order.equipmentSn }}</small>
        </div>
        <div class="order-complete__summary-item order-complete__summary-item--wide">
          <span>租期</span>
          <strong>{{ display(order.startDate) }} — {{ display(order.endDate) }}</strong>
        </div>
        <div v-if="order.customerName" class="order-complete__summary-item">
          <span>客户</span>
          <strong>{{ order.customerName }}</strong>
        </div>
        <div v-if="order.platformName || order.platformMerchantName" class="order-complete__summary-item">
          <span>运营平台</span>
          <strong>{{ platformMerchant(order.platformName, order.platformMerchantName) }}</strong>
        </div>
        <div v-if="order.sourceShopName" class="order-complete__summary-item order-complete__summary-item--wide">
          <span>来源店铺</span>
          <strong>{{ order.sourceShopName }}</strong>
        </div>
      </div>

      <section class="order-complete__deposit" aria-label="免押信息">
        <div class="order-complete__section-title">
          <span>免押信息</span>
          <el-tag size="small" effect="plain" :type="depositStatusTone">{{ depositStatusText }}</el-tag>
        </div>
        <dl class="order-complete__deposit-grid">
          <div>
            <dt>免押平台</dt>
            <dd>{{ platformMerchant(order.depositPlatformName, order.depositPlatformMerchantName) }}</dd>
          </div>
          <div>
            <dt>免押方式</dt>
            <dd>{{ depositTypeText }}</dd>
          </div>
          <div>
            <dt>免押金额</dt>
            <dd>{{ money(order.depositAmount) }}</dd>
          </div>
          <div v-if="order.niuniuAccountName">
            <dt>牛牛账号</dt>
            <dd>{{ order.niuniuAccountName }}</dd>
          </div>
          <div v-if="order.niuniuDepositNo" class="order-complete__deposit-number">
            <dt>免押号</dt>
            <dd>{{ order.niuniuDepositNo }}</dd>
          </div>
        </dl>
      </section>

      <div v-if="niuniuIdentityMissing" class="order-complete__notice order-complete__notice--danger">
        <el-icon><WarningFilled /></el-icon>
        <span>该牛牛订单缺少账号或快照身份，暂不提交本地完成操作。</span>
      </div>
      <div v-else-if="willCloseNiuniu" class="order-complete__notice order-complete__notice--danger">
        <el-icon><WarningFilled /></el-icon>
        <span>确认完成将同步完结牛牛免押订单，完结后不可再发起扣款。</span>
      </div>
      <div v-else-if="hasNiuniuOrder" class="order-complete__notice">
        <el-icon><WarningFilled /></el-icon>
        <span>该关联牛牛免押订单已完结，本次只完成本地租赁订单。</span>
      </div>
      <div v-if="niuniuPermissionMissing" class="order-complete__notice order-complete__notice--danger">
        <el-icon><WarningFilled /></el-icon>
        <span>该牛牛订单仍在进行中，缺少“完结牛牛免押订单”权限，不能提交完成。</span>
      </div>

      <el-form class="order-complete__form" label-position="top">
        <el-form-item label="设备持有人" required>
          <el-select v-model="holderUserId" placeholder="请选择持有人" filterable :disabled="submitting || recoveryBusy || (submissionLocked && !pendingReview)" style="width: 100%">
            <el-option
              v-for="user in holderUsers"
              :key="String(user.id)"
              :label="user.name || user.username"
              :value="String(user.id)"
            />
          </el-select>
        </el-form-item>
      </el-form>

      <el-checkbox v-model="acknowledged" class="order-complete__ack" :disabled="submitting || recoveryBusy || (submissionLocked && !pendingReview)">
        我已确认设备已收回、验机无误、无需继续扣款<span v-if="order.sourceShopName">，并已在闲鱼/闲管家后台完成验货确认</span>。
      </el-checkbox>
      <CompletionRecoveryPanel v-if="pendingReview && order" :order-id="order.id" :pending="pendingReview"
        :holder-user-id="holderUserId" :acknowledged="acknowledged" :deposit-only="pendingReview.action === 'LEGACY_DEPOSIT_COMPLETE'" :disabled="submitting"
        @busy="recoveryBusy = $event" @recovered="recovered" @original-recovered="originalRecovered" />
      <p v-if="error && !pendingReview" class="order-complete__error" role="alert">{{ error }}</p>
    </section>

    <template #footer>
      <el-button :disabled="submitting || recoveryBusy" @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submit">{{ willCloseNiuniu ? '确认完成并完结免押' : '确认完成' }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, ref, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { WarningFilled } from '@element-plus/icons-vue'
import CompletionRecoveryPanel from '@/components/CompletionRecoveryPanel.vue'
import { completionPendingReview, canRecoverCompletion } from '@/utils/completionRecovery'
import { getCompletionPending } from '@/api/completionRecovery'
import { completeOrder } from '@/api/order'
import { getUserSimpleList } from '@/api/user'
import { useUserStore } from '@/store/user'

const props = defineProps({
  submitHandler: { type: Function, default: null },
  submissionLocked: { type: Boolean, default: false }
})
const emit = defineEmits(['completed', 'recovered', 'closed'])
let openGeneration = 0
const userStore = useUserStore()
const visible = ref(false)
const submitting = ref(false)
const order = ref(null)
const holderUsers = ref([])
const holderUserId = ref('')
const acknowledged = ref(false)
const error = ref('')
const pendingReview = ref(null), recoveryBusy = ref(false)

const depositTypeLabels = {
  NIUNIU: '牛牛免押',
  ID_CARD: '身份证核验',
  CASH: '现金押金',
  XIANYU_CASH: '闲鱼现金押金'
}
const depositStatusLabels = {
  PAID: '已免押',
  PENDING: '待免押',
  UNPAID: '未免押',
  REFUNDED: '已退回'
}

const hasNiuniuOrder = computed(() => Boolean(order.value?.niuniuDepositNo))
const niuniuIdentityMissing = computed(() => hasNiuniuOrder.value &&
  (!order.value?.niuniuAccountId || !order.value?.niuniuSnapshotId))
const willCloseNiuniu = computed(() => hasNiuniuOrder.value && Number(order.value?.niuniuExternalStatus) !== 2)
const niuniuPermissionMissing = computed(() => Number(order.value?.niuniuExternalStatus) === 1 && !userStore.hasPermission('niuniu:complete'))
const canSubmit = computed(() => Boolean(holderUserId.value && acknowledged.value && !submitting.value && !recoveryBusy.value && !pendingReview.value && !props.submissionLocked &&
  !niuniuIdentityMissing.value && !niuniuPermissionMissing.value))
const depositTypeText = computed(() => depositTypeLabels[order.value?.depositType] || order.value?.depositType || '未登记')
const depositStatusText = computed(() => depositStatusLabels[order.value?.depositStatus] || order.value?.depositStatus || '未登记')
const depositStatusTone = computed(() => {
  if (order.value?.depositStatus === 'PAID') return 'success'
  if (order.value?.depositStatus === 'PENDING' || !order.value?.depositStatus) return 'warning'
  return 'info'
})

const display = value => String(value || '').trim() || '—'
const money = value => value == null || value === '' ? '未登记' : `¥${Number(value).toFixed(2)}`
const platformMerchant = (platformName, merchantName) => {
  const platform = String(platformName || '').trim()
  const merchant = String(merchantName || '').trim()
  if (platform && merchant) return `${platform}（${merchant}）`
  return platform || merchant || '未登记'
}
const defaultHolderUserId = () => {
  const currentUserId = userStore.userInfo?.id
  if (currentUserId != null && holderUsers.value.some(user => String(user.id) === String(currentUserId))) {
    return String(currentUserId)
  }
  return holderUsers.value[0]?.id != null ? String(holderUsers.value[0].id) : ''
}
const loadHolders = async () => {
  if (holderUsers.value.length) return
  const response = await getUserSimpleList('active')
  holderUsers.value = response.data || []
}

/** Opens one shared closeout flow for an order-list or ops-plan order row. */
const open = async (payload, expectedPending = null) => {
  if (submitting.value || recoveryBusy.value) return
  const generation = ++openGeneration
  order.value = payload ? { ...payload } : null
  holderUserId.value = ''
  acknowledged.value = false
  error.value = ''
  pendingReview.value = expectedPending
  submitting.value = false
  visible.value = true
  try {
    await loadHolders()
    if (generation === openGeneration && visible.value) holderUserId.value = defaultHolderUserId()
    if (canRecoverCompletion(userStore) && order.value?.niuniuSnapshotId) {
      const response = await getCompletionPending(order.value.id)
      if (generation === openGeneration && visible.value) pendingReview.value = expectedPending || completionPendingReview(response)
    }
  } catch (e) {
    if (generation === openGeneration) error.value = e?.data?.msg || e?.message || '设备持有人列表加载失败，请关闭后重试。'
  }
}

const performSubmit = async () => {
  if (props.submitHandler) return props.submitHandler(order.value.id, { holderUserId: holderUserId.value })
  const response = await completeOrder(order.value.id, { holderUserId: holderUserId.value })
  return response
}

const submit = async () => {
  if (!canSubmit.value || !order.value) return
  submitting.value = true
  const generation = openGeneration
  error.value = ''
  try {
    const response = await performSubmit()
    if (generation !== openGeneration) return
    if (props.submitHandler && response?.data?.status !== 'SUCCEEDED') {
      pendingReview.value = completionPendingReview(response)
      error.value = response?.data?.message || '操作结果待确认，请关闭弹窗后查询原请求。'
      return
    }
    const niuniuStatus = response?.data?.niuniuCloseoutStatus
    ElMessage.success(niuniuStatus === 'COMPLETED'
      ? '订单已完成，牛牛免押订单已同步完结'
      : niuniuStatus === 'ALREADY_COMPLETED'
        ? '订单已完成，牛牛免押订单已是完结状态'
        : '订单已完成')
    const completedOrder = order.value
    visible.value = false
    emit('completed', completedOrder)
  } catch (e) {
    if (generation !== openGeneration) return
    pendingReview.value = completionPendingReview(e)
    error.value = e?.data?.msg || e?.message || '完成订单失败，请核对原请求。'
  } finally {
    if (generation === openGeneration) submitting.value = false
  }
}

const originalRecovered = result => {
  if (result.requestId !== pendingReview.value?.requestId || String(result.orderId) !== String(pendingReview.value?.orderId)) return
  recoveryBusy.value = false; pendingReview.value = null; error.value = '原异常订单已处理；本单尚未完成，请刷新后重新核对。'
}
const recovered = result => {
  if (String(result.orderId) !== String(order.value?.id)) { originalRecovered(result); return }
  if (result.action === 'LEGACY_DEPOSIT_COMPLETE') {
    pendingReview.value = null
    error.value = ''
    order.value = { ...order.value, depositStatus: 'RETURNED', niuniuExternalStatus: 2 }
    ElMessage.success('免押核对已恢复；租赁订单仍需确认完成')
    emit('recovered', result)
    return
  }
  ElMessage.success('核对恢复已完成')
  const completedOrder = order.value
  visible.value = false
  emit('recovered', result)
  emit('completed', completedOrder)
}
const reset = () => {
  if (submitting.value || recoveryBusy.value) return
  openGeneration++
  order.value = null
  pendingReview.value = null
  holderUserId.value = ''
  acknowledged.value = false
  error.value = ''
  emit('closed')
}

const close = () => {
  if (submitting.value || recoveryBusy.value) return
  openGeneration++
  visible.value = false
  reset()
}
defineExpose({ open, close })
onBeforeUnmount(() => { openGeneration++ })
</script>

<style scoped>
.order-complete-sheet :deep(.el-dialog__body) { padding: 16px 18px; }
.order-complete { display: grid; gap: 12px; }
.order-complete__intro { display: grid; gap: 3px; }
.order-complete__eyebrow { color: var(--workbench-primary); font-size: 12px; font-weight: 700; letter-spacing: .08em; }
.order-complete__intro p { margin: 0; color: var(--text-2); font-size: 13px; line-height: 1.6; }
.order-complete__summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); overflow: hidden; border: 1px solid var(--workbench-divider); border-radius: 12px; background: var(--workbench-surface-raised); }
.order-complete__summary-item { display: grid; gap: 3px; min-width: 0; padding: 9px 12px; border-top: 1px solid var(--workbench-divider); }
.order-complete__summary-item:nth-child(-n + 2) { border-top: 0; }
.order-complete__summary-item:nth-child(even) { border-left: 1px solid var(--workbench-divider); }
.order-complete__summary-item--wide { grid-column: 1 / -1; }
.order-complete__summary-item--wide + .order-complete__summary-item { border-top: 1px solid var(--workbench-divider); }
.order-complete__summary-item span, .order-complete__deposit dt { color: var(--text-3); font-size: 12px; }
.order-complete__summary-item strong, .order-complete__summary-item small, .order-complete__deposit dd { min-width: 0; overflow-wrap: anywhere; }
.order-complete__summary-item strong { color: var(--text-1); font-size: 13px; font-weight: 650; }
.order-complete__summary-item small { color: var(--text-2); font-size: 12px; }
.order-complete__deposit { padding: 12px; border: 1px solid var(--workbench-divider); border-radius: 12px; background: color-mix(in srgb, var(--workbench-surface-raised) 88%, var(--workbench-primary) 12%); }
.order-complete__section-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; color: var(--text-1); font-size: 13px; font-weight: 700; }
.order-complete__deposit-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 12px; margin: 0; }
.order-complete__deposit-grid div { min-width: 0; }
.order-complete__deposit-grid .order-complete__deposit-number { grid-column: auto; }
.order-complete__deposit dt { margin-bottom: 4px; }
.order-complete__deposit dd { margin: 0; color: var(--text-1); font-size: 13px; font-weight: 600; }
.order-complete__notice { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border: 1px solid var(--workbench-divider); border-radius: 10px; color: var(--text-2); background: var(--workbench-surface-raised); font-size: 13px; line-height: 1.55; }
.order-complete__notice .el-icon { flex: 0 0 auto; margin-top: 2px; color: var(--workbench-primary); }
.order-complete__notice--danger { border-color: color-mix(in srgb, var(--workbench-danger) 28%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-danger) 7%, var(--workbench-surface-raised)); }
.order-complete__notice--danger .el-icon { color: var(--workbench-danger); }
.order-complete__form { margin-bottom: -2px; }
.order-complete__form :deep(.el-form-item) { margin-bottom: 0; }
.order-complete__form :deep(.el-form-item__label) { padding-bottom: 6px; color: var(--text-2); font-size: 13px; }
.order-complete__ack { align-items: flex-start; white-space: normal; color: var(--text-1); line-height: 1.55; }
.order-complete__ack :deep(.el-checkbox__label) { white-space: normal; }
.order-complete__error { margin: -6px 0 0; color: var(--workbench-danger); font-size: 13px; line-height: 1.55; }
@media (max-width: 520px) {
  .order-complete { gap: 12px; }
  .order-complete__summary, .order-complete__deposit-grid { grid-template-columns: 1fr; }
  .order-complete__summary-item, .order-complete__summary-item:nth-child(even) { border-left: 0; }
  .order-complete__summary-item:not(:first-child) { border-top: 1px solid var(--workbench-divider); }
  .order-complete__deposit-grid .order-complete__deposit-number { grid-column: auto; }
}
</style>
