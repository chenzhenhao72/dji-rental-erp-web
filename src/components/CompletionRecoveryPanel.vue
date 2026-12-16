<template>
  <section class="completion-recovery" aria-label="完单异常核对" role="status">
    <strong>完单结果待核对</strong>
    <p>{{ pending.message || '原订单和设备占用仍保留，请核对原请求，不要重复完结。' }}</p>
    <dl>
      <div><dt>发生时间</dt><dd>{{ pending.occurredAt || '请核对服务端记录' }}</dd></div>
      <div><dt>requestId</dt><dd class="request-id">{{ pending.requestId }}</dd></div>
    </dl>
    <template v-if="allowed">
      <el-button :loading="checking" :disabled="busy || disabled" @click="check">{{ result ? '再次核对' : '核对处理' }}</el-button>
      <p v-if="result">{{ result.message }}</p>
      <el-checkbox v-if="result?.nextAction === 'RETRY_REMOTE'" v-model="originalNotCompleted" :disabled="busy">
        我已在牛牛后台核实原请求未成功，确认继续完结
      </el-checkbox>
      <p v-if="actionable && !acknowledged">请保留并勾选原完单确认信息。</p>
      <el-button v-if="actionable" type="primary" :loading="busy" :disabled="!canContinue" @click="resume">
        {{ depositOnly ? '核对并继续完结免押' : '核对并继续完单' }}
      </el-button>
    </template>
    <template v-else-if="foreignContext && permitted">
      <p>当前订单尚未完成。此设备由订单 {{ pending.orderId }} 的原请求保护，请单独核对该订单。</p>
      <el-button :loading="busy" :disabled="disabled || busy" @click="openOriginal">查看原异常订单并核对</el-button>
    </template>
    <p v-else>请由具有订单修改及牛牛核对、完结权限的管理员核对处理。</p>
    <component v-if="OriginalOrderDialog" :is="OriginalOrderDialog" ref="originalDialog" @recovered="originalRecovered" @closed="originalClosed" />
    <p v-if="error" class="recovery-error" role="alert">{{ error }}</p>
  </section>
</template>
<script setup>
import { computed, ref, shallowRef, nextTick, watch, onBeforeUnmount } from 'vue'
import { useUserStore } from '@/store/user'
import { canRecoverCompletion } from '@/utils/completionRecovery'
import { checkCompletionRecovery, continueCompletionRecovery, getCompletionRecoveryOrder } from '@/api/completionRecovery'
const props = defineProps({
  orderId: { type: [String, Number], required: true }, pending: { type: Object, required: true },
  holderUserId: { type: [String, Number], default: null }, acknowledged: Boolean, depositOnly: Boolean, disabled: Boolean
})
const emit = defineEmits(['recovered', 'original-recovered', 'busy'])
const user = useUserStore()
const permitted = computed(() => canRecoverCompletion(user))
const supported = computed(() => ['COMPLETE', 'LEGACY_COMPLETE', 'LEGACY_DEPOSIT_COMPLETE'].includes(props.pending.action))
const foreignContext = computed(() => supported.value && props.pending.orderId != null &&
  (String(props.pending.orderId) !== String(props.orderId) || (props.depositOnly && props.pending.action !== 'LEGACY_DEPOSIT_COMPLETE')))
const allowed = computed(() => permitted.value && supported.value && !foreignContext.value &&
  (props.pending.orderId == null || String(props.pending.orderId) === String(props.orderId)))
const OriginalOrderDialog = shallowRef(null), originalDialog = ref(null)
const result = ref(null), checking = ref(false), busy = ref(false), originalNotCompleted = ref(false), error = ref('')
let generation = 0, attemptKey = null
const actionable = computed(() => ['LOCAL_ONLY', 'RETRY_REMOTE'].includes(result.value?.nextAction))
const canContinue = computed(() => allowed.value && actionable.value && props.acknowledged &&
  (props.depositOnly || !!props.holderUserId) && !busy.value && !checking.value && !props.disabled &&
  (result.value.nextAction !== 'RETRY_REMOTE' || originalNotCompleted.value))
