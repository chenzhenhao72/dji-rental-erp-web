<template>
  <main class="scan-page" v-loading="loading">
    <div class="scan-card" :class="{ 'scan-card--staff': staffMode }">
      <header class="scan-brand"><span class="brand-mark">D</span><div><strong>DJI 租赁</strong><span>{{ staffMode ? '设备扫码工作台' : '设备查询与使用指南' }}</span></div><span class="mode-label">{{ staffMode ? '员工工作台' : '客户查询' }}</span></header>
      <el-alert v-if="errorMsg" :title="errorMsg" type="error" show-icon :closable="false" />
      <template v-else-if="staffMode && data">
        <section class="eq-head staff-equipment">
          <div class="eq-tags"><el-tag effect="plain">{{ equipmentStatusText(data.equipment?.status) }}</el-tag><span class="eyebrow">已识别设备</span></div>
          <h1 class="eq-name">{{ data.equipment?.name || '—' }}</h1>
          <p class="eq-sn">SN：{{ data.equipment?.sn || '—' }}</p>
          <p class="equipment-meta">{{ data.equipment?.categoryName || '未登记机型' }} · 当前持有：{{ data.equipment?.currentHolderName || '未登记' }}</p>
        </section>
        <section class="staff-order" v-if="data.order">
          <div class="section-heading"><h2>关联订单</h2><el-tag effect="plain" round>{{ orderStatusText(data.order.status) }}</el-tag></div>
          <p class="order-number">{{ data.order.orderNo }}</p>
          <div class="rows">
            <div class="row"><span class="k">租客</span><span class="v">{{ data.order.customerName || '—' }} · {{ data.order.customerMobile || '—' }}</span></div>
            <div class="row"><span class="k">租期</span><span class="v">{{ data.order.startDate }} 至 {{ data.order.endDate }}</span></div>
            <div class="row"><span class="k">寄件单号</span><span class="v">{{ data.order.trackingNoSend || '尚未录入' }}</span></div>
            <div class="row"><span class="k">寄回单号</span><span class="v">{{ data.order.trackingNoReturn || '尚未录入' }}</span></div>
          </div>
          <div v-if="data.order.accessories?.length" class="accessory-line"><b>随租配件</b><span v-for="(item, i) in data.order.accessories" :key="i">{{ item.name || item.accessoryName || '配件' }} × {{ item.qty }}</span></div>
        </section>
        <div v-else class="empty-order">{{ data.orderRestricted ? '关联订单不在你的可见范围内，请联系有权限的运营人员。' : '当前没有关联的进行中订单，暂无发货或验机完结任务。' }}</div>
        <section class="work-actions" aria-label="扫码办理">
          <h2>选择办理事项</h2>
          <div class="task-grid">
            <div class="task-card"><span class="task-symbol"><Van /></span><h3>发货</h3><p>顺丰预约回填或扫描运单；自提按原流程确认。</p><el-button class="act" type="primary" :disabled="!canSend || preparing || uncertain" :loading="preparing && action === 'SEND'" @click="openSend">办理发货</el-button><small>{{ canSend ? '下单预约 ≠ 已发货' : taskReason('SEND') }}</small></div>
            <div class="task-card"><span class="task-symbol task-symbol--green"><CircleCheck /></span><h3>验机完结</h3><p>设备收回并验机无误后，按原完成订单流程办理。</p><el-button class="act" type="success" plain :disabled="!canComplete || preparing || uncertain" :loading="preparing && action === 'COMPLETE'" @click="openComplete">验机并完成订单</el-button><small>{{ canComplete ? '核对持有人及免押状态' : taskReason('COMPLETE') }}</small></div>
          </div>
        </section>
        <el-alert v-if="actionError" :title="actionError" type="warning" show-icon :closable="false" />
        <el-button v-if="protectedDirect" class="ops-link" type="primary" plain @click="goOpsPlan">前往运营计划办理直发</el-button>
        <p class="work-hint">办理前会重新核对订单与本设备。送达、寄回及直发请在运营计划办理。</p>
        <nav class="staff-nav"><el-button plain @click="scanVisible = true">继续扫下一台</el-button><el-button plain @click="refresh">刷新订单</el-button><el-button link @click="backToConsole">返回后台</el-button><el-button link @click="logout">退出员工登录</el-button></nav>
      </template>
      <!-- ══════════ 客户视图：未登录 ══════════ -->
      <template v-else-if="data">
        <div class="eq-head">
          <div class="eq-name">{{ data.equipment?.name || data.guide?.categoryName || '租赁设备' }}</div>
          <div class="eq-sn">机身编号 {{ data.equipment?.sn || '—' }}</div>
        </div>

        <div class="sec-title">验机情况</div>
        <div class="rows">
          <div class="row"><span class="k">机型</span><span class="v">{{ data.guide?.categoryName || '—' }}</span></div>
          <div class="row"><span class="k">激活日期</span><span class="v">{{ data.equipment?.activateDate || '—' }}</span></div>
          <div class="row"><span class="k">保修截止</span><span class="v">{{ data.equipment?.warrantyEnd || '—' }}</span></div>
          <div v-if="data.equipment?.description" class="row">
            <span class="k">机况说明</span><span class="v wrap">{{ data.equipment.description }}</span>
          </div>
        </div>


        <div class="sec-title">我的归还时间</div>
        <div v-if="!data.hasActiveRental" class="muted">这台设备暂无可查询的租约记录。</div>
        <template v-else-if="!rental">
          <!-- 码贴在机身上谁都能扫，租期属于个人信息，先验手机号后四位 -->
          <div class="verify-tip">
            为保护隐私，请输入<b>手机号后 4 位</b>（下单手机号 / 免押手机号均可）或<b>身份证后 4 位</b>；
            也可以用<b>订单号</b>、<b>免押号</b>、包裹上的<b>快递单号</b>
          </div>
          <div class="verify-box">
            <el-input
              v-model="credential"
              maxlength="40"
              placeholder="后 4 位，或订单号 / 免押号 / 快递单号"
              size="large"
              clearable
              @keyup.enter="queryRental"
            />
            <el-button type="primary" size="large" :loading="verifying" @click="queryRental">查询</el-button>
          </div>
          <div v-if="verifyError" class="verify-error">{{ verifyError }}</div>
        </template>
        <template v-else>
          <div class="rows">
            <div class="row"><span class="k">租期</span><span class="v">{{ rental.startDate }} ~ {{ rental.endDate }}</span></div>
            <div class="row"><span class="k">归还截止</span><span class="v">{{ rental.returnDeadline }} 中午 12 点前寄回</span></div>
            <div class="row">
              <span class="k">{{ rentalFinished ? '状态' : '剩余' }}</span>
              <span class="v" :class="!rentalFinished && rental.overdue ? 'danger' : ''">{{ daysLeftText }}</span>
            </div>
          </div>
          <!-- 已完结的单还会被查到（客户寄回后仍会回来确认），
               这时再弹「请尽快寄回」就成了错误提醒 -->
          <el-alert
            v-if="rental.overdue && !rentalFinished"
            title="已超过租期，请尽快安排寄回，以免产生超期费用"
            type="warning" show-icon :closable="false"
          />

          <!-- 出库前拍的实机凭证。凭证里可能带快递面单，所以只在验证过手机号后才展示 -->
          <div class="sec-title">实机记录</div>
          <div v-if="rental.inspectionMedia?.length" class="media-list">
            <template v-for="url in rental.inspectionMedia" :key="url">
              <video v-if="isVideo(url)" :src="url" class="media-item" controls playsinline preload="metadata" />
              <img v-else :src="url" class="media-item" @click="previewUrl = url" />
            </template>
          </div>
          <!-- 说清楚是「没传」而不是「没加载出来」，免得客户以为页面坏了 -->
          <div v-else class="muted">这台设备暂无实机记录。</div>
        </template>

        <!-- 机型说明：章节由后台自由配置，每章由文字/图片/视频块组成 -->
        <template v-for="(section, si) in data.guide?.sections || []" :key="si">
          <div v-if="section.title" class="sec-title">{{ section.title }}</div>
          <div v-for="(block, bi) in section.blocks || []" :key="bi" class="blk">
            <div v-if="block.type === 'text'" class="rich">{{ block.content }}</div>
            <template v-else-if="block.type === 'video'">
              <video :src="block.url" class="blk-media" controls playsinline preload="metadata" />
              <div v-if="block.caption" class="blk-caption">{{ block.caption }}</div>
            </template>
            <template v-else-if="block.type === 'image'">
              <img :src="block.url" class="blk-media" @click="previewUrl = block.url" />
              <div v-if="block.caption" class="blk-caption">{{ block.caption }}</div>
            </template>
          </div>
        </template>
      </template>
    </div>
    <el-image-viewer v-if="previewUrl" :url-list="[previewUrl]" @close="previewUrl = ''" />
    <ScanQrDialog v-model="scanVisible" />
    <ScanQrDialog v-if="actionOrder && action === 'SEND'" v-model="waybillVisible" mode="capture" capture-kind="tracking" @decoded="onDecoded" />
    <el-dialog v-if="actionOrder && action === 'SEND'" v-model="sendVisible" class="workbench-sheet workbench-sheet--standard qr-send-dialog" :title="isSelf ? '确认已自提' : '办理邮寄发货'" width="560px" append-to-body destroy-on-close :close-on-click-modal="false" :close-on-press-escape="false" :show-close="!shippingBusy" :before-close="closeSend">
      <div class="shipping-identity"><strong>{{ actionOrder.equipmentName || data?.equipment?.name }}</strong><span>SN：{{ data?.equipment?.sn }}</span><span>订单：{{ actionOrder.orderNo }}</span></div>
      <div class="shipping-recipient" data-full-recipient><b>{{ actionOrder.customerName }}　{{ actionOrder.customerMobile }}</b><p>{{ actionOrder.customerAddress || (isSelf ? '自提订单，无需寄送地址' : '收货地址尚未登记') }}</p></div>
      <div v-if="actionOrder.accessories?.length" class="accessory-line"><b>随租配件</b><span v-for="(item, i) in actionOrder.accessories" :key="i">{{ item.name || item.accessoryName || `配件 ${item.accessoryId}` }} × {{ item.qty }}</span></div>
      <template v-if="!isSelf">
        <section class="shipping-method"><h3>方式一 · 顺丰预约下单</h3><p>下单后回填运单，订单仍为已确认；实物寄出后再确认发货。</p><SfShipmentActions :order="actionOrder" reservation-only :disabled="submitting || uncertain || sfSyncing" :mutation-disabled="submitting || uncertain || sfSyncing" :before-action="flow.beforeSfAction" @state="onSfState" @auth-error="flow.handleAuthError" @changed="afterSfChanged" /></section>
        <section class="shipping-method"><h3>方式二 · 扫描或录入运单</h3><el-form label-position="top" :disabled="shippingBusy || uncertain">
          <el-form-item label="寄件单号" required><div class="waybill-input"><el-input v-model="sendForm.trackingNoSend" placeholder="扫描或手工填写运单号" maxlength="64" clearable /><el-button @click="waybillVisible = true">扫描运单</el-button></div></el-form-item>
          <div class="shipping-fields"><el-form-item label="发货时效（天）"><el-input-number v-model="sendForm.sendEstimateDays" :min="0" :precision="0" controls-position="right" /></el-form-item><el-form-item label="寄件成本（元）"><el-input-number v-model="sendForm.sendCost" :min="0" :precision="2" controls-position="right" /></el-form-item></div>
          <el-form-item v-if="sourceOptions?.linked" label="来源店铺快递公司" required><el-select v-model="sendForm.expressCode" placeholder="请选择快递公司" filterable><el-option v-for="item in sourceOptions.companies" :key="item.code" :label="item.alias ? `${item.name}（${item.alias}）` : item.name" :value="item.code" /></el-select></el-form-item>
          <el-form-item v-if="sourceOptions?.linked && sourceOptions.addresses?.length" label="来源店铺发货地址" required><el-select v-model="sendForm.senderAddressId" placeholder="请选择发货地址"><el-option v-for="item in sourceOptions.addresses" :key="item.id" :label="`${item.label}（${item.contactName} ${item.contactMobile}）`" :value="item.id" /></el-select></el-form-item>
        </el-form></section>
        <el-alert v-if="sfBlocked" title="顺丰请求正在处理或结果待核对，请先查询结果，暂不确认发货。" type="warning" :closable="false" show-icon />
        <p class="work-hint">识别运单只回填，不自动提交。摄像头未开启时可手工录入。</p>
      </template>
      <el-alert v-else title="确认客户已领取实物设备后，订单按原流程变为已送达；无需顺丰下单或运单。" type="info" :closable="false" show-icon />
      <el-alert v-if="actionError" :title="actionError" type="warning" :closable="false" show-icon />
      <template #footer><el-button :disabled="shippingBusy" @click="closeSend()">取消</el-button><el-button type="primary" :loading="submitting" :disabled="shippingBusy || sfBlocked || uncertain" @click="confirmSend">{{ isSelf ? '确认已自提' : '确认实际发货' }}</el-button></template>
    </el-dialog>
    <OrderCompleteDialog v-if="staffMode && actionOrder && action === 'COMPLETE'" ref="orderCompleteRef" :submit-handler="submitComplete" :submission-locked="uncertain" @completed="refresh" />
  </main>
