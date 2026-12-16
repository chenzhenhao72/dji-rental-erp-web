<template>
  <div class="sf-shipment-actions" data-sf-shipment-actions>
    <el-tag v-if="isBooked" size="small" type="success" effect="plain" class="sf-status-tag">
      顺丰已下单 · {{ currentShipment.waybillNo }}
    </el-tag>
    <el-tag v-else-if="hasPendingShipment" size="small" type="warning" effect="plain">
      {{ shipmentStatusText }}
    </el-tag>

    <el-button :disabled="disabled || submitting || cancelling || savingDefault"
      v-if="!order.trackingNoSend && !hasPendingShipment && !isBooked"
      type="primary"
      size="small"
      :loading="loading"
      @click="openDialog"
    >顺丰下单</el-button>
    <el-button :disabled="disabled || submitting || cancelling || savingDefault" v-else-if="hasPendingShipment || isBooked" size="small" :loading="loading" @click="openDialog">
      查看顺丰寄件
    </el-button>
    <el-button :disabled="disabled || submitting || cancelling || savingDefault" v-if="!reservationOnly && optionsVerified && !bookingUncertain && (isBooked || (!!order.trackingNoSend && !currentShipment))" type="success" size="small" @click="confirmActualSend">
      确认发货
    </el-button>
    <el-button :disabled="disabled || submitting || cancelling || savingDefault" v-if="isCancellable" type="danger" plain size="small" :loading="cancelling" @click="cancelShipment">
      取消寄件
    </el-button>

    <el-button v-if="hasPendingShipment || !optionsVerified" :disabled="disabled || submitting || cancelling" :loading="loading" size="small" @click="refresh()">查询寄件状态</el-button>

    <el-dialog
      v-model="dialogVisible"
      title="顺丰预约上门取件"
      width="760px"
      class="workbench-sheet workbench-sheet--wide sf-shipment-dialog"
      :close-on-click-modal="false"
      :close-on-press-escape="!submitting && !cancelling"
      :show-close="!submitting && !cancelling"
      append-to-body
    >
      <div v-loading="loading" class="sf-dialog-body">
        <el-alert v-if="reservationOnly" title="预约只通知顺丰取件，不代表实际发货。请回到扫码核验工作台核对后确认发货。" type="info" :closable="false" />
        <el-alert
          v-if="options && !options.enabled"
          type="warning"
          :closable="false"
          title="顺丰寄件功能尚未启用，请先完成应用权限和服务端配置"
          show-icon
        />

        <section v-if="currentShipment" class="shipment-summary">
          <div>
            <span class="summary-kicker">当前寄件</span>
            <strong>{{ shipmentStatusText }}</strong>
          </div>
          <span v-if="currentShipment.waybillNo" class="waybill-no">{{ currentShipment.waybillNo }}</span>
          <p v-if="currentShipment.errorMessage" class="shipment-error">{{ currentShipment.errorMessage }}</p>
        </section>

        <el-form :disabled="disabled || submitting || cancelling" v-if="canCreate" label-position="top" class="sf-booking-form">
          <div class="address-grid">
            <section class="address-card">
              <div class="section-heading">
                <div>
                  <span class="summary-kicker">寄件信息</span>
                  <h3>订单所属用户：{{ options?.senderOwnerUsername || '未分配' }}</h3>
                </div>
                <el-button :disabled="disabled || submitting || cancelling || savingDefault" link type="primary" :loading="savingDefault" @click="saveDefaultSender">
                  保存为该用户默认寄件地址
                </el-button>
              </div>
              <fieldset :disabled="disabled || submitting || cancelling"><AddressFields v-model="form.sender" prefix="sender" /></fieldset>
            </section>

            <section class="address-card">
              <div class="section-heading">
                <div>
                  <span class="summary-kicker">收件信息</span>
                  <h3>取自当前租赁订单</h3>
                </div>
              </div>
              <fieldset :disabled="disabled || submitting || cancelling"><AddressFields v-model="form.receiver" prefix="receiver" /></fieldset>
              <p class="field-note">本次修改只保存进顺丰寄件快照，不改写租赁订单收货信息。</p>
            </section>
          </div>

          <section class="parcel-card">
            <div class="parcel-grid">
              <el-form-item label="包裹重量（kg）" required>
                <el-input-number v-model="form.weightKg" :min="1" :precision="3" :step="0.5" controls-position="right" />
              </el-form-item>
              <el-form-item label="顺丰产品" required>
                <el-select v-model="form.expressTypeId">
                  <el-option label="顺丰标快" :value="2" />
                  <el-option label="顺丰特快" :value="1" />
                </el-select>
              </el-form-item>
              <el-form-item label="付款方式" required>
                <el-select v-model="form.payMethod">
                  <el-option label="寄方现结" :value="1" />
                  <el-option label="收方付" :value="2" />
                </el-select>
              </el-form-item>
              <el-form-item label="保价">
                <el-switch v-model="insured" active-text="保价" inactive-text="不保价" />
              </el-form-item>
              <el-form-item v-if="insured" label="保价金额（元）" required>
                <el-input-number v-model="form.insuredValue" :min="0.01" :precision="2" controls-position="right" />
              </el-form-item>
              <el-form-item label="上门取件时间" required class="pickup-field">
                <div v-if="isMobile" class="sf-mobile-pickup">
                  <label>开始时间<input v-model="pickupRange[0]" type="datetime-local" aria-label="上门取件开始时间" :disabled="disabled || submitting || cancelling"></label>
                  <label>结束时间<input v-model="pickupRange[1]" type="datetime-local" aria-label="上门取件结束时间" :disabled="disabled || submitting || cancelling"></label>
                </div>
                <el-date-picker v-else
                  v-model="pickupRange"
                  type="datetimerange"
                  value-format="YYYY-MM-DDTHH:mm:ss"
                  format="YYYY-MM-DD HH:mm"
                  range-separator="至"
                  start-placeholder="开始时间"
                  end-placeholder="结束时间"
                  :disabled-date="disablePastDate"
                />
              </el-form-item>
            </div>
            <el-form-item label="给收派员留言">
              <el-input v-model="form.remark" maxlength="40" show-word-limit placeholder="选填，例如：上门前请先联系" />
            </el-form-item>
          </section>
        </el-form>
      </div>

      <template #footer>
        <el-button :disabled="disabled || submitting || cancelling || savingDefault" @click="dialogVisible = false">关闭</el-button>
        <el-button :disabled="disabled || submitting || cancelling || savingDefault" v-if="isBooked && !reservationOnly && optionsVerified && !bookingUncertain" type="success" @click="confirmActualSend">确认实际发货</el-button>
        <el-button :disabled="disabled || submitting || cancelling || savingDefault" v-if="isCancellable" type="danger" plain :loading="cancelling" @click="cancelShipment">取消寄件</el-button>
        <el-button :disabled="disabled || submitting || cancelling || savingDefault || !options?.enabled" v-if="canCreate" type="primary" :loading="submitting" @click="submitBooking">
          确认下单并预约取件
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, defineComponent, h, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  cancelSfShipment,
  createSfShipment,
  getSfShipmentOptions,
  saveSfSenderDefault
} from '@/api/order'

