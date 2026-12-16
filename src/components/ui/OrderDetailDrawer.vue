<template>
  <el-drawer
    :model-value="modelValue"
    class="order-detail-drawer"
    direction="rtl"
    size="min(480px, 100vw)"
    :with-header="false"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="order-detail" :data-order-detail-id="record.id">
      <header class="order-detail__header">
        <div>
          <span class="order-detail__eyebrow">订单详情</span>
          <h2>{{ record.orderNo || '-' }}</h2>
          <p>{{ record.customerName || '客户未填写' }} · {{ record.equipmentName || '待绑定设备' }}</p>
        </div>
        <button type="button" class="order-detail__close" aria-label="关闭订单详情" @click="emit('update:modelValue', false)">×</button>
      </header>

      <div class="order-detail__hero workbench-liquid-card">
        <div class="order-detail__hero-main">
          <span class="order-detail__cover"><OrderCover :src="coverUrl" :fallback="record.equipmentCategoryImageUrl || ''" /></span>
          <div><strong>{{ record.equipmentName || '待绑定设备' }}</strong><span>{{ record.equipmentSn || '暂无设备 SN' }}</span></div>
        </div>
        <StatusBadge :label="statusText" :tone="statusTone" :color="statusColor" />
      </div>

      <p v-if="isSyncReadOnly(record)" class="order-detail__sync">{{ syncRecordLabel(record) }}</p>
      <p v-if="contextLabel" class="order-detail__context" role="note">{{ contextLabel }}</p>
      <OrderStatusRail :status="record.status" />

      <div v-if="loading" class="order-detail__loading" aria-label="订单详情加载中"><span /><span /><span /></div>

      <div v-else-if="error" class="order-detail__error" role="alert">{{ error }}</div>
      <template v-else>
        <section class="order-detail__section" data-order-detail-section="rental">
          <h3>客户与租期</h3>
          <dl class="order-detail__grid">
            <div><dt>客户</dt><dd>{{ record.customerName || '-' }}</dd></div>
            <div><dt>联系电话</dt><dd>{{ record.customerMobile || '-' }}</dd></div>
            <div v-if="readOnly" class="order-detail__wide"><dt>设备／SN</dt><dd>{{ record.equipmentName || '-' }} ／ {{ record.equipmentSn || '未记录' }}</dd></div>
            <div v-if="readOnly" class="order-detail__wide"><dt>收货地址</dt><dd>{{ record.customerAddress || '未记录' }}</dd></div>
            <div><dt>租赁开始</dt><dd>{{ record.startDate || '-' }}</dd></div>
            <div><dt>租赁结束</dt><dd>{{ record.endDate || '-' }}</dd></div>
            <div><dt>租赁天数</dt><dd>{{ record.rentalDays ? `${record.rentalDays} 天` : '-' }}</dd></div>
            <div><dt>平台</dt><dd>{{ record.platformName || record.platform || '-' }}</dd></div>
            <div v-if="readOnly"><dt>运营商户</dt><dd>{{ record.platformMerchantName || '未记录' }}</dd></div>
            <div v-if="readOnly"><dt>来源店铺</dt><dd>{{ record.sourceShopName || '未记录' }}</dd></div>
          </dl>
        </section>

        <section class="order-detail__section" data-order-detail-section="finance">
          <h3>财务与利润</h3>
          <div class="order-detail__money-grid">
            <div><span>实收租金</span><strong>{{ currency(record.totalRentalFee) }}</strong></div>
            <div><span>配件费</span><strong>{{ currency(record.accessoryFee) }}</strong></div>
            <div><span>订单利润</span><strong :class="Number(record.orderProfit) >= 0 ? 'is-positive' : 'is-negative'">{{ currency(record.orderProfit) }}</strong></div>
          </div>
          <button type="button" v-if="!readOnly" class="order-detail__inline-action" data-order-detail-profit @click="emitAction('profit')">查看利润明细</button>
        </section>

        <section class="order-detail__section" data-order-detail-section="deposit">
          <h3>押金与免押</h3>
          <dl class="order-detail__grid">
            <div><dt>押金平台</dt><dd>{{ record.depositPlatformName || '现金' }}</dd></div>
            <div><dt>押金金额</dt><dd>{{ currency(record.depositAmount) }}</dd></div>
            <div><dt>押金状态</dt><dd>{{ depositStatusText(record.depositStatus) }}</dd></div>
            <div><dt>牛牛免押</dt><dd>{{ record.niuniuDepositNo || (record.niuniuRequired ? '未生成' : '不适用') }}</dd></div>
          </dl>
        </section>

        <section class="order-detail__section" data-order-detail-section="logistics">
          <h3>履约与物流</h3>
          <dl class="order-detail__grid">
            <div><dt>发货快递</dt><dd>{{ record.trackingNoSend || '-' }}</dd></div>
            <div><dt>退货快递</dt><dd>{{ record.trackingNoReturn || '-' }}</dd></div>
            <div><dt>发货时效</dt><dd>{{ record.sendEstimateDays ?? '-' }} 天</dd></div>
            <div><dt>退货时效</dt><dd>{{ record.returnEstimateDays ?? '-' }} 天</dd></div>
            <div v-if="readOnly"><dt>物流公司</dt><dd>{{ record.logisticsCompanyName || '未记录' }}</dd></div>
            <div v-if="readOnly"><dt>寄件成本</dt><dd>{{ record.sendCost == null ? '未记录' : currency(record.sendCost) }}</dd></div>
          </dl>
        </section>

        <section v-if="readOnly" class="order-detail__section" data-order-detail-section="accessories">
          <h3>配件与备注</h3>
          <ul v-if="record.accessories?.length" class="order-detail__accessories"><li v-for="(item,index) in record.accessories" :key="item.id || index">{{ item.accessoryName || item.name || '配件名称未记录' }} × {{ item.qty ?? item.quantity ?? item.count ?? '未记录' }}<span v-if="item.unitPrice != null"> · 单价 {{ currency(item.unitPrice) }}</span><span v-if="item.amount != null"> · 小计 {{ currency(item.amount) }}</span></li></ul>
          <p v-else>配件未记录</p><dl class="order-detail__grid"><div class="order-detail__wide"><dt>备注</dt><dd>{{ record.remark || '未记录' }}</dd></div></dl>
        </section>
        <section class="order-detail__section" data-order-detail-section="risk">
          <h3>风险提醒</h3>
          <div class="order-detail__risk" :class="{ 'is-alert': risk }"><span />{{ risk ? '该订单存在待处理风险，请优先核对押金或履约状态。' : '当前订单没有待处理风险。' }}</div>
        </section>
      </template>

      <footer v-if="!readOnly" class="order-detail__actions">
        <button v-if="primaryAction" type="button" class="order-detail__primary" data-order-primary-action="drawer" @click="emitAction(primaryAction.id)">{{ primaryAction.label }}</button>
        <button v-if="moreActions.length" type="button" class="order-detail__more" data-order-more="drawer" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">{{ moreOpen ? '收起操作' : '更多操作' }}</button>
        <div v-if="moreOpen" class="order-detail__more-list">
          <button v-for="action in moreActions" :key="action.id" type="button" :data-contract-action="action.id" @click="emitAction(action.id)">{{ action.label }}</button>
        </div>
      </footer>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, ref } from 'vue'
