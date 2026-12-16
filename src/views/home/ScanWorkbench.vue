<template>
  <PageFrame class="scan-workbench">
    <PageHeader title="扫码收发工作台" description="扫码选单、核对实物与租期；每一步由你确认，不自动推进订单。" mobile-compact>
      <template #actions><el-button :disabled="uiLocked" @click="legacyVisible = true">旧版设备扫码</el-button></template>
    </PageHeader>

    <section v-if="state.pending" class="scan-card scan-card--attention" role="status" aria-live="polite">
      <h2>原请求结果待确认</h2>
      <p>请保留当前请求，不重复发起操作。网络中断不代表操作失败。功能入口关闭后，具备原请求查询权限的同一用户仍可查询结果。</p>
      <p class="scan-code">订单 {{ state.pending.orderId }} · {{ state.pending.payload.action }}<br>{{ state.pending.payload.requestId }}</p>
      <p v-if="state.result">{{ state.result.message || state.result.status }}</p>
      <el-button type="primary" :loading="state.querying" :disabled="state.busy || !pendingQueryAllowed" @click="wb.queryPending">查询原请求结果</el-button>
      <el-button v-if="state.result?.status === 'NOT_FOUND'" :loading="state.busy" :disabled="state.querying || !enabled" @click="wb.retryOriginal">使用原请求重试（同一编号与内容）</el-button>
      <CompletionRecoveryPanel v-if="state.pending.payload.action === 'COMPLETE' && state.result?.reasonCode === 'ORDER_ACTION_PENDING_REVIEW'"
        :order-id="state.pending.orderId" :pending="completionPendingReview(state.result)" :holder-user-id="state.pending.payload.holderUserId"
        :acknowledged="!!(state.pending.payload.deviceChecked && state.pending.payload.conditionOk && state.pending.payload.noFurtherCharges)"
        :disabled="state.busy || state.querying" @recovered="wb.acceptCompletionRecovery" @original-recovered="blockedRecovered" />
      <p>持续待确认时，请联系管理员核实服务端请求记录，不要用旧版入口重复同一操作。</p>
    </section>
    <section v-if="!state.pending && blockedReview" class="scan-card scan-card--attention">
      <CompletionRecoveryPanel :order-id="state.order?.id || state.result.orderId" :pending="blockedReview" @original-recovered="blockedRecovered" />
    </section>
    <el-alert v-if="state.error || notice" :title="state.error || notice" type="warning" :closable="false" show-icon />
    <el-alert v-if="state.result?.status === 'SUCCEEDED'" :title="state.result.action === 'INSPECTION' ? '验机记录已保存，订单状态保持不变；未执行完结或免押关闭。' : '操作已确认成功，请重新扫描核对后继续。'" type="success" :closable="false" />
    <section v-if="!enabled" class="scan-card">
      <h2>{{ capabilityLoading ? '正在检查工作台权限…' : '扫码收发暂未开放' }}</h2>
      <p>需要服务端启用功能，并具备订单列表、详情查询、更新和设备查询权限。旧版扫码入口保持可用。</p>
      <el-button :loading="capabilityLoading" @click="refreshCapability">重新检查</el-button>
    </section>

    <template v-else>
      <section class="scan-card" aria-label="选择收发意图">
        <div class="scan-tabs" role="tablist" aria-label="收发意图">
          <button v-for="tab in intents" :key="tab.value" type="button" role="tab" :aria-selected="state.intent === tab.value" :disabled="uiLocked" @click="changeIntent(tab.value)">{{ tab.label }}</button>
        </div>
        <p v-if="route.query.orderId" class="scan-muted">入口订单仅作预选提示，仍需扫描实物设备并核对。</p>
        <div class="scan-actions">
          <el-button type="primary" :disabled="uiLocked" @click="openScanner('device')">{{ state.order ? '扫描实物设备核验' : '扫描设备选订单' }}</el-button>
          <el-button v-if="state.intent === 'RECEIVE'" :disabled="uiLocked" @click="openScanner('lookupTracking')">扫退货运单查订单</el-button>
        </div>
      </section>

      <section v-if="state.candidates.length && !state.identity" class="scan-card" aria-label="候选订单">
        <h2>1 · 明确选择订单</h2>
        <p>共 {{ state.candidates.length }} 条候选；即使只有一单，也请核对后选择。</p>
        <el-alert v-if="state.truncated" title="结果已截断，请在订单页缩小范围；不要按首条猜测。" type="warning" :closable="false" />
        <button v-for="candidate in state.candidates" :key="candidate.order.id" class="scan-candidate" type="button" :disabled="uiLocked" @click="selectCandidate(candidate)">
          <strong>{{ candidate.order.orderNo || candidate.order.id }}</strong>
          <span>{{ candidate.order.customerName }} · {{ candidate.order.equipmentName }} · {{ statusLabel(candidate.order.status) }}</span>
          <span>租期 {{ candidate.order.startDate || '未登记' }} — {{ candidate.order.endDate || '未登记' }}</span>
          <span v-for="restriction in candidate.restrictions" :key="restriction" class="scan-muted">{{ restriction }}</span>
        </button>
      </section>
      <p v-else-if="searched && !state.order && !state.loading" role="status">未匹配到可操作订单。请检查码值、收发意图或进入订单页补齐信息。</p>
      <p v-if="state.loading" role="status">正在读取订单与寄件信息…</p>

      <template v-if="state.order">
        <section class="scan-card" aria-label="完整订单详情">
          <div class="scan-card-heading"><h2>2 · 核对完整订单</h2><el-tag>{{ statusLabel(state.order.status) }}</el-tag></div>
          <dl class="scan-details">
            <div><dt>订单</dt><dd>{{ state.order.orderNo }}</dd></div>
            <div><dt>设备</dt><dd>{{ state.order.equipmentName || '未绑定' }}<br>SN · {{ state.order.equipmentSn || '未登记' }}</dd></div>
            <div class="scan-full"><dt>租期</dt><dd>{{ state.order.startDate || '未登记' }} — {{ state.order.endDate || '未登记' }}</dd></div>
            <div class="scan-full"><dt>收货信息</dt><dd data-full-recipient>{{ recipientInfo }}</dd></div>
            <div><dt>随机配件</dt><dd>{{ state.order.accessorySummary || (state.order.accessories || []).map(item => `${item.accessoryName || item.name} × ${item.qty}`).join('、') || '未登记，请先补齐并核对实物' }}</dd></div>
            <div><dt>运营平台 / 店铺</dt><dd>{{ state.order.platformName || '未登记' }} / {{ state.order.platformMerchantName || state.order.sourceShopName || '未登记' }}</dd></div>
            <div><dt>免押平台 / 状态</dt><dd>{{ state.order.depositPlatformName || state.order.depositType || '未登记' }} / {{ state.order.depositStatus || '未登记' }}</dd></div>
            <div><dt>免押金额</dt><dd>{{ state.order.depositAmount == null ? '未登记' : `¥${state.order.depositAmount}` }}</dd></div>
            <div><dt>牛牛账号</dt><dd>{{ state.order.niuniuAccountName || state.order.niuniuAccountId || '未关联' }}</dd></div>
            <div><dt>牛牛免押号 / 外部状态</dt><dd>{{ state.order.niuniuDepositNo || '未关联' }} / {{ state.order.niuniuExternalStatus ?? '未登记' }}</dd></div>
            <div><dt>退货单号</dt><dd>{{ state.order.trackingNoReturn || '未登记' }}</dd></div>
          </dl>
          <p :class="state.identity ? 'scan-success' : 'scan-muted'">{{ state.identity ? '实物设备已匹配 · ' + state.identity.code : '尚未核验当前订单实物设备' }}</p>
          <div v-if="prerequisites.length || directContext" class="scan-prerequisites" role="status">
            <p v-for="item in prerequisites" :key="item">{{ item }}</p>
            <p v-if="directContext">此单有租客直发计划，请使用原运营计划的专用直发入口。</p>
            <div class="scan-actions">
              <el-button :disabled="uiLocked" @click="goOrder">去订单页补齐信息</el-button>
              <el-button v-if="directContext" :disabled="uiLocked" @click="router.push('/ops-plan')">进入专用直发流程</el-button>
              <el-button :disabled="uiLocked" @click="reloadOrder">刷新完整订单</el-button>
            </div>
          </div>
        </section>

        <template v-if="!directContext">
          <section class="scan-card" aria-label="实物检查清单">
            <h2>3 · 逐项检查</h2>
            <div class="scan-checks">
              <el-checkbox v-model="state.checks.deviceChecked" :disabled="uiLocked || !state.identity">实物设备与当前订单一致</el-checkbox>
              <el-checkbox v-model="state.checks.accessoriesChecked" :disabled="uiLocked || !state.identity">随机配件已逐项清点</el-checkbox>
              <el-checkbox v-if="state.intent === 'SEND'" v-model="state.checks.recipientChecked" :disabled="uiLocked || !state.identity">客户、电话和完整收货地址已核对</el-checkbox>
              <template v-else>
                <el-checkbox v-model="state.checks.conditionOk" :disabled="uiLocked || !state.identity">设备已回收且验机无误</el-checkbox>
                <el-checkbox v-model="state.checks.noFurtherCharges" :disabled="uiLocked || !state.identity">确认无需继续扣款</el-checkbox>
              </template>
            </div>
          </section>

          <section v-if="state.intent === 'SEND' && state.order.status === 'CONFIRMED'" class="scan-card" aria-label="发货准备">
            <h2>4 · {{ state.order.pickupMethod === 'SELF' ? '确认自提' : '寄件与实际发货' }}</h2>
            <template v-if="state.order.pickupMethod !== 'SELF'">
              <p>顺丰下单只是预约。待结果核实、实物交付承运商后，再确认实际发货。</p>
              <SfShipmentActions :key="state.order.id" :order="state.order" reservation-only :disabled="locked || photoBusy || preparing" :before-action="beforeSfAction" @state="onSfState" @changed="onSfChanged" />
              <el-form label-position="top" :disabled="uiLocked" class="scan-form">
                <el-form-item label="发货运单号" required><el-input v-model="state.form.trackingNoSend" placeholder="扫描或手工填写" /><el-button :disabled="uiLocked" @click="openScanner('sendTracking')">扫描运单</el-button></el-form-item>
                <el-form-item label="预计时效（天）"><el-input-number v-model="state.form.sendEstimateDays" :min="0" :precision="0" /></el-form-item>
                <el-form-item label="寄件成本（元，0–20）"><el-input-number v-model="state.form.sendCost" :min="0" :max="20" :precision="2" /></el-form-item>
                <el-form-item v-if="state.shipping?.linked" label="店铺快递公司" required><el-select v-model="state.form.xianguanjiaExpressCode" placeholder="请选择"><el-option v-for="company in state.shipping.companies || []" :key="company.code" :label="company.name" :value="company.code" /></el-select></el-form-item>
                <el-form-item v-if="state.shipping?.linked && state.shipping.addresses?.length" label="店铺发货地址" required><el-select v-model="state.form.xianguanjiaSenderAddressId" placeholder="请选择"><el-option v-for="address in state.shipping.addresses" :key="address.id" :label="address.label || [address.name, address.contactName, address.mobile, address.address].filter(Boolean).join(' ')" :value="address.id" /></el-select></el-form-item>
              </el-form>
            </template>
            <el-button type="primary" :disabled="!canSend" :loading="state.busy" @click="confirmAction(state.order.pickupMethod === 'SELF' ? 'SELF_PICKUP' : 'SEND')">{{ state.order.pickupMethod === 'SELF' ? '确认客户已自提' : '确认实际发货' }}</el-button>
          </section>

          <section v-if="state.intent === 'RECEIVE'" class="scan-card" aria-label="收货验机与状态推进">
            <h2>4 · 收货验机</h2>
            <p>有异常先保存验机记录。保存不改变订单状态，不关闭免押。</p>
            <el-form label-position="top" :disabled="uiLocked">
              <el-form-item label="验机记录 / 异常说明"><el-input v-model="state.form.inspectionNote" type="textarea" :rows="3" maxlength="2000" show-word-limit /></el-form-item>
              <el-form-item label="验机照片（选填）"><input type="file" accept="image/*" multiple :disabled="uiLocked" aria-label="上传验机照片" @change="uploadPhotos"></el-form-item>
            </el-form>
            <p v-if="photoBusy" role="status">正在上传照片；上传成功后才纳入本次记录。</p>
            <p v-if="photoError" role="alert">{{ photoError }} 请重新选择失败照片；已上传照片仍待提交保存。</p>
            <div class="scan-photos"><figure v-for="(url, index) in state.form.evidenceUrls" :key="url"><img :src="url" :alt="`待保存验机照片 ${index + 1}`"><figcaption>待保存 <button type="button" :disabled="uiLocked" @click="state.form.evidenceUrls.splice(index, 1)">移除</button></figcaption></figure></div>
            <el-button :disabled="uiLocked || !state.identity || !state.checks.deviceChecked || !state.form.inspectionNote.trim()" @click="confirmAction('INSPECTION')">保存验机记录（不完结）</el-button>
            <div v-if="state.order.status === 'SHIPPED'" class="scan-stage-action"><p>当前为已发货。仅在确认客户收到后，明确推进为已送达。</p><el-button :disabled="uiLocked || !state.identity || !state.checks.deviceChecked" @click="confirmAction('DELIVER')">确认客户已收到</el-button></div>
            <div v-if="state.order.status === 'DELIVERED'" class="scan-stage-action"><p>{{ state.order.pickupMethod === 'SELF' ? '自提订单：确认客户已当面归还，无需退货运单。' : '当前为已送达。确认客户已寄回，再登记退货运单。' }}</p><el-input v-model="state.form.returnTrackingNo" :disabled="uiLocked" placeholder="退货运单号" aria-label="退货运单号" /><el-button :disabled="uiLocked" @click="openScanner('returnTracking')">扫描退货单号</el-button><el-input-number v-model="state.form.returnEstimateDays" :disabled="uiLocked" :min="0" :precision="0" aria-label="退货时效" /><el-button :disabled="uiLocked || !state.identity || !state.checks.deviceChecked || (state.order.pickupMethod !== 'SELF' && !state.form.returnTrackingNo.trim())" @click="confirmAction('RETURN')">{{ state.order.pickupMethod === 'SELF' ? '确认客户已归还' : '确认已寄回' }}</el-button></div>
            <div v-if="state.order.status === 'RETURNING'" class="scan-stage-action"><p>正常回收：核对牛牛免押信息，选择持有人，并在标准完成弹窗再次确认。</p><el-button type="primary" :disabled="!canComplete" @click="openComplete">完成订单 / 核对免押</el-button></div>
          </section>
        </template>
      </template>
    </template>
    <ScanQrDialog v-if="enabled && !uiLocked" :key="`${state.order?.id || 'lookup'}-${state.intent}-${scanPurpose}`" v-model="state.cameraOpen" mode="capture" :capture-kind="scanPurpose === 'device' ? 'device' : 'tracking'" @decoded="onDecoded" />
    <ScanQrDialog v-if="!uiLocked" v-model="legacyVisible" />
    <OrderCompleteDialog ref="completeDialog" @recovered="wb.acceptCompletionRecovery" :submit-handler="completeHandler" :submission-locked="locked || !canComplete" />
  </PageFrame>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ScanQrDialog from '@/components/ScanQrDialog.vue'
