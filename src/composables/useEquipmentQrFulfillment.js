import { ref, reactive } from 'vue'
import { parseSendCost } from '@/utils/sendCost'
import { classifyScanCode } from '@/utils/scanCodes'

const id = value => String(value ?? '')
const statusOf = error => Number(error?.response?.status || error?.status || error?.code)
const clone = value => JSON.parse(JSON.stringify(value))
const stable = value => {
  if (Array.isArray(value)) return value.map(stable)
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
  return value
}
// Only the known SF backfill is allowed to change while its dialog is open.
const fingerprint = (order, sfBackfill = false) => JSON.stringify(stable(Object.fromEntries(
  Object.entries(order || {}).filter(([key]) => !sfBackfill || !['trackingNoSend', 'logisticsCompanyId', 'logisticsCompanyName', 'modifyTime'].includes(key))
)))
const emptyForm = () => ({ trackingNoSend: '', sendEstimateDays: 2, sendCost: 0, expressCode: '', senderAddressId: '' })
const ordinaryContext = '未找到有效绿色直发计划，请按普通寄回和仓库发货处理'

/** Same printed QR and legacy order APIs; no inventory, order or logistics write on load. */
export function createEquipmentQrFulfillment(deps) {
  const data = ref(null), staffMode = ref(false), loading = ref(false), errorMsg = ref('')
  const rental = ref(null), credential = ref(''), verifying = ref(false), verifyError = ref('')
  const actionOrder = ref(null), action = ref(''), preparing = ref(false), submitting = ref(false)
  const protectedDirect = ref(false), actionError = ref(''), uncertain = ref(false)
  const sourceOptions = ref(null), sendForm = reactive(emptyForm())
  const sfState = ref({ busy: false, verified: false, shipment: null }), sfSyncing = ref(false)
  let generation = 0, actionGeneration = 0, rentalGeneration = 0, token = '', baseline = null
  let sfReconcile = null, lastShipmentSignature
  const session = () => deps.sessionKey()
  const context = () => ({ generation, actionGeneration, session: session(), token })
  const current = c => c.generation === generation && c.session === session() && c.token === token
  const active = c => current(c) && c.actionGeneration === actionGeneration
  const checkActive = c => { if (!active(c)) throw new Error('设备或登录状态已变化，请重新扫码核对') }
  const closeAction = () => {
    actionGeneration++; action.value = ''; actionOrder.value = null; baseline = null
    Object.assign(sendForm, emptyForm()); sourceOptions.value = null
    sfState.value = { busy: false, verified: false, shipment: null }; sfSyncing.value = false; sfReconcile = null; lastShipmentSignature = undefined
  }
  const clear = () => {
    closeAction(); rentalGeneration++; data.value = null; staffMode.value = false
    rental.value = null; credential.value = ''; verifyError.value = ''; verifying.value = false
    preparing.value = false; submitting.value = false; protectedDirect.value = false
    actionError.value = ''; uncertain.value = false
  }
  const expire = async error => {
    if (statusOf(error) !== 401 && statusOf(error) !== 403) return
    if (statusOf(error) === 401) deps.onUnauthorized?.()
    await load(token, true)
  }
  async function load(nextToken, publicOnly = false) {
    token = String(nextToken || ''); generation++; clear()
    const c = context(); loading.value = true; errorMsg.value = ''
    if (!token) { errorMsg.value = '二维码无效，请重新扫描设备标签'; loading.value = false; return }
    try {
      if (!publicOnly && deps.loggedIn() && deps.hasPermission('equipment:query')) {
        try {
          const response = await deps.scanEquipment(token)
          if (!current(c)) return
          data.value = response.data; staffMode.value = true; return
        } catch (error) {
          if (!current(c)) return
          if (![401, 403].includes(statusOf(error)) && !error?.isAuthError) throw error
          if (statusOf(error) === 401) {
            deps.onUnauthorized?.()
            // logout can synchronously start a fresh public load via the host watch.
            if (!current(c)) return load(token, true)
          }
        }
      }
      const response = await deps.publicScanEquipment(token)
      if (current(c)) data.value = response.data
    } catch (error) {
      if (current(c)) errorMsg.value = error?.message || '设备信息读取失败，请重新扫码'
    } finally { if (current(c)) loading.value = false }
  }
  async function queryRental() {
    if (staffMode.value || verifying.value) return
    const value = credential.value.trim()
    if (!value) { verifyError.value = '请输入后 4 位或订单、免押、快递单号'; return }
    const c = context(), n = ++rentalGeneration
    verifying.value = true; verifyError.value = ''
    try {
      const response = await deps.publicScanRental(token, value)
      if (current(c) && n === rentalGeneration) rental.value = response.data
    } catch (error) {
      if (current(c) && n === rentalGeneration) verifyError.value = error?.isAuthError ? '查询凭证未通过，请核对后重试' : (error?.message || '凭证未匹配租约，请核对后重试')
    } finally { if (current(c) && n === rentalGeneration) verifying.value = false }
  }
  const permission = () => {
    if (!staffMode.value || !deps.loggedIn() || !deps.hasPermission('equipment:query') || !deps.hasPermission('rental-order:query') || !deps.hasPermission('rental-order:update') || !deps.hasPermission('rental-order:list')) throw new Error('请使用有订单列表、查看及修改权限的员工账号办理')
  }
  const validateIdentity = (order, wantedAction) => {
    if (!order || !data.value?.order || id(order.id) !== id(data.value.order.id)
      || !order.equipmentId || id(order.equipmentId) !== id(data.value.equipment?.id)
      || order.deleteStatus === true || order.deleteStatus === 1
      || order.status !== (wantedAction === 'SEND' ? 'CONFIRMED' : 'RETURNING')) {
      throw new Error('订单状态或设备关联已变化，请刷新后重新核对')
    }
  }
  async function readOrder(c, wantedAction, allowSfBackfill = false) {
    permission()
    const response = await deps.getOrder(data.value.order.id)
    checkActive(c); permission()
    validateIdentity(response.data, wantedAction)
    if (baseline && fingerprint(response.data, allowSfBackfill) !== fingerprint(baseline, allowSfBackfill)) throw new Error('订单内容已变化，旧表单已停止，请刷新后重新核对')
    return response.data
  }
  async function checkDirect(c, order) {
    // This read is required even when the lightweight QR summary contains no link IDs.
    const response = await deps.getOrderDirectShipContext(order.id, { windowDays: 14 })
    checkActive(c)
    const d = response.data
    if (!d || (d.currentOrder && id(d.currentOrder.id) !== id(order.id)) || (d.equipmentId && id(d.equipmentId) !== id(order.equipmentId))) throw new Error('直发排期依据已变化，请刷新后核对')
    if (d.plan || d.executable || (d.blockedReason && d.blockedReason !== ordinaryContext)
      || (action.value === 'SEND' && (order.directShipFromOrderId || order.directShipToOrderId || order.plannedIncomingDirectShip || order.plannedOutgoingDirectShip))) {
      protectedDirect.value = true
      throw new Error('该订单涉及受保护直发衔接，请前往运营计划核对办理')
    }
  }
  async function invalidate(error, c) {
    if (!active(c)) return
    actionError.value = error?.message || '核对失败，请刷新后重试'
    closeAction()
    await expire(error)
  }
  async function prepare(wantedAction) {
    if (preparing.value || submitting.value) throw new Error('正在处理中，请稍候')
    if (!['SEND', 'COMPLETE'].includes(wantedAction)) throw new Error('本工作台仅办理发货及验机完结')
    permission(); closeAction(); action.value = wantedAction
    const c = context(); preparing.value = true; actionError.value = ''; protectedDirect.value = false
    try {
      const order = await readOrder(c, wantedAction)
      await checkDirect(c, order)
      let source = null
      if (wantedAction === 'SEND' && order.pickupMethod !== 'SELF') {
        const response = await deps.getXianguanjiaShipOptions(order.id)
        checkActive(c); source = response.data
        if (!source || typeof source.linked !== 'boolean') throw new Error('店铺寄件配置未核对，请刷新后重试')
      }
      checkActive(c); baseline = clone(order); actionOrder.value = clone(order); sourceOptions.value = source
      Object.assign(sendForm, emptyForm(), {
        trackingNoSend: order.trackingNoSend || '', sendEstimateDays: order.sendEstimateDays ?? (order.pickupMethod === 'SELF' ? 1 : 2), sendCost: order.sendCost ?? 0,
        expressCode: source?.companies?.find(company => company.code === 'shunfeng')?.code || '',
        senderAddressId: source?.addresses?.find(address => address.isDefault)?.id || ''
      })
      return actionOrder.value
    } catch (error) { await invalidate(error, c); throw error }
    finally { if (current(c)) preparing.value = false }
  }
  function applyTracking(decoded) {
    if (!actionOrder.value || action.value !== 'SEND' || submitting.value || decoded?.codeType !== 'TRACKING') return false
    const parsed = classifyScanCode(decoded.code, 'tracking')
    if (!parsed) return false
    sendForm.trackingNoSend = parsed.code; return true
  }
  async function beforeSfAction() {
    const c = context()
    if (sfSyncing.value) throw new Error('正在核对顺丰回填，请稍候再办理')
    if (submitting.value || uncertain.value || action.value !== 'SEND') throw new Error('当前表单已停止，请刷新后核对')
    try { const order = await readOrder(c, 'SEND'); await checkDirect(c, order) }
    catch (error) { await invalidate(error, c); throw error }
  }
  async function reconcileSf(c) {
    try {
      const order = await readOrder(c, 'SEND', true)
      const response = await deps.getSfShipmentOptions(order.id); checkActive(c)
      const shipment = response.data?.currentShipment
      if (id(order.trackingNoSend) !== id(baseline.trackingNoSend)
        && !(shipment?.status === 'CREATED' && id(shipment.waybillNo) === id(order.trackingNoSend))
        && !(shipment == null && !order.trackingNoSend)) throw new Error('顺丰运单回填依据尚待核对，请刷新订单')
      await checkDirect(c, order)
      baseline = clone(order); actionOrder.value = clone(order)
      sendForm.trackingNoSend = order.trackingNoSend || ''
      // Appointment, cancellation and refresh never invoke the send endpoint.
    } catch (error) { await invalidate(error, c); throw error }
  }
  function afterSfChanged() {
    if (!actionOrder.value || action.value !== 'SEND') return Promise.resolve()
    if (sfReconcile) return sfReconcile
    const c = context(); sfSyncing.value = true
    const pending = reconcileSf(c).finally(() => {
      if (active(c)) { sfSyncing.value = false; sfReconcile = null }
    })
    sfReconcile = pending
    return pending
  }
  async function setSfState(state) {
    if (!actionOrder.value || action.value !== 'SEND') return
    sfState.value = state
    if (!state.verified) return
    const shipment = state.shipment
    const signature = JSON.stringify([shipment?.id, shipment?.status, shipment?.waybillNo])
    const changed = lastShipmentSignature !== undefined && lastShipmentSignature !== signature
    const backfilled = shipment?.status === 'CREATED' && id(shipment.waybillNo) !== id(baseline?.trackingNoSend)
    lastShipmentSignature = signature
    if (changed || backfilled) await afterSfChanged()
  }
  async function handleAuthError(error) {
    if ([401, 403].includes(statusOf(error))) await expire(error)
  }
  async function submitSend() {
    if (submitting.value || sfSyncing.value || sfState.value.busy || sfState.value.editing) throw new Error('正在处理中，请稍候')
    if (uncertain.value) throw new Error('上次请求结果待核对，请先刷新订单')
    if (!actionOrder.value || action.value !== 'SEND') throw new Error('请重新打开发货表单')
    const c = context(); submitting.value = true
    let sent = false
    try {
      const order = await readOrder(c, 'SEND'); await checkDirect(c, order)
      if (order.pickupMethod === 'SELF') {
        checkActive(c); sent = true; await deps.confirmSelfPickup(order.id)
      } else {
        const tracking = classifyScanCode(sendForm.trackingNoSend, 'tracking')
        if (!tracking) throw new Error('请输入有效寄件单号；设备二维码不是运单')
        const cost = parseSendCost(sendForm.sendCost, 0)
        if (!cost.valid) throw new Error(cost.message)
        const days = Number(sendForm.sendEstimateDays)
        if (sendForm.sendEstimateDays === '' || !Number.isInteger(days) || days < 0) throw new Error('发货时效须为非负整数')
        const source = await deps.getXianguanjiaShipOptions(order.id); checkActive(c)
        if (!source.data || typeof source.data.linked !== 'boolean') throw new Error('店铺寄件配置未核对')
        const company = source.data.companies?.find(item => item.code === sendForm.expressCode)
        if (source.data.linked && !company) throw new Error('来源店铺须选择有效快递公司')
        if (source.data.linked && source.data.addresses?.length && !source.data.addresses.some(item => id(item.id) === id(sendForm.senderAddressId))) throw new Error('来源店铺须选择有效发货地址')
        const sf = await deps.getSfShipmentOptions(order.id); checkActive(c)
        if (!sf.data) throw new Error('顺丰寄件状态未核对，请刷新重试')
        const shipment = sf.data.currentShipment
        if (shipment && (shipment.status !== 'CREATED' || !shipment.waybillNo)) throw new Error('顺丰下单结果待核对，请在运营计划查询后办理')
        if (shipment && shipment.waybillNo !== tracking.code) throw new Error('运单与已预约顺丰单号不一致，请核对或先取消预约')
        // Re-read after dependent options, just before the existing locked mutation.
        await readOrder(c, 'SEND'); checkActive(c); permission(); sent = true
        await deps.sendOrder(order.id, { trackingNoSend: tracking.code, sendEstimateDays: days, sendCost: cost.value,
          xianguanjiaExpressCode: source.data.linked ? sendForm.expressCode : undefined,
          xianguanjiaExpressName: source.data.linked ? company?.name : undefined,
          xianguanjiaSenderAddressId: source.data.linked ? sendForm.senderAddressId || undefined : undefined })
      }
      if (!active(c)) return false
      closeAction(); await load(token); return true
    } catch (error) {
      if (active(c)) {
        if (sent) { uncertain.value = true; actionError.value = '提交结果待核对，请刷新订单后再办理；请勿重复提交' }
        else if (/变化|关联/.test(error?.message || '')) await invalidate(error, c)
        await expire(error)
      }
      throw error
    } finally { if (current(c)) submitting.value = false }
  }
  async function submitComplete(payload) {
    if (submitting.value || uncertain.value) throw new Error('正在处理中或结果待核对，请刷新后办理')
    if (!actionOrder.value || action.value !== 'COMPLETE') throw new Error('请重新打开完结弹窗')
    const c = context(); submitting.value = true; let sent = false
    try {
      const order = await readOrder(c, 'COMPLETE'); await checkDirect(c, order); checkActive(c); permission()
      sent = true; const response = await deps.completeOrder(order.id, payload); checkActive(c)
      return { ...response, data: { ...(response.data || {}), status: 'SUCCEEDED' } }
    } catch (error) {
      if (active(c)) {
        if (sent) { uncertain.value = true; actionError.value = '完结结果待核对，请刷新订单后再办理' }
        else await invalidate(error, c)
        await expire(error)
      }
      throw error
    } finally { if (current(c)) submitting.value = false }
  }
  function dispose() { generation++; clear(); loading.value = false }
  return { data, staffMode, loading, errorMsg, rental, credential, verifying, verifyError, actionOrder, action,
    preparing, submitting, protectedDirect, actionError, uncertain, sendForm, sourceOptions, sfState, sfSyncing,
    load, queryRental, prepare, closeAction, applyTracking, beforeSfAction, afterSfChanged, setSfState, submitSend, submitComplete, handleAuthError, dispose }
}