</template>

<script setup>
import { ref, computed, nextTick, watch, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Van, CircleCheck } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'
import { scanEquipment, publicScanEquipment, publicScanRental } from '@/api/equipment'
import { getOrder, sendOrder, confirmSelfPickup, completeOrder, getOrderDirectShipContext, getXianguanjiaShipOptions, getSfShipmentOptions } from '@/api/order'
import { getOrderStatusText, getEquipmentStatusText } from '@/constants/status'
import { createEquipmentQrFulfillment } from '@/composables/useEquipmentQrFulfillment'
import ScanQrDialog from '@/components/ScanQrDialog.vue'
import OrderCompleteDialog from '@/components/OrderCompleteDialog.vue'
import SfShipmentActions from '@/components/SfShipmentActions.vue'

const route = useRoute(), router = useRouter(), userStore = useUserStore()
const token = computed(() => String(route.params.token || route.query.t || ''))
const authContext = computed(() => JSON.stringify([userStore.userInfo?.id, userStore.token, [...(userStore.permissions || [])].sort()]))
const flow = createEquipmentQrFulfillment({ sessionKey: () => authContext.value, loggedIn: () => !!userStore.userInfo?.id && !!userStore.token,
  hasPermission: permission => userStore.hasPermission(permission), onUnauthorized: () => userStore.logout(),
  scanEquipment, publicScanEquipment, publicScanRental, getOrder, getOrderDirectShipContext, getXianguanjiaShipOptions, getSfShipmentOptions, sendOrder, confirmSelfPickup, completeOrder })