import OrderCover from './OrderCover.vue'
import { isSyncReadOnly, syncRecordLabel } from '@/utils/crossSiteSync'
import OrderStatusRail from './OrderStatusRail.vue'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  order: { type: Object, default: () => ({}) },
  detail: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  actions: { type: Array, default: () => [] },
  coverUrl: { type: String, default: '' },
  statusText: { type: String, default: '' },
  statusTone: { type: String, default: 'neutral' },
  statusColor: { type: String, default: '' },
  readOnly: { type: Boolean, default: false },
  error: { type: String, default: '' },
  contextLabel: { type: String, default: '' },
  risk: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'action'])
const moreOpen = ref(false)
const record = computed(() => ({ ...props.order, ...(props.detail || {}) }))
const primaryAction = computed(() => {
  const preferred = { PENDING: 'confirm', CONFIRMED: 'send', SHIPPED: 'deliver', DELIVERED: 'return', RETURNING: 'complete' }[record.value.status]
  return props.actions.find(action => action.id === preferred) || props.actions.find(action => action.id === 'profit') || props.actions[0]
})
const moreActions = computed(() => props.actions.filter(action => action.id !== primaryAction.value?.id))
const money = value => value == null || value === '' ? (props.readOnly ? '未记录' : '0.000') : Number(value).toFixed(3)
const currency = value => money(value) === '未记录' ? '未记录' : '¥' + money(value)
const depositStatusText = status => ({ PENDING: '待生效', PAID: '已生效', RETURNED: '已退押', DEDUCTED: '已扣款' }[status] || status || '-')
const emitAction = id => {
  const action = props.actions.find(item => item.id === id)
  if (action) emit('action', action, record.value)
}
</script>