const { isMobile } = useBreakpoint()
const props = defineProps({
  order: { type: Object, required: true },
  reservationOnly: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  beforeAction: { type: Function, default: null }
})
const emit = defineEmits(['changed', 'confirm-send', 'state', 'auth-error'])

const emptyAddress = () => ({ contact: '', mobile: '', province: '', city: '', district: '', address: '' })
const AddressFields = defineComponent({
  name: 'SfAddressFields',
  props: { modelValue: { type: Object, required: true }, prefix: { type: String, required: true } },
  emits: ['update:modelValue'],
  setup(fieldProps, { emit: emitField }) {
    const update = (key, value) => emitField('update:modelValue', { ...fieldProps.modelValue, [key]: value })
    const field = (label, key, placeholder) => h('div', { class: 'sf-address-field' }, [
      h('label', { for: `${fieldProps.prefix}-${key}` }, label),
      h('input', {
        id: `${fieldProps.prefix}-${key}`,
        value: fieldProps.modelValue[key] || '',
        placeholder,
        autocomplete: key === 'mobile' ? 'tel' : 'off',
        onInput: event => update(key, event.target.value)
      })
    ])
    return () => h('div', { class: 'sf-address-fields' }, [
      field('联系人', 'contact', '姓名'), field('联系电话', 'mobile', '手机号或固话'),
      field('省份', 'province', '例如：广东省'), field('城市', 'city', '例如：广州市'),
      field('区县', 'district', '例如：荔湾区'), field('详细地址', 'address', '街道、楼栋及门牌')
    ])
  }
})

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const cancelling = ref(false)
const savingDefault = ref(false)
let contextGeneration = 0
let refreshGeneration = 0
const optionsVerified = ref(false)
const bookingUncertain = ref(false)
const options = ref(null)
const currentShipment = ref(null)
const insured = ref(false)
const pickupRange = ref([])
const form = reactive({
  sender: emptyAddress(), receiver: emptyAddress(), payMethod: 1, expressTypeId: 2,
  weightKg: 1, insuredValue: null, remark: '', cargoDescription: '摄影器材'
})