const { data, staffMode, loading, errorMsg, rental, credential, verifying, verifyError, actionOrder, action, preparing, submitting, uncertain, actionError, protectedDirect, sendForm, sourceOptions, sfState, sfSyncing } = flow
const previewUrl = ref(''), scanVisible = ref(false), waybillVisible = ref(false), orderCompleteRef = ref()
const orderStatusText = getOrderStatusText, equipmentStatusText = getEquipmentStatusText
const permitted = computed(() => userStore.hasPermission('rental-order:query') && userStore.hasPermission('rental-order:update') && userStore.hasPermission('rental-order:list'))
const canSend = computed(() => permitted.value && data.value?.order?.status === 'CONFIRMED' && data.value?.actions?.includes('SEND'))
const canComplete = computed(() => permitted.value && data.value?.order?.status === 'RETURNING' && data.value?.actions?.includes('COMPLETE'))
const taskReason = wanted => !data.value?.order ? '暂无可办理订单' : !permitted.value ? '需要订单列表、查看及修改权限' : wanted === 'SEND' ? '仅已确认、未发货订单可办理' : '仅寄回中的订单可完结'
const isSelf = computed(() => actionOrder.value?.pickupMethod === 'SELF')
const shippingBusy = computed(() => submitting.value || sfSyncing.value || sfState.value.busy || sfState.value.editing)
const sfBlocked = computed(() => !isSelf.value && (!sfState.value.verified || (sfState.value.shipment && (sfState.value.shipment.status !== 'CREATED' || !sfState.value.shipment.waybillNo))))
const sendVisible = computed({ get: () => !!actionOrder.value && action.value === 'SEND', set: value => { if (!value) flow.closeAction() } })
const rentalFinished = computed(() => rental.value?.status === 'COMPLETED')
const daysLeftText = computed(() => { if (rentalFinished.value) return '已归还完结'; const n = rental.value?.daysLeft; return n == null ? '—' : n > 0 ? `还有 ${n} 天` : n === 0 ? '今天是最后一天' : `已超期 ${Math.abs(n)} 天` })
const isVideo = url => /\.(mp4|mov|m4v|webm|avi|mkv)(\?|$)/i.test(String(url || ''))
const queryRental = () => flow.queryRental()
const refresh = () => flow.load(token.value)
const backToConsole = () => router.push('/equipment/list')
const goOpsPlan = () => router.push('/ops-plan')
const logout = () => userStore.logout()
const report = error => { if (error && !['cancel', 'close'].includes(error)) ElMessage.warning(error?.message || '请刷新后重新核对') }
const openSend = async () => { try { await flow.prepare('SEND') } catch (error) { report(error) } }
const openComplete = async () => { try { const order = await flow.prepare('COMPLETE'); await nextTick(); if (actionOrder.value === order) orderCompleteRef.value?.open(order) } catch (error) { report(error) } }
const submitComplete = (orderId, payload) => { if (String(orderId) !== String(actionOrder.value?.id)) throw new Error('订单已变化，请重新核对'); return flow.submitComplete(payload) }
const closeSend = done => { if (shippingBusy.value) return; waybillVisible.value = false; flow.closeAction(); done?.() }
const onDecoded = decoded => { if (flow.applyTracking(decoded)) { waybillVisible.value = false; ElMessage.success('运单已回填，请核对后确认发货') } else ElMessage.warning('请扫描快递运单，设备二维码不作为运单') }
const onSfState = async state => { try { await flow.setSfState(state) } catch (error) { report(error) } }
const afterSfChanged = async () => { try { await flow.afterSfChanged() } catch (error) { report(error) } }
const confirmSend = async () => {
  if (shippingBusy.value || sfBlocked.value || uncertain.value) return
  const orderId = actionOrder.value?.id, session = authContext.value, qr = token.value
  try {
    await ElMessageBox.confirm(isSelf.value ? '确认客户已领取当前设备？' : '确认实物设备、配件及收货信息无误，且已实际寄出？', isSelf.value ? '确认已自提' : '确认实际发货', { type: 'warning' })
    if (orderId !== actionOrder.value?.id || session !== authContext.value || qr !== token.value) return
    const self = isSelf.value
    if (await flow.submitSend()) ElMessage.success(self ? '已确认自提' : '已确认发货')
  } catch (error) { report(error) }
}
watch([token, authContext], () => { previewUrl.value = ''; scanVisible.value = false; waybillVisible.value = false; flow.load(token.value) }, { immediate: true, flush: 'sync' })
onUnmounted(() => flow.dispose())
</script>
<style scoped>
.scan-page {
  min-height: 100vh;
  background: var(--bg-page, #f4f7fb);
  padding: 16px 12px 40px;
}
.scan-card {
  max-width: 560px;
  margin: 0 auto;
  background: var(--bg-card, #fff);
  border-radius: 14px;
  padding: 20px 18px 24px;
  box-shadow: 0 2px 12px rgba(20, 35, 60, 0.06);
}
.brand {
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--text-3, #8491a4);
  margin-bottom: 14px;
}
.eq-head {
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-light, #edf1f6);
}
.eq-name {
  font-size: 19px;
  font-weight: 600;
  color: var(--text-1, #172235);
}
.eq-sn {
  margin-top: 3px;
  font-size: 13px;
  color: var(--text-3, #8491a4);
}
.eq-tags {
  margin-top: 10px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.sec-title {
  margin: 20px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2, #526176);
}
.rows {
  border-top: 1px solid var(--border-light, #edf1f6);
}
.row {
  display: flex;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid var(--border-light, #edf1f6);
  font-size: 14px;
  line-height: 21px;
}
.row .k {
  flex: 0 0 76px;
  color: var(--text-3, #8491a4);
}
.row .v {
  flex: 1;
  min-width: 0;
  color: var(--text-1, #172235);
  word-break: break-all;
}
.row .v.wrap {
  white-space: pre-wrap;
}
.row .v.danger {
  color: #f56c6c;
  font-weight: 600;
}
.blk + .blk {
  margin-top: 10px;
}
.blk-media {
  width: 100%;
  border-radius: 8px;
  display: block;
  background: #000;
}
img.blk-media {
  cursor: zoom-in;
}
.blk-caption {
  margin-top: 5px;
  font-size: 12px;
  color: var(--text-3, #8491a4);
  text-align: center;
}
.media-list {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}
.media-item {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  border-radius: 8px;
  background: #000;
  display: block;
}
img.media-item {
  cursor: zoom-in;
}
.rich {
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.75;
  color: var(--text-1, #172235);
  background: var(--bg-page, #f7f9fc);
  border-radius: 8px;
  padding: 12px 14px;
}
.actions {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 手机上单手操作，按钮做满宽大目标 */
.actions .act {
  width: 100%;
  margin-left: 0;
}
.staff-nav {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border-light, #edf1f6);
  display: flex;
  gap: 16px;
  justify-content: center;
}
.empty-order,
.muted {
  margin-top: 14px;
  font-size: 13px;
  color: var(--text-3, #8491a4);
}
.verify-tip {
  font-size: 13px;
  color: var(--text-3, #8491a4);
  margin-bottom: 10px;
}
.verify-box {
  display: flex;
  gap: 8px;
}
.verify-box :deep(.el-input) {
  flex: 1;
}
.verify-error {
  margin-top: 8px;
  font-size: 13px;
  color: #f56c6c;
}
.direct-context-schedule {
  margin-top: 14px;
  border: 1px solid var(--border-light, #e7edf5);
  border-radius: 10px;
  padding: 10px;
}
.direct-context-head { display: flex; gap: 8px; justify-content: space-between; align-items: baseline; flex-wrap: wrap; font-size: 12px; color: var(--text-3, #8491a4); }
.direct-context-head strong { color: var(--text-1, #172235); font-size: 13px; }
.direct-context-grid { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); gap: 2px; margin-top: 8px; }
.direct-context-day { min-height: 28px; display: flex; align-items: center; justify-content: center; position: relative; border-radius: 3px; background: #f1f4f8; color: #6f7e91; font-size: 10px; overflow: hidden; }
.direct-context-day i { position: absolute; right: 2px; bottom: 1px; font-style: normal; font-weight: 700; color: #fff; }
.direct-context-day--rent { background: #377cf0; color: #fff; }
.direct-context-day--send { background: #8b5cf6; color: #fff; }
.direct-context-day--return { background: #f59e0b; color: #fff; }
.direct-context-day--direct_ship_planned { background: #04856e; color: #fff; box-shadow: inset 0 0 0 1px #b9f3df; }
.direct-context-orders { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.direct-context-orders article { min-width: 0; padding: 9px; border: 1px solid var(--border-light, #e7edf5); border-radius: 8px; background: #fafcff; }
.direct-context-orders article.is-current { border-color: #6293ff; background: #f1f6ff; }
.direct-context-orders span, .direct-context-orders strong, .direct-context-orders em, .direct-context-orders p, .direct-context-orders small { display: block; min-width: 0; overflow-wrap: anywhere; }
.direct-context-orders span { color: var(--text-3, #8491a4); font-size: 11px; }
.direct-context-orders strong { margin-top: 2px; color: var(--text-1, #172235); font-size: 12px; }
.direct-context-orders em { margin-top: 2px; color: var(--text-2, #526176); font-style: normal; font-size: 12px; }
.direct-context-orders p { margin: 4px 0 0; color: var(--text-2, #526176); font-size: 11px; line-height: 1.45; }
.direct-context-orders small { margin-top: 3px; color: var(--text-3, #8491a4); font-size: 10px; }
@media (max-width: 560px) { .direct-context-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); } .direct-context-orders { grid-template-columns: 1fr; } }


.scan-page { box-sizing: border-box; }
.scan-card { max-width: 680px; padding: 24px; }
.scan-card--staff { background: transparent; box-shadow: none; padding: 0; }
.scan-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; color: var(--text-1, #172033); }
.brand-mark { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: #2f6bff; color: white; font-weight: 750; }
.scan-brand div { display: grid; gap: 3px; font-size: 14px; }
.scan-brand div span { font-size: 12px; color: var(--text-3, #667085); }
.mode-label { margin-left: auto; border: 1px solid var(--border-light, #dde3ea); border-radius: 20px; padding: 5px 9px; font-size: 12px; color: var(--text-2, #667085); }
h1, h2, h3, p { margin: 0; }
h2 { font-size: 15px; font-weight: 650; }
h3 { font-size: 17px; }
.staff-equipment, .staff-order { background: var(--bg-card, #fff); border: 1px solid var(--border-light, #dde3ea); border-radius: 16px; padding: 20px; margin-bottom: 16px; }
.staff-equipment .eq-tags { margin: 0 0 12px; align-items: center; }
.eq-name { overflow-wrap: anywhere; line-height: 1.5; }
.eq-sn, .equipment-meta { overflow-wrap: anywhere; line-height: 1.6; margin-top: 7px; }
.equipment-meta { font-size: 12px; color: var(--text-3, #667085); }
.eyebrow { color: var(--text-3, #667085); font-size: 12px; }
.section-heading { display: flex; gap: 10px; justify-content: space-between; align-items: center; }
.order-number { font-variant-numeric: tabular-nums; font-weight: 600; overflow-wrap: anywhere; margin: 12px 0; }
.row { font-size: 13px; }
.work-actions > h2 { margin: 24px 0 12px; }
.task-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.task-card { border: 1px solid var(--border-light, #dde3ea); border-radius: 16px; padding: 18px; background: var(--bg-card, #fff); min-width: 0; display: flex; flex-direction: column; }
.task-symbol { width: 36px; height: 36px; background: #eef3ff; color: #2f6bff; border-radius: 11px; display: grid; place-items: center; margin-bottom: 12px; }
.task-symbol svg { width: 20px; height: 20px; }
.task-symbol--green { color: #278967; background: #edf7f2; }
.task-card p { color: var(--text-2, #667085); font-size: 13px; line-height: 1.7; margin: 7px 0 16px; flex: 1; }
.task-card small { font-size: 12px; color: var(--text-3, #667085); text-align: center; margin-top: 10px; line-height: 1.5; }
.task-card .act { width: 100%; min-height: 44px; }
/* Keep QR task disabled states neutral despite legacy !important brand styles. */
.work-actions .task-card .act:disabled,
.work-actions .task-card .act.is-disabled {
  background-color: var(--workbench-canvas, #f5f7fa) !important;
  background-image: none !important;
  border-color: var(--workbench-divider, #dde3ea) !important;
  color: var(--workbench-text-muted, #667085) !important;
  box-shadow: none !important;
  transform: none !important;
  filter: none !important;
  opacity: 1 !important;
  transition: none !important;
  cursor: not-allowed;
}
.work-hint { font-size: 12px; line-height: 1.7; color: var(--text-3, #667085); margin: 16px 0; }
.staff-nav { display: flex; justify-content: flex-start; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.staff-nav .el-button, .ops-link { min-height: 44px; margin-left: 0; }
.ops-link { margin-top: 12px; }
.shipping-identity { display: grid; gap: 6px; line-height: 1.6; overflow-wrap: anywhere; padding-bottom: 14px; }
.shipping-identity span { font-size: 12px; color: var(--text-2, #667085); }
.shipping-recipient { background: var(--bg-page, #f5f7fa); padding: 14px; border-radius: 12px; font-size: 13px; overflow-wrap: anywhere; line-height: 1.7; }
.shipping-recipient p { margin-top: 6px; }
.accessory-line { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; line-height: 1.6; margin-top: 12px; }
.shipping-method { border-top: 1px solid var(--border-light, #dde3ea); padding-top: 16px; margin-top: 18px; }
.shipping-method h3 { font-size: 14px; margin-bottom: 10px; }
.shipping-method > p { font-size: 12px; line-height: 1.7; margin-bottom: 12px; }
.waybill-input { display: flex; gap: 8px; width: 100%; min-width: 0; }
.waybill-input .el-input { min-width: 0; }
.shipping-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.shipping-fields .el-input-number { width: 100%; }
.shipping-method .el-select { width: 100%; }
:deep(.el-alert) { margin-top: 14px; }
:deep(.el-button) { min-height: 44px; }
@media (max-width: 600px) {
  .scan-page { padding: 16px 12px 32px; }
  .scan-card { padding: 18px 16px; }
  .scan-card--staff { padding: 0; }
  .staff-equipment, .staff-order { padding: 16px; }
  .task-card { padding: 14px 12px; }
  .task-card .el-button { padding: 10px 6px; font-size: 13px; white-space: normal; line-height: 1.5; }
  :global(.qr-send-dialog) { width: calc(100vw - 24px) !important; margin-top: 12px !important; }
  :global(.qr-send-dialog .el-button) { min-height: 44px; }
  :global(.qr-send-dialog .el-input__wrapper) { min-height: 40px; }
  .shipping-identity strong { font-size: 15px; }
}
</style>