<style scoped>
.order-detail__wide{grid-column:1/-1}.order-detail__context{margin:0;padding:10px 12px;background:var(--el-color-primary-light-9);border-radius:8px;overflow-wrap:anywhere;line-height:1.5}.order-detail__error{padding:14px;color:var(--el-color-danger);background:var(--el-color-danger-light-9);border-radius:8px;overflow-wrap:anywhere}.order-detail__accessories{margin:0 0 12px;padding-left:20px;overflow-wrap:anywhere}
.order-detail { min-height: 100%; display: grid; align-content: start; gap: 18px; padding: 22px 22px calc(28px + env(safe-area-inset-bottom, 0px)); color: var(--workbench-text); background: var(--workbench-canvas); }
.order-detail__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.order-detail__eyebrow { color: var(--workbench-primary); font-size: 11px; font-weight: 750; }
.order-detail__header h2 { margin: 5px 0 4px; font-size: 20px; letter-spacing: -.04em; }
.order-detail__header p { margin: 0; color: var(--workbench-text-muted); font-size: 12px; }
.order-detail__close { width: 36px; height: 36px; border: 1px solid var(--workbench-divider); border-radius: 12px; background: var(--workbench-surface); color: var(--workbench-text-muted); font-size: 22px; line-height: 1; cursor: pointer; }
.order-detail__hero { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px; border: 1px solid var(--workbench-glass-border); border-radius: 18px; }
.order-detail__hero-main { min-width: 0; display: flex; align-items: center; gap: 10px; }
.order-detail__cover { width: 44px; height: 44px; display: grid; place-items: center; overflow: hidden; border-radius: 13px; background: var(--workbench-primary-soft); color: var(--workbench-primary); font-size: 11px; font-weight: 800; }
.order-detail__cover img { width: 100%; height: 100%; object-fit: contain; }
.order-detail__hero-main div { min-width: 0; display: grid; gap: 3px; }
.order-detail__hero-main strong, .order-detail__hero-main span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.order-detail__hero-main strong { font-size: 13px; }
.order-detail__hero-main div > span { color: var(--workbench-text-muted); font-size: 11px; }
.order-detail__section { padding-top: 16px; border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 68%, transparent); }
.order-detail__section h3 { margin: 0 0 12px; font-size: 13px; }
.order-detail__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 18px; margin: 0; }
.order-detail__grid div { min-width: 0; display: grid; gap: 4px; }
.order-detail__grid dt, .order-detail__money-grid span { color: var(--workbench-text-muted); font-size: 10px; }
.order-detail__grid dd { min-width: 0; margin: 0; overflow-wrap: anywhere; color: var(--workbench-text); font-size: 12px; font-variant-numeric: tabular-nums; }
.order-detail__money-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.order-detail__money-grid div { display: grid; gap: 5px; padding: 10px; border-radius: 12px; background: color-mix(in srgb, var(--workbench-primary-soft) 64%, transparent); }
.order-detail__money-grid strong { color: var(--workbench-primary); font-size: 14px; font-variant-numeric: tabular-nums; }
.order-detail__money-grid .is-positive { color: var(--workbench-success); }
.order-detail__money-grid .is-negative { color: var(--workbench-danger); }
.order-detail__inline-action { margin-top: 10px; padding: 0; border: 0; background: transparent; color: var(--workbench-primary); font: inherit; font-size: 12px; font-weight: 720; cursor: pointer; }
.order-detail__risk { display: flex; align-items: flex-start; gap: 8px; padding: 11px 12px; border-radius: 12px; background: color-mix(in srgb, var(--workbench-success) 8%, transparent); color: var(--workbench-success); font-size: 11px; line-height: 1.5; }
.order-detail__risk span { flex: none; width: 7px; height: 7px; margin-top: 4px; border-radius: 50%; background: currentColor; }
.order-detail__risk.is-alert { background: color-mix(in srgb, var(--workbench-danger) 9%, transparent); color: var(--workbench-danger); }
.order-detail__loading { display: grid; gap: 10px; }
.order-detail__loading span { height: 44px; border-radius: 12px; background: color-mix(in srgb, var(--workbench-divider) 32%, transparent); }
.order-detail__actions { position: sticky; bottom: 0; z-index: 2; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; padding-top: 12px; background: var(--workbench-canvas); }
.order-detail__primary, .order-detail__more, .order-detail__more-list button { min-height: 44px; border: 1px solid var(--workbench-primary-border); border-radius: 12px; background: var(--workbench-primary); color: var(--workbench-on-primary); font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; }
.order-detail__more { padding: 0 14px; border-color: var(--workbench-divider); background: var(--workbench-surface); color: var(--workbench-text); }
.order-detail__more-list { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.order-detail__more-list button { border-color: var(--workbench-divider); background: var(--workbench-surface-raised); color: var(--workbench-text); }
@media (max-width: 767px) { .order-detail { padding: 18px 16px calc(84px + env(safe-area-inset-bottom, 0px)); } .order-detail__grid { gap: 10px 14px; } }
:global(.order-detail-drawer .el-drawer__body) { padding: 0; background: var(--workbench-canvas); }
:global(.order-detail-drawer .el-drawer__close-btn) { display: none; }
@media (max-width: 767px) { :global(.order-detail-drawer) { width: 100% !important; } :global(.order-detail-drawer .el-drawer__body) { padding-bottom: 0; } }
</style>