const cancellableStatuses = new Set(['CREATED', 'PENDING_REVIEW', 'CANCEL_FAILED'])
const isBooked = computed(() => currentShipment.value?.status === 'CREATED' && !!currentShipment.value?.waybillNo)
const hasPendingShipment = computed(() => bookingUncertain.value || (!!currentShipment.value && !isBooked.value))
const isCancellable = computed(() => cancellableStatuses.has(currentShipment.value?.status) && props.order.status === 'CONFIRMED')
const canCreate = computed(() => optionsVerified.value && !bookingUncertain.value && !currentShipment.value && props.order.status === 'CONFIRMED' && !props.order.trackingNoSend)
const shipmentStatusText = computed(() => ({
  UNKNOWN: '下单结果待核实', RESERVED: '准备提交', SUBMITTING: '正在向顺丰下单', VERIFYING: '下单结果待核实',
  CREATED: '顺丰已下单', PENDING_REVIEW: '顺丰人工筛单中', CANCEL_PENDING: '正在取消',
  CANCEL_UNKNOWN: '取消结果待核实', CANCEL_FAILED: '取消失败', MANUAL_REVIEW: '需要人工处理'
}[currentShipment.value?.status] || '顺丰寄件记录'))

const cloneAddress = value => ({ ...emptyAddress(), ...(value || {}) })
const isDialogCancellation = error => ['cancel', 'close'].includes(error)
  || ['cancel', 'close'].includes(error?.message)
const pad = value => String(value).padStart(2, '0')
const formatLocal = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
const defaultPickupRange = () => {
  const start = new Date(Date.now() + 2 * 60 * 60 * 1000)
  start.setMinutes(Math.ceil(start.getMinutes() / 10) * 10, 0, 0)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return [formatLocal(start), formatLocal(end)]
}

// QR routes remain public: relay expiration to the host instead of retaining private forms.
const notifyAuthError = error => { if ([401, 403].includes(Number(error?.response?.status || error?.code))) emit('auth-error', error) }
const notifyState = () => emit('state', {
  busy: submitting.value || cancelling.value || savingDefault.value,
  verified: optionsVerified.value && !bookingUncertain.value,
  shipment: bookingUncertain.value ? { status: 'UNKNOWN' } : currentShipment.value
})
const refresh = async (withLoading = true) => {
  const generation = ++refreshGeneration
  const orderId = props.order?.id
  optionsVerified.value = false
  notifyState()
  if (!orderId || props.order.status !== 'CONFIRMED') return
  loading.value = true
  try {
    const res = await getSfShipmentOptions(orderId)
    if (generation !== refreshGeneration || orderId !== props.order?.id) return
    options.value = res.data || {}
    currentShipment.value = options.value.currentShipment || null
    // A missing record after a timeout is not proof the remote call did not happen.
    if (currentShipment.value) bookingUncertain.value = false
    optionsVerified.value = true
    form.sender = cloneAddress(options.value.sender)
    form.receiver = cloneAddress(options.value.receiver)
    form.payMethod = options.value.defaultPayMethod ?? 1
    form.expressTypeId = options.value.defaultExpressTypeId ?? 2
    pickupRange.value = defaultPickupRange()
  } catch (error) {
    if (generation === refreshGeneration) notifyAuthError(error)
    if (generation === refreshGeneration && withLoading) ElMessage.error(error?.data?.msg || error?.message || '读取顺丰寄件信息失败')
  } finally {
    if (generation === refreshGeneration) { loading.value = false; notifyState() }
  }
}

const openDialog = async () => {
  if (props.disabled) return
  dialogVisible.value = true
  await refresh()
}

const validateAddress = (address, label) => {
  const missing = ['contact', 'mobile', 'province', 'city', 'district', 'address'].some(key => !String(address?.[key] || '').trim())
  if (missing) throw new Error(`${label}不完整，请补齐联系人、电话、省市区和详细地址`)
}

