import { reactive } from 'vue'
import { parseSendCost } from '@/utils/sendCost'

export const scanWorkbenchPermissions = ['rental-order:update', 'rental-order:list', 'rental-order:query', 'equipment:query']
export const canUseScanWorkbench = (capability, hasPermission) => capability?.enabled === true && scanWorkbenchPermissions.every(hasPermission)
export const canQueryScanResult = (ownerId, currentUserId, hasPermission) => ownerId != null && currentUserId != null && String(ownerId) === String(currentUserId) && hasPermission('rental-order:update')
export const isDirectScanOrder = order => Boolean(order?.directShipToOrderId || order?.directShipFromOrderId || order?.plannedIncomingDirectShip || order?.plannedOutgoingDirectShip)
export const sfBlocksSend = shipment => !!shipment && !(shipment.status === 'CREATED' && shipment.waybillNo)
const emptyChecks = () => ({ deviceChecked: false, accessoriesChecked: false, recipientChecked: false, conditionOk: false, noFurtherCharges: false })
const emptyForm = () => ({ trackingNoSend: '', sendEstimateDays: 1, sendCost: 0, returnTrackingNo: '', returnEstimateDays: 1, inspectionNote: '', evidenceUrls: [], xianguanjiaExpressCode: '', xianguanjiaSenderAddressId: '' })
const contextFields = ['id', 'status', 'equipmentId', 'equipmentSn', 'pickupMethod', 'startDate', 'endDate', 'customerName', 'customerMobile', 'customerAddress', 'receiverName', 'receiverPhone', 'receiverAddress', 'accessorySummary', 'modifyTime', 'depositType', 'depositStatus', 'depositAmount', 'niuniuAccountId', 'niuniuSnapshotId', 'niuniuDepositNo', 'niuniuExternalStatus', 'trackingNoSend', 'trackingNoReturn', 'directShipToOrderId', 'directShipFromOrderId', 'plannedIncomingDirectShip', 'plannedOutgoingDirectShip']
const canonical = value => Array.isArray(value)
  ? value.map(canonical).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value
const fingerprint = order => JSON.stringify([...contextFields.map(key => canonical(order?.[key] ?? null)), canonical(order?.accessories || [])])
const message = error => error?.data?.msg || error?.message || '读取失败，请重试'
const same = (a, b) => a != null && b != null && String(a) === String(b)