const invalidate = () => { generation++; result.value = null; attemptKey = null; originalNotCompleted.value = false; error.value = ''; checking.value = false }
watch(() => [props.orderId, props.pending.requestId, props.holderUserId, props.acknowledged], invalidate)
onBeforeUnmount(() => { generation++; emit('busy', false) })
const originalClosed = () => { OriginalOrderDialog.value = null; busy.value = false; emit('busy', false) }
const originalRecovered = data => {
  if (data?.status !== 'SUCCEEDED' || data.requestId !== props.pending.requestId ||
      String(data.orderId) !== String(props.pending.orderId)) return
  emit('original-recovered', data)
}
const openOriginal = async () => {
  if (!permitted.value || !foreignContext.value || busy.value || props.disabled) return
  const current = generation; busy.value = true; emit('busy', true); error.value = ''
  try {
    const response = await getCompletionRecoveryOrder(props.pending.orderId)
    if (current !== generation) return
    if (String(response.data?.id) !== String(props.pending.orderId)) throw new Error('原异常订单身份不匹配，请刷新后核对')
    const dialog = (await import('@/components/OrderCompleteDialog.vue')).default
    if (current !== generation) return
    OriginalOrderDialog.value = dialog
    await nextTick()
    await originalDialog.value.open(response.data, props.pending)
  } catch (e) { if (current === generation) { error.value = e?.message || '原异常订单读取失败，请重新核对'; originalClosed() } }
}
const check = async () => {
  if (!allowed.value || busy.value || checking.value || props.disabled) return
  invalidate(); const current = generation; checking.value = true
  try {
    const response = await checkCompletionRecovery(props.orderId, props.pending.requestId)
    if (current !== generation) return
    const data = response.data
    if (data?.requestId !== props.pending.requestId || String(data?.orderId) !== String(props.orderId)) throw new Error('核对结果身份不匹配，请重新核对')
    result.value = data
    if (data.status === 'SUCCEEDED') emit('recovered', data)
  } catch (e) { if (current === generation) error.value = e?.message || '核对失败，保护记录仍保留' }
  finally { if (current === generation) checking.value = false }
}
const resume = async () => {
  if (!canContinue.value) return
  // One key per explicit attempt. A lost response retains the key for idempotent replay.
  attemptKey ||= crypto.randomUUID()
  const current = generation
  busy.value = true; emit('busy', true); error.value = ''
  try {
    const response = await continueCompletionRecovery(props.orderId, {
      requestId: props.pending.requestId, checkId: result.value.checkId, recordVersion: result.value.recordVersion,
      idempotencyKey: attemptKey, holderUserId: props.depositOnly ? null : props.holderUserId,
      deviceRecoveredConfirmed: props.acknowledged, originalNotCompletedConfirmed: originalNotCompleted.value
    })
    if (current !== generation) return
    const data = response.data
    if (data?.requestId !== props.pending.requestId || String(data?.orderId) !== String(props.orderId)) throw new Error('恢复结果身份不匹配，请查询原请求')
    if (data.status === 'SUCCEEDED') emit('recovered', data)
    else { result.value = null; attemptKey = null; originalNotCompleted.value = false; error.value = data.message || '本次结果待核对，请再次核对原请求' }
  } catch (e) {
    if (current === generation) error.value = e?.message || '结果待核对，请查询原请求；勿重复完结'
    // Version/auth rejection consumes the evidence. Network interruption may replay the exact same attempt.
    if (e?.code != null) { result.value = null; attemptKey = null; originalNotCompleted.value = false }
  } finally { busy.value = false; emit('busy', false) }
}
</script>
<style scoped>
.completion-recovery { padding: 12px; border: 1px solid var(--workbench-warning, #be7a16); border-radius: 10px; background: var(--workbench-surface-raised, #fff); display: grid; gap: 10px; min-width: 0; }
.completion-recovery p { margin: 0; font-size: 13px; line-height: 1.6; }
.completion-recovery dl { margin: 0; display: grid; gap: 8px; }
.completion-recovery dt { font-size: 12px; color: var(--text-3); }
.completion-recovery dd { margin: 3px 0 0; font-size: 13px; overflow-wrap: anywhere; }
.completion-recovery :deep(.el-checkbox) { height: auto; white-space: normal; align-items: start; }
.completion-recovery :deep(.el-checkbox__label) { white-space: normal; line-height: 1.5; }
.completion-recovery :deep(.el-button) { margin-left: 0; height: auto; min-height: 36px; white-space: normal; }
.recovery-error { color: var(--workbench-danger, #c43743); }
</style>