const submitBooking = async () => {
  if (props.disabled || submitting.value || !canCreate.value || !options.value?.enabled) return
  const orderId = props.order.id
  const generation = contextGeneration
  let sent = false
  submitting.value = true
  try {
    validateAddress(form.sender, '寄件地址')
    validateAddress(form.receiver, '收件地址')
    if (!Number.isFinite(Number(form.weightKg)) || Number(form.weightKg) < 1) throw new Error('包裹重量至少为 1 kg，请按实际重量填写')
    if (!pickupRange.value || pickupRange.value.length !== 2 || pickupRange.value.some(value => !value)) throw new Error('请选择上门取件时间')
    if (new Date(pickupRange.value[0]).getTime() >= new Date(pickupRange.value[1]).getTime()) throw new Error('取件结束时间须晚于开始时间')
    await ElMessageBox.confirm('下单后会通知顺丰收派员按预约时间上门，但租赁订单仍保持“已确认”。', '确认顺丰下单', { type: 'warning' })
    if (generation !== contextGeneration || props.disabled) return
    await props.beforeAction?.('CREATE')
    if (generation !== contextGeneration) return
    sent = true
    bookingUncertain.value = true; notifyState()
    const res = await createSfShipment(orderId, {
      ...form,
      sender: cloneAddress(form.sender), receiver: cloneAddress(form.receiver),
      pickupStartTime: pickupRange.value[0], pickupEndTime: pickupRange.value[1],
      insuredValue: insured.value ? form.insuredValue : null
    })
    if (generation !== contextGeneration) return
    currentShipment.value = res.data || null
    bookingUncertain.value = !currentShipment.value
    ElMessage.success(isBooked.value ? `顺丰下单成功：${currentShipment.value.waybillNo}` : '顺丰预约请求已提交，请查询结果；尚未实际发货')
    notifyState(); emit('changed')
  } catch (error) {
    if (generation !== contextGeneration || isDialogCancellation(error)) return
    notifyAuthError(error)
    ElMessage.error(error?.data?.msg || error?.message || '顺丰下单失败')
    if (sent) await refresh(false)
  } finally { if (generation === contextGeneration) submitting.value = false }
}

const saveDefaultSender = async () => {
  if (props.disabled || savingDefault.value || submitting.value) return
  const orderId = props.order.id
  const generation = contextGeneration
  try {
    validateAddress(form.sender, '寄件地址')
    savingDefault.value = true
    await props.beforeAction?.('SAVE_DEFAULT')
    if (generation !== contextGeneration) return
    await saveSfSenderDefault(orderId, cloneAddress(form.sender))
    if (generation !== contextGeneration) return
    ElMessage.success('已保存为该订单所属用户的默认寄件地址')
  } catch (error) {
    if (generation === contextGeneration) { notifyAuthError(error); ElMessage.error(error?.data?.msg || error?.message || '保存默认寄件地址失败') }
  } finally {
    if (generation === contextGeneration) savingDefault.value = false
  }
}

const cancelShipment = async () => {
  if (!currentShipment.value || props.disabled || cancelling.value || submitting.value) return
  const generation = contextGeneration
  const orderId = props.order.id
  const shipmentId = currentShipment.value.id
  cancelling.value = true
  try {
    await ElMessageBox.confirm(`仅取消顺丰寄件 ${currentShipment.value.waybillNo || ''}，租赁订单保持已确认。`, '确认取消寄件', { type: 'warning' })
    cancelling.value = true
    await props.beforeAction?.('CANCEL')
    if (generation !== contextGeneration || props.disabled) return
    bookingUncertain.value = true; notifyState()
    const res = await cancelSfShipment(orderId, shipmentId)
    if (generation !== contextGeneration) return
    currentShipment.value = res.data || null
    bookingUncertain.value = false; notifyState()
    ElMessage.success(currentShipment.value?.status === 'CANCELLED' ? '顺丰寄件已取消，请查询最新状态后继续' : '取消请求已提交，请查询寄件状态')
    dialogVisible.value = false
    emit('changed')
  } catch (error) {
    if (generation !== contextGeneration || isDialogCancellation(error)) return
    notifyAuthError(error)
    ElMessage.error(error?.data?.msg || error?.message || '取消寄件失败')
    await refresh(false)
  } finally {
    if (generation === contextGeneration) cancelling.value = false
  }
}

const confirmActualSend = () => {
  if (props.reservationOnly || props.disabled || !optionsVerified.value || bookingUncertain.value || hasPendingShipment.value || submitting.value || cancelling.value) return
  dialogVisible.value = false
  emit('confirm-send', props.order)
}
const disablePastDate = date => date.getTime() < Date.now() - 24 * 60 * 60 * 1000

