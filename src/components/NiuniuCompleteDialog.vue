<template>
  <el-dialog
    v-model="visible"
    title="完结免押订单"
    width="92%"
    style="max-width: 460px"
    class="workbench-sheet workbench-sheet--compact"
    destroy-on-close
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting && !recoveryBusy" :show-close="!submitting && !recoveryBusy"
    @closed="closed"
  >
    <el-alert type="error" :closable="false" show-icon class="cp-alert">
      <template #title>完结后无法再对该订单发起扣款，且不可撤销</template>
    </el-alert>

    <div class="cp-rows">
      <div class="cp-row">
        <span>免押号</span>
        <b>{{ row.depositNo || '-' }}</b>
        <el-button link type="primary" size="small" @click="copyDepositNo">复制</el-button>
      </div>
      <div v-if="row.customerName" class="cp-row"><span>租客</span><b>{{ row.customerName }}</b></div>
      <div v-if="row.depositAmount != null" class="cp-row">
        <span>免押金额</span><b>{{ money(row.depositAmount) }}</b>
      </div>
      <div v-if="row.deductedAmount != null" class="cp-row">
        <span>已扣款</span><b>{{ money(row.deductedAmount) }}</b>
      </div>
    </div>

    <div class="cp-tip">请确认设备已收回、验机无误、无需再扣款，然后输入完整免押号以确认：</div>
    <el-input v-model="confirmText" placeholder="手动输入上面的免押号" size="large" clearable :disabled="submitting || recoveryBusy" />
    <CompletionRecoveryPanel v-if="pendingReview && row.rentalOrderId" :order-id="row.rentalOrderId" :pending="pendingReview"
      deposit-only :acknowledged="confirmed" :disabled="submitting" @busy="recoveryBusy = $event" @recovered="recovered" @original-recovered="originalRecovered" />
    <div v-if="error && !pendingReview" class="cp-error">{{ error }}</div>

    <template #footer>
      <el-button :disabled="submitting || recoveryBusy" @click="visible = false">取消</el-button>
      <el-button type="danger" :loading="submitting" :disabled="!confirmed || !!pendingReview || recoveryBusy" @click="submit">
        确认完结
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, computed, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import CompletionRecoveryPanel from '@/components/CompletionRecoveryPanel.vue'
import { completionPendingReview, canRecoverCompletion } from '@/utils/completionRecovery'
import { getCompletionPending } from '@/api/completionRecovery'
import { useUserStore } from '@/store/user'
import { completeNiuniuOrderByNo } from '@/api/niuniu'
import { copyToClipboard } from '@/utils/clipboard'

const emit = defineEmits(['completed'])

const visible = ref(false)
const submitting = ref(false)
const confirmText = ref('')
const error = ref('')
const userStore = useUserStore()
const pendingReview = ref(null), recoveryBusy = ref(false)
let openGeneration = 0
const row = reactive({
  depositNo: '', snapshotId: null, accountId: null, rentalOrderId: null, customerName: '', depositAmount: null, deductedAmount: null
})

/**
 * 打开确认框。
 * @param {{depositNo:string, customerName?:string, depositAmount?:number, deductedAmount?:number}} payload
 */
const open = async (payload) => {
  if (submitting.value || recoveryBusy.value) return
  const generation = ++openGeneration
  Object.assign(row, {
    depositNo: payload?.depositNo || '',
    snapshotId: payload?.snapshotId ?? null,
    accountId: payload?.accountId ?? null,
    rentalOrderId: payload?.rentalOrderId ?? null,
    customerName: payload?.customerName || '',
    depositAmount: payload?.depositAmount ?? null,
    deductedAmount: payload?.deductedAmount ?? null
  })
  confirmText.value = ''
  error.value = ''
  pendingReview.value = null
  submitting.value = false
  visible.value = true
  if (row.rentalOrderId && canRecoverCompletion(userStore)) {
    try {
      const response = await getCompletionPending(row.rentalOrderId)
      if (generation === openGeneration && visible.value) pendingReview.value = completionPendingReview(response)
    } catch (e) { if (generation === openGeneration) error.value = e?.message || '原请求读取失败，请重新打开核对' }
  }
}

defineExpose({ open })

const money = (value) => (value == null ? '-' : `¥${Number(value).toFixed(2)}`)

/**
 * 免押号很长，手打容易错。复制本身仍是一次明确操作，
 * 而且粘贴后还要和上面的号码逐字匹配才放行，防误点的作用没有削弱。
 */
const copyDepositNo = () => copyToClipboard(row.depositNo)

/** 必须一字不差抄下免押号才放行，避免在长列表里点错行 */
const confirmed = computed(() =>
  !!row.depositNo && !!row.accountId && !!row.snapshotId && confirmText.value.trim() === String(row.depositNo).trim()
)

const originalRecovered = () => { recoveryBusy.value = false; pendingReview.value = null; error.value = '原异常订单已处理；当前免押尚未完结，请刷新后重新核对。' }
const recovered = () => { ElMessage.success('免押核对恢复已完成'); visible.value = false; emit('completed', row.depositNo) }
const closed = () => { if (!submitting.value && !recoveryBusy.value) openGeneration++ }
onBeforeUnmount(() => { openGeneration++ })
const submit = async () => {
  if (!row.accountId || !row.snapshotId) {
    error.value = '缺少牛牛账号或订单快照身份，不能完结。'
    return
  }
  if (!confirmed.value || submitting.value || recoveryBusy.value || pendingReview.value) return
  submitting.value = true
  const generation = openGeneration
  error.value = ''
  try {
    await completeNiuniuOrderByNo(row.depositNo, row.accountId, row.snapshotId)
    if (generation !== openGeneration) return
    ElMessage.success('免押订单已完结')
    visible.value = false
    emit('completed', row.depositNo)
  } catch (e) {
    if (generation !== openGeneration) return
    pendingReview.value = completionPendingReview(e)
    // 不可逆操作，失败原因要留在弹窗里让操作者看清，不能只弹个转瞬即逝的提示
    error.value = e?.isAuthError
      ? (e.message || '没有完结免押订单的权限')
      : (e?.message || '完结失败，请到牛牛后台核对该订单状态后再操作')
  } finally {
    if (generation === openGeneration) submitting.value = false
  }
}
</script>

<style scoped>
.cp-alert { margin-bottom: 14px; }
.cp-rows { border-top: 1px solid var(--border-light); margin-bottom: 14px; }
.cp-row {
  display: flex;
  gap: 10px;
  padding: 8px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--border-light);
}
.cp-row span { flex: 0 0 72px; color: var(--text-3); }
.cp-row b { flex: 1; min-width: 0; word-break: break-all; }
.cp-row .el-button { flex: 0 0 auto; }
.cp-tip { font-size: 13px; color: var(--text-2); margin-bottom: 8px; line-height: 1.6; }
.cp-error { margin-top: 8px; font-size: 13px; color: var(--workbench-danger); line-height: 1.6; }
</style>