/** Dependency injection keeps the workflow testable without a live backend. No implicit mutations. */
export function createScanWorkbench(api) {
  let epoch = 0
  let scanSequence = 0
  let lookupProof = null
  let disposed = false
  const state = reactive({
    intent: 'SEND', order: null, candidate: null, candidates: [], truncated: false,
    identity: null, checks: emptyChecks(), form: emptyForm(), cameraOpen: false,
    loading: false, busy: false, querying: false, error: '', result: null,
    sf: null, shipping: null, prerequisitesLoaded: false, pending: api.loadPending?.() || null
  })
  const locked = () => state.busy || !!state.pending
  const current = version => !disposed && version === epoch
  const clearVerification = () => {
    lookupProof = null
    state.cameraOpen = false
    state.identity = null
    state.checks = emptyChecks()
  }
  const reset = () => {
    epoch++; scanSequence++
    clearVerification()
    state.order = null; state.candidate = null; state.candidates = []; state.truncated = false
    state.form = emptyForm(); state.sf = null; state.shipping = null
    state.prerequisitesLoaded = false; state.loading = false; state.error = ''; state.result = null
  }
  const changeIntent = intent => {
    if (locked() || !['SEND', 'RECEIVE'].includes(intent)) return false
    reset(); state.intent = intent; return true
  }
  const loadPrerequisites = async (version = epoch) => {
    const order = state.order
    if (!order) return
    state.prerequisitesLoaded = false
    if (order.status !== 'CONFIRMED' || order.pickupMethod === 'SELF' || isDirectScanOrder(order)) {
      state.prerequisitesLoaded = true; return
    }
    try {
      const [sf, shipping] = await Promise.all([api.getSfShipmentOptions(order.id), api.getXianguanjiaShipOptions(order.id)])
      if (!current(version)) return
      state.sf = sf.data || {}; state.shipping = shipping.data || {}
      state.prerequisitesLoaded = true
    } catch (error) {
      if (current(version)) state.error = `寄件前置信息读取失败，请重试：${message(error)}`
    }
  }
  const selectOrder = async candidate => {
    if (locked()) return false
    const proof = lookupProof?.epoch === epoch && lookupProof.candidateIds.includes(String(candidate.order.id)) ? lookupProof.identity : null
    reset()
    const version = epoch
    state.loading = true
    try {
      const response = await api.getOrder(candidate.order.id)
      if (!current(version)) return false
      if (!response.data || !same(response.data.id, candidate.order.id)) throw new Error('订单详情身份不匹配')
      state.order = response.data; state.candidate = candidate
      if (proof && same(proof.equipmentId, response.data.equipmentId)) state.identity = proof
      state.form.trackingNoSend = response.data.trackingNoSend || ''
      state.form.returnTrackingNo = response.data.trackingNoReturn || ''
      state.form.sendCost = response.data.sendCost == null ? 0 : Number(response.data.sendCost)
      state.form.sendEstimateDays = response.data.sendEstimateDays == null ? 1 : Number(response.data.sendEstimateDays)
      state.form.returnEstimateDays = response.data.returnEstimateDays == null ? 1 : Number(response.data.returnEstimateDays)
      await loadPrerequisites(version)
      return true
    } catch (error) {
      if (current(version)) state.error = message(error)
      return false
    } finally { if (current(version)) state.loading = false }
  }
  const decode = async scan => {
    if (locked()) return
    state.cameraOpen = false
    if (!['TOKEN', 'SN', 'TRACKING'].includes(scan?.codeType) || !String(scan?.code || '').trim()) return
    if (scan.codeType === 'TRACKING' && state.intent !== 'RECEIVE') { state.error = '请扫描设备码，运单仅用于收货查询'; return }
    clearVerification()
    const version = epoch
    const sequence = ++scanSequence
    state.loading = true; state.error = ''
    try {
      const response = await api.resolve({ intent: state.intent, codeType: scan.codeType, code: scan.code })
      if (!current(version) || sequence !== scanSequence) return
      const data = response.data || {}
      state.candidates = data.candidates || []; state.truncated = !!data.truncated
      if (!state.order && scan.codeType !== 'TRACKING' && data.equipment?.id != null) {
        lookupProof = { epoch, candidateIds: state.candidates.map(item => String(item.order.id)),
          identity: { codeType: scan.codeType, code: scan.code, equipmentId: data.equipment.id } }
      }
      if (scan.codeType !== 'TRACKING' && state.order) {
        const match = state.candidates.find(item => same(item.order.id, state.order.id))
        if (match && same(data.equipment?.id, state.order.equipmentId)) {
          state.identity = { codeType: scan.codeType, code: scan.code, equipmentId: data.equipment.id }
          state.candidate = match
        } else state.error = '扫描设备与当前订单不匹配，请核对订单及实物'
      }
    } catch (error) { if (current(version) && sequence === scanSequence) state.error = message(error) }
    finally { if (current(version) && sequence === scanSequence) state.loading = false }
  }
  const prerequisites = () => {
    const order = state.order
    if (!order) return ['先扫描并选择订单']
    const list = []
    if (isDirectScanOrder(order) || state.candidate?.restrictions?.some(item => /DIRECT|直发/i.test(item))) list.push('此单属于租客直发，请进入运营计划的专用直发流程')
    if (!order.equipmentId) list.push('先在订单页绑定设备')
    if (!state.identity) list.push('请重新扫描当前实物设备，运单和预选订单不代表设备核验')
    if (order.status === 'PENDING') list.push('先在订单页确认订单，并补齐设备与免押信息')
    if (order.status === 'CONFIRMED' && order.pickupMethod !== 'SELF') {
      if (!state.prerequisitesLoaded) list.push('请重试读取顺丰及店铺寄件前置信息')
      if (sfBlocksSend(state.sf?.currentShipment)) list.push('顺丰预约结果待核实，请查询寄件状态；仅 CREATED 且有单号后可发货')
    }
    return list
  }
  const refreshOrder = async () => {
    const version = epoch
    const previous = state.order
    if (!previous) throw new Error('请先选择订单')
    const response = await api.getOrder(previous.id)
    if (!current(version)) throw new Error('订单上下文已变化，请重新核验')
    if (!response.data || fingerprint(previous) !== fingerprint(response.data)) {
      clearVerification(); state.order = response.data || null
      state.form = emptyForm(); state.prerequisitesLoaded = false
      throw new Error('订单状态或身份信息已变化，请重新扫描并核对')
    }
    state.order = response.data
    return response.data
  }
  const validate = (action, extra) => {
    const order = state.order
    const needs = prerequisites()
    if (needs.length) throw new Error(needs.join('；'))
    if (!state.checks.deviceChecked) throw new Error('请勾选实物设备核对')
    const statuses = { SEND: 'CONFIRMED', SELF_PICKUP: 'CONFIRMED', DELIVER: 'SHIPPED', RETURN: 'DELIVERED', COMPLETE: 'RETURNING' }
    if (statuses[action] && order.status !== statuses[action]) throw new Error('订单状态不满足该操作，请刷新')
    if (!['SEND', 'SELF_PICKUP', 'DELIVER', 'RETURN', 'COMPLETE', 'INSPECTION'].includes(action)) throw new Error('请选择有效操作')
    if (state.candidate?.allowedActions && !state.candidate.allowedActions.includes(action)) throw new Error('当前订单暂未开放此操作，请查看限制并补齐信息')
    if ((['SEND', 'SELF_PICKUP'].includes(action) ? 'SEND' : 'RECEIVE') !== state.intent) throw new Error('请先切换正确的收发意图并重新核验')
    if (['SEND', 'SELF_PICKUP', 'COMPLETE'].includes(action) && !state.checks.accessoriesChecked) throw new Error('请核对随机配件')
    if (['SEND', 'SELF_PICKUP'].includes(action) && !state.checks.recipientChecked) throw new Error('请核对客户及收货信息')
    if (action === 'SELF_PICKUP' && order.pickupMethod !== 'SELF') throw new Error('此订单不是自提订单')
    if (action === 'SEND') {
      if (order.pickupMethod === 'SELF') throw new Error('自提订单请使用确认已自提')
      if (!state.form.trackingNoSend.trim()) throw new Error('请扫描或填写发货单号')
      if (state.sf?.currentShipment?.status === 'CREATED' && state.form.trackingNoSend.trim() !== state.sf.currentShipment.waybillNo) throw new Error('发货单号与顺丰预约单号不一致，请刷新')
      const cost = parseSendCost(state.form.sendCost, 0)
      if (!cost.valid) throw new Error(cost.message)
      if (!Number.isInteger(Number(state.form.sendEstimateDays)) || Number(state.form.sendEstimateDays) < 0) throw new Error('发货时效须为非负整数')
      if (state.shipping?.linked && !state.form.xianguanjiaExpressCode) throw new Error('请选择店铺快递公司')
      if (state.shipping?.linked && state.shipping.addresses?.length && !state.form.xianguanjiaSenderAddressId) throw new Error('请选择店铺发货地址')
    }
    if (action === 'RETURN' && ((order.pickupMethod !== 'SELF' && !state.form.returnTrackingNo.trim()) || !Number.isInteger(Number(state.form.returnEstimateDays)) || Number(state.form.returnEstimateDays) < 0)) throw new Error('请填写退货单号及非负整数时效')
    if (action === 'COMPLETE' && (!state.checks.conditionOk || !state.checks.noFurtherCharges || !extra.holderUserId)) throw new Error('请确认验机、无需继续扣款并选择持有人')
    if (action === 'INSPECTION' && !state.form.inspectionNote.trim()) throw new Error('请填写验机异常说明')
  }
  const receiveResult = response => {
    const result = response?.data
    const pending = state.pending
    // A result for another key/order is not authority to unlock this operation.
    if (!result || !pending || result.requestId !== pending.payload.requestId || !same(result.orderId, pending.orderId)) throw new Error('查询结果身份不匹配，请继续查询原请求')
    state.result = result
    if (result.status === 'SUCCEEDED' || result.status === 'REJECTED') {
      api.savePending?.(null); state.pending = null; clearVerification()
      if (result.orderStatus && state.order) state.order.status = result.orderStatus
      if (result.status === 'SUCCEEDED') { state.form.inspectionNote = ''; state.form.evidenceUrls = [] }
      else state.error = result.message || '请求已被拒绝，请刷新订单并重新核验'
    }
    return result
  }
  const submitAction = async (action, extra = {}) => {
    if (locked()) throw new Error('原请求结果待确认，请查询原请求，勿重复提交')
    if (state.loading) throw new Error('正在读取订单，请稍后核验')
    state.busy = true
    let sent = false
    try {
      await refreshOrder()
      await loadPrerequisites()
      validate(action, extra)
      const company = state.shipping?.companies?.find(item => item.code === state.form.xianguanjiaExpressCode)
      const payload = JSON.parse(JSON.stringify({
        requestId: api.uuid(), action, expectedEquipmentId: state.order.equipmentId, expectedStatus: state.order.status,
        verificationCodeType: state.identity.codeType, verificationCode: state.identity.code,
        ...state.checks, ...state.form, xianguanjiaExpressName: company?.name || '',
        holderUserId: extra.holderUserId
      }))
      const pending = { orderId: state.order.id, payload }
      // Persist before making the call; failed storage means no mutation was sent.
      api.savePending?.(pending)
      state.pending = pending; sent = true
      return receiveResult(await api.submit(pending.orderId, payload))
    } catch (error) {
      if (sent) throw new Error(`操作结果待确认，请查询原请求：${message(error)}`)
      throw error
    } finally { state.busy = false }
  }
  const queryPending = async () => {
    if (!state.pending || state.querying || state.busy) return
    state.querying = true; state.error = ''
    try { return receiveResult(await api.query(state.pending.orderId, state.pending.payload.requestId)) }
    catch (error) { state.error = `原请求结果仍待确认：${message(error)}` }
    finally { state.querying = false }
  }
  const retryOriginal = async () => {
    if (!state.pending || state.result?.status !== 'NOT_FOUND' || state.busy || state.querying) return
    const pending = state.pending
    state.busy = true; state.error = ''
    try { return receiveResult(await api.submit(pending.orderId, JSON.parse(JSON.stringify(pending.payload)))) }
    catch (error) { state.result = null; state.error = `原请求结果仍待确认，请查询：${message(error)}` }
    finally { state.busy = false }
  }
  const acceptCompletionRecovery = result => {
    if (state.pending?.payload.action !== 'COMPLETE' || result?.status !== 'SUCCEEDED' ||
      result.requestId !== state.pending.payload.requestId || !same(result.orderId, state.pending.orderId)) return false
    receiveResult({ data: { ...result, action: 'COMPLETE', orderStatus: 'COMPLETED' } })
    return true
  }
  const dispose = () => { disposed = true; epoch++; scanSequence++; clearVerification() }
  return { state, locked, changeIntent, selectOrder, decode, refreshOrder, loadPrerequisites, prerequisites, submitAction, queryPending, retryOriginal, acceptCompletionRecovery, clearVerification, dispose }
}