watch([submitting, cancelling, savingDefault], notifyState)
onMounted(() => refresh(false))
onUnmounted(() => { contextGeneration++; refreshGeneration++ })
watch(() => props.order?.id, () => {
  contextGeneration++; refreshGeneration++; dialogVisible.value = false
  currentShipment.value = null; options.value = null; optionsVerified.value = false; bookingUncertain.value = false
  submitting.value = false; cancelling.value = false; savingDefault.value = false
  form.weightKg = 1; form.insuredValue = null; insured.value = false; form.remark = ''
  refresh(false)
})
watch(() => [props.order?.status, props.order?.trackingNoSend], () => refresh(false))
</script>

<style scoped>
.sf-mobile-pickup { display: grid; gap: 10px; width: 100%; min-width: 0; }
.sf-mobile-pickup label { display: grid; gap: 4px; font-size: 12px; color: var(--workbench-text-muted); }
.sf-mobile-pickup input { box-sizing: border-box; max-width: 100%; width: 100%; min-width: 0; min-height: 44px; border: 1px solid var(--workbench-divider); border-radius: 8px; background: var(--workbench-surface); color: var(--workbench-text); padding: 8px; font: inherit; }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.sf-shipment-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; }
.sf-status-tag { max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.sf-dialog-body { min-height: 180px; }
.shipment-summary, .address-card, .parcel-card { border: 1px solid var(--workbench-divider, var(--el-border-color-light)); background: var(--workbench-surface, var(--el-bg-color)); }
.shipment-summary { display: grid; grid-template-columns: 1fr auto; gap: 8px 16px; align-items: center; padding: 14px 16px; border-radius: 12px; }
.summary-kicker { display: block; margin-bottom: 3px; color: var(--workbench-text-muted, var(--el-text-color-secondary)); font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
.waybill-no { font-variant-numeric: tabular-nums; font-weight: 650; }
.shipment-error { grid-column: 1 / -1; margin: 0; color: var(--el-color-danger); font-size: 12px; }
.address-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
.address-card, .parcel-card { padding: 16px; border-radius: 14px; }
.section-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 14px; }
.section-heading h3 { margin: 0; color: var(--workbench-text, var(--el-text-color-primary)); font-size: 14px; }
.address-card :deep(.sf-address-fields) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.address-card :deep(.sf-address-field) { display: grid; gap: 5px; }
.address-card :deep(.sf-address-field:last-child) { grid-column: 1 / -1; }
.address-card :deep(.sf-address-field label) { color: var(--workbench-text-muted, var(--el-text-color-secondary)); font-size: 12px; }
.address-card :deep(.sf-address-field input) { box-sizing: border-box; width: 100%; height: 34px; padding: 0 10px; border: 1px solid var(--el-border-color); border-radius: 8px; outline: none; background: var(--el-fill-color-blank); color: var(--el-text-color-primary); transition-property: border-color, box-shadow; transition-duration: 120ms; }
.address-card :deep(.sf-address-field input:focus) { border-color: var(--el-color-primary); box-shadow: 0 0 0 2px var(--el-color-primary-light-8); }
.field-note { margin: 10px 0 0; color: var(--workbench-text-muted, var(--el-text-color-secondary)); font-size: 11px; line-height: 1.5; }
.parcel-card { margin-top: 12px; }
.parcel-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 12px; }
.pickup-field { grid-column: span 2; }
.parcel-card :deep(.el-select), .parcel-card :deep(.el-input-number), .parcel-card :deep(.el-date-editor) { width: 100%; }
@media (max-width: 767px) {
  .sf-mobile-pickup { display: grid; gap: 10px; width: 100%; min-width: 0; }
.sf-mobile-pickup label { display: grid; gap: 4px; font-size: 12px; color: var(--workbench-text-muted); }
.sf-mobile-pickup input { box-sizing: border-box; max-width: 100%; width: 100%; min-width: 0; min-height: 44px; border: 1px solid var(--workbench-divider); border-radius: 8px; background: var(--workbench-surface); color: var(--workbench-text); padding: 8px; font: inherit; }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.sf-shipment-actions { justify-content: flex-start; }
  .address-grid, .parcel-grid { grid-template-columns: 1fr; }
  .pickup-field { grid-column: auto; }
  .section-heading { flex-direction: column; }
  :global(.sf-shipment-dialog) { width: calc(100vw - 20px) !important; margin-top: 10px !important; }
}
</style>