import CompletionRecoveryPanel from '@/components/CompletionRecoveryPanel.vue'
import { completionPendingReview } from '@/utils/completionRecovery'
import OrderCompleteDialog from '@/components/OrderCompleteDialog.vue'
import SfShipmentActions from '@/components/SfShipmentActions.vue'
import { useUserStore } from '@/store/user'
import { useScanWorkbenchCapability } from '@/composables/useScanWorkbenchCapability'
import { createScanWorkbench, isDirectScanOrder, sfBlocksSend, canQueryScanResult } from '@/composables/useScanWorkbench'
import { getOrder, getSfShipmentOptions, getXianguanjiaShipOptions } from '@/api/order'
import { resolveScan, submitScanAction, getScanActionResult } from '@/api/scanWorkbench'
import { uploadFile } from '@/api/oss'
import { compressForUpload } from '@/utils/mediaCompress'
import { createScanRequestId } from '@/utils/scanCodes'

const router = useRouter()
const route = useRoute()
const user = useUserStore()
const { enabled, loading: capabilityLoading, refresh: refreshCapability } = useScanWorkbenchCapability()
const ownerUserId = user.userInfo?.id
const pendingQueryAllowed = computed(() => canQueryScanResult(ownerUserId, user.userInfo?.id, permission => user.hasPermission(permission)))
const storageKey = `scan-workbench:pending:${ownerUserId}`
const wb = createScanWorkbench({
  getOrder, getSfShipmentOptions, getXianguanjiaShipOptions,
  resolve: resolveScan, submit: submitScanAction, query: getScanActionResult,
  uuid: createScanRequestId,
  savePending: value => value ? sessionStorage.setItem(storageKey, JSON.stringify(value)) : sessionStorage.removeItem(storageKey),
  loadPending: () => { try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null') } catch { return null } }
})
const state = wb.state
const legacyVisible = ref(false)
const completeDialog = ref(null)
const scanPurpose = ref('device')
const searched = ref(false)
const notice = ref('')
const photoBusy = ref(false)
const photoError = ref('')
const preparing = ref(false)
const sfBusy = ref(false)
const sfVerified = ref(false)
const sfUncertain = ref(false)
let uploadGeneration = 0
const blockedReview = computed(() => state.result?.status === 'REJECTED' ? completionPendingReview(state.result) : null)
const blockedRecovered = result => {
  if (result.status !== 'SUCCEEDED' || result.requestId !== blockedReview.value?.requestId ||
      String(result.orderId) !== String(blockedReview.value?.orderId)) return
  wb.clearContext(); notice.value = '原异常订单已处理；本单尚未完成，请重新扫描核对。'
}
const locked = computed(() => wb.locked())
const uiLocked = computed(() => locked.value || photoBusy.value || preparing.value || sfBusy.value || state.loading)
const directContext = computed(() => isDirectScanOrder(state.order) || route.query.direct === '1' || state.candidate?.restrictions?.some(item => /DIRECT|直发/i.test(item)))
const prerequisites = computed(() => wb.prerequisites())
const recipientInfo = computed(() => [state.order?.customerName, state.order?.customerMobile, state.order?.customerAddress].filter(Boolean).join(' ') || '收货信息未登记，请到订单页补齐')
const intents = [{ value: 'SEND', label: '发货 / 自提' }, { value: 'RECEIVE', label: '收货 / 验机' }]
const statusLabel = value => ({ PENDING: '待确认', CONFIRMED: '已确认', SHIPPED: '已发货', DELIVERED: '已送达', RETURNING: '退货中', COMPLETED: '已完成', CANCELLED: '已取消' }[value] || value)
const checksReady = computed(() => !!state.identity && state.checks.deviceChecked && state.checks.accessoriesChecked && !uiLocked.value && !directContext.value && enabled.value)
const canSend = computed(() => checksReady.value && state.checks.recipientChecked && (state.order?.pickupMethod === 'SELF' || (sfVerified.value && !sfUncertain.value && !sfBlocksSend(state.sf?.currentShipment) && !!state.form.trackingNoSend.trim() && state.prerequisitesLoaded)))
const canComplete = computed(() => checksReady.value && state.checks.conditionOk && state.checks.noFurtherCharges)
const changeIntent = intent => { if (!uiLocked.value) { wb.changeIntent(intent); searched.value = false; notice.value = '' } }
const selectCandidate = candidate => { if (!uiLocked.value) return wb.selectOrder(candidate) }
const reloadOrder = () => selectCandidate({ ...(state.candidate || {}), order: state.order })
const goOrder = () => router.push({ path: '/order/list', query: { keyword: state.order?.orderNo || '' } })
const openScanner = purpose => { if (uiLocked.value) return; scanPurpose.value = purpose; state.cameraOpen = true }
const onDecoded = scan => {
  state.cameraOpen = false
  if (uiLocked.value || !enabled.value) return
  if (scanPurpose.value === 'sendTracking' || scanPurpose.value === 'returnTracking') {
    if (scan.codeType !== 'TRACKING') return
    state.form[scanPurpose.value === 'sendTracking' ? 'trackingNoSend' : 'returnTrackingNo'] = scan.code
    return
  }
  searched.value = true
  return wb.decode(scan)
}
const onSfState = event => {
  sfBusy.value = !!event.busy; sfVerified.value = !!event.verified
  sfUncertain.value = !event.verified || sfBlocksSend(event.shipment)
  if (state.sf) state.sf = { ...state.sf, currentShipment: event.shipment }
  if (event.verified && event.shipment?.status === 'CREATED') state.form.trackingNoSend = event.shipment.waybillNo || ''
}
const onSfChanged = async () => {
  const candidate = state.candidate
  const order = state.order
  wb.clearVerification()
  if (order && !locked.value) await wb.selectOrder({ ...candidate, order })
  notice.value = '寄件信息已刷新，请重新扫描设备并核对清单；订单尚未实际发货。'
}
const beforeSfAction = async action => {
  if (!enabled.value || locked.value || directContext.value) throw new Error('请先确认权限、原请求结果及订单流程')
  state.cameraOpen = false
  await wb.refreshOrder()
  if (action === 'CREATE' && (!state.identity || !state.checks.deviceChecked || !state.checks.accessoriesChecked || !state.checks.recipientChecked)) throw new Error('预约前请扫描实物设备，核对设备、配件及收件人清单')
}
const confirmAction = async action => {
  if (uiLocked.value || !enabled.value || directContext.value) return
  if (action === 'SEND' && (!sfVerified.value || sfUncertain.value)) return
  const labels = { SEND: '实物已交付承运商，确认实际发货？', SELF_PICKUP: '确认客户已经领取设备？', DELIVER: '确认客户已收到设备？', RETURN: '确认客户已寄回并登记此退货单号？', INSPECTION: '保存验机记录？本操作保持订单状态，不完结免押。' }
  preparing.value = true; notice.value = ''
  try {
    await ElMessageBox.confirm(action === 'RETURN' && state.order?.pickupMethod === 'SELF' ? '确认客户已当面归还设备？' : labels[action], '请再次确认', { type: 'warning' })
    if (!enabled.value) return
    await wb.submitAction(action)
  } catch (error) { if (!['cancel', 'close'].includes(error)) notice.value = error?.message || '操作未完成，请核对后重试' }
  finally { preparing.value = false }
}
const openComplete = async () => {
  if (!canComplete.value) return
  preparing.value = true
  try { await wb.refreshOrder(); await completeDialog.value?.open(state.order) }
  catch (error) { notice.value = error.message }
  finally { preparing.value = false }
}
const completeHandler = async (id, data) => {
  if (!enabled.value || directContext.value || String(id) !== String(state.order?.id)) throw new Error('订单上下文已变化，请重新核验')
  return { data: await wb.submitAction('COMPLETE', data) }
}
const uploadPhotos = async event => {
  if (uiLocked.value || !enabled.value) return
  const files = [...(event.target.files || [])]; event.target.value = ''
  const generation = ++uploadGeneration
  photoBusy.value = true; photoError.value = ''
  try {
    if (state.form.evidenceUrls.length + files.length > 8) throw new Error('单次最多保存 8 张验机照片')
    for (const file of files) {
      if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw new Error(`${file.name} 请使用 20MB 以内图片`)
      const source = await compressForUpload(file)
      if (generation !== uploadGeneration) return
      const response = await uploadFile(source)
      if (generation !== uploadGeneration) return
      const url = response?.data?.url
      if (!url || typeof url !== 'string') throw new Error(`${file.name} 未收到有效上传结果`)
      state.form.evidenceUrls.push(url)
    }
  } catch (error) { if (generation === uploadGeneration) photoError.value = error.message || '照片上传失败，未保存记录。' }
  finally { if (generation === uploadGeneration) photoBusy.value = false }
}
watch(() => [state.order?.id, state.intent], () => {
  uploadGeneration++; photoBusy.value = false; photoError.value = ''; legacyVisible.value = false
  completeDialog.value?.close?.()
  sfVerified.value = false; sfUncertain.value = false; sfBusy.value = false
}, { flush: 'sync' })
watch(() => [enabled.value, route.query.orderId, route.query.intent], async ([allowed, id, intent]) => {
  if (locked.value) return
  wb.changeIntent(intent === 'RECEIVE' ? 'RECEIVE' : 'SEND')
  if (allowed && id) await wb.selectOrder({ order: { id } })
}, { immediate: true })
watch(enabled, allowed => { if (!allowed) { wb.clearVerification(); completeDialog.value?.close?.(); legacyVisible.value = false; uploadGeneration++; photoBusy.value = false } }, { flush: 'sync' })
onBeforeRouteUpdate(() => !uiLocked.value)
onBeforeRouteLeave(() => {
  if (state.busy || photoBusy.value || sfBusy.value || preparing.value) return false
  state.cameraOpen = false
  return true
})
onBeforeUnmount(() => { uploadGeneration++; wb.dispose() })
</script>

<style scoped>
.scan-workbench { max-width: 920px; margin-inline: auto; gap: 16px; }
.scan-card { min-width: 0; padding: 20px; border: 1px solid var(--workbench-divider); border-radius: 16px; background: var(--workbench-surface); }
.scan-card h2 { margin: 0 0 12px; font-size: 17px; color: var(--workbench-text); }
.scan-card p { font-size: 13px; line-height: 1.65; overflow-wrap: anywhere; }
.scan-card--attention { border-color: var(--el-color-warning); }
.scan-card-heading { display: flex; justify-content: space-between; gap: 12px; }
.scan-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
.scan-tabs button, .scan-candidate { border: 1px solid var(--workbench-divider); border-radius: 10px; background: var(--workbench-surface-raised); color: var(--workbench-text); font: inherit; min-height: 44px; padding: 12px; cursor: pointer; }
.scan-tabs button[aria-selected="true"] { color: var(--workbench-primary); border-color: var(--workbench-primary); font-weight: 700; }
.scan-candidate { display: grid; gap: 6px; width: 100%; text-align: left; margin-top: 10px; overflow-wrap: anywhere; }
.scan-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.scan-actions .el-button { margin-left: 0; }
.scan-details { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 0; }
.scan-details div { min-width: 0; }
.scan-details dt { color: var(--workbench-text-muted); font-size: 12px; margin-bottom: 5px; }
.scan-details dd { margin: 0; color: var(--workbench-text); font-size: 14px; white-space: normal; overflow-wrap: anywhere; line-height: 1.7; }
.scan-full { grid-column: 1 / -1; }
.scan-muted { color: var(--workbench-text-muted); }
.scan-success { color: var(--el-color-success); }
.scan-code { font-family: monospace; }
.scan-checks { display: grid; gap: 10px; }
.scan-checks :deep(.el-checkbox) { white-space: normal; height: auto; min-height: 36px; margin: 0; }
.scan-checks :deep(.el-checkbox__label) { white-space: normal; line-height: 1.6; }
.scan-prerequisites, .scan-stage-action { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--workbench-divider); }
.scan-form { margin-top: 16px; }
.scan-stage-action { display: flex; flex-wrap: wrap; gap: 8px; }
.scan-stage-action p { flex-basis: 100%; }
.scan-photos { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 12px; }
.scan-photos figure { margin: 0; font-size: 12px; }
.scan-photos img { width: 96px; height: 96px; border-radius: 8px; object-fit: cover; }
.scan-photos button { min-height: 32px; }
.scan-workbench input[type=file] { max-width: 100%; }
@media (max-width: 767px) {
  .scan-card { padding: 16px; border-radius: 12px; }
  .scan-details { grid-template-columns: 1fr; gap: 12px; }
  .scan-card :deep(.el-button) { min-height: 44px; height: auto; white-space: normal; line-height: 1.5; margin-left: 0; }
  .scan-card :deep(.el-select), .scan-card :deep(.el-input-number) { width: 100%; }
  .scan-card :deep(.el-form-item__content) { gap: 8px; }
}
</style>
