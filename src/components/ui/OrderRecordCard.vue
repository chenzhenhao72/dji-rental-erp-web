<template>
  <article
    class="order-record-card"
    :class="{ 'is-risk': risk }"
    :data-contract-record="row.id"
    data-order-record-card
    data-order-card-layout="legacy-horizontal"
  >
    <button
      type="button"
      class="order-record-card__cover-link"
      :aria-label="`查看订单 ${row.orderNo || ''}`"
      data-order-detail-trigger
      @click="emit('open-detail', row)"
    >
      <span class="order-record-card__cover" aria-hidden="true">
        <OrderCover :src="coverUrl" :fallback="row.equipmentCategoryImageUrl || ''" />
      </span>
    </button>

    <div class="order-record-card__summary">
      <div class="order-record-card__line order-record-card__headline">
        <button type="button" class="order-record-card__title" data-contract-field="equipmentName" @click="emit('open-detail', row)">
          {{ fieldValue('equipmentName') }}
        </button>
        <span class="order-record-card__headline-meta">
          <span v-if="isSyncReadOnly(row)" class="workbench-status-badge">{{ syncRecordLabel(row) }}</span>
          <el-tag v-if="row.legacyHistoryReadOnly" type="warning" size="small">旧站历史 · 只读</el-tag>
          <span class="order-record-card__sn" :title="fieldValue('equipmentSn')" data-contract-field="equipmentSn">SN：{{ fieldValue('equipmentSn') }}</span>
          <span class="order-record-card__status" data-contract-field="status">
            <slot name="field-status" :row="row">
              <StatusBadge :label="statusText" :tone="statusTone" :color="statusColor" />
            </slot>
          </span>
          <span v-if="risk" class="order-record-card__risk-slot" data-contract-field="risk">
            <slot name="field-risk" :row="row">
              <span class="order-record-card__risk-badge">待处理</span>
            </slot>
          </span>
          <span v-else class="order-record-card__risk-normal" data-contract-field="risk" aria-hidden="true"></span>
        </span>
      </div>

      <div class="order-record-card__line">
        <span data-contract-field="orderNo"><em>订单号：</em>{{ fieldValue('orderNo') }}</span>
        <span data-contract-field="customer"><em>客户：</em>{{ fieldValue('customer') }}</span>
      </div>

      <div class="order-record-card__line order-record-card__recipient-address">
        <span data-contract-field="customerAddress"><em>收货地址：</em>{{ fieldValue('customerAddress') }}</span>
      </div>

      <div class="order-record-card__line order-record-card__platforms">
        <span data-contract-field="operatingPlatform"><em>运营：</em>{{ fieldValue('operatingPlatform') }}</span>
        <span data-contract-field="deposit"><em>免押：</em>{{ fieldValue('deposit') }}</span>
        <span v-if="!niuniuOrder && row.depositStatus" data-contract-field="depositPlatformStatus">
          <em>押金记录状态：</em>{{ niuniuDepositStatus.label }}
        </span>
      </div>

      <div class="order-record-card__line">
        <span data-contract-field="rentalPeriod"><em>租期：</em>{{ fieldValue('rentalPeriod') }}</span>
        <span class="order-record-card__money is-rent" data-contract-field="revenue"><em>租金：</em>{{ fieldValue('revenue') }}</span>
        <span class="order-record-card__money is-profit" data-contract-field="profit"><em>利润：</em>{{ fieldValue('profit') }}</span>
        <span v-if="actionsFor(['profit']).length" class="order-record-card__inline-actions" data-mobile-inline-actions>
          <button
            v-for="action in actionsFor(['profit'])"
            :key="action.id"
            type="button"
            class="order-record-card__inline-action"
            :data-contract-action="action.id"
            data-mobile-inline-action
            :data-mobile-action-tone="action.tone || 'neutral'"
            @click.stop="emit('action', action, row)"
          >
            明细
          </button>
        </span>
      </div>

      <div class="order-record-card__line order-record-card__fulfillment">
        <span data-contract-field="sendTracking"><em>发货：</em>{{ fieldValue('sendTracking') }}</span>
        <span v-if="actionsFor(sendActionIds).length" class="order-record-card__inline-actions" data-mobile-inline-actions>
          <button
            v-for="action in actionsFor(sendActionIds)"
            :key="action.id"
            type="button"
            class="order-record-card__inline-action"
            :data-contract-action="action.id"
            data-mobile-inline-action
            :data-mobile-action-tone="action.tone || 'neutral'"
            @click.stop="emit('action', action, row)"
          >
            {{ action.label }}
          </button>
        </span>
        <span data-contract-field="returnTracking"><em>退货：</em>{{ fieldValue('returnTracking') }}</span>
        <span v-if="actionsFor(returnActionIds).length" class="order-record-card__inline-actions" data-mobile-inline-actions>
          <button
            v-for="action in actionsFor(returnActionIds)"
            :key="action.id"
            type="button"
            class="order-record-card__inline-action"
            :data-contract-action="action.id"
            data-mobile-inline-action
            :data-mobile-action-tone="action.tone || 'neutral'"
            @click.stop="emit('action', action, row)"
          >
            {{ action.label }}
          </button>
        </span>
        <BenefitBadge :row="row" />
        <span class="order-record-card__niuniu" data-contract-field="niuniu">
          <em>牛牛免押：</em>
          <span>{{ fieldValue('niuniu') }}</span>
          <StatusBadge
            v-if="hasNiuniuDeposit"
            :label="niuniuDepositStatus.label"
            :tone="niuniuDepositStatus.tone"
            :title="String(row.depositStatus || '')"
            data-niuniu-deposit-status
          />
        </span>
        <span v-if="actionsFor(niuniuActionIds).length" class="order-record-card__inline-actions" data-mobile-inline-actions>
          <button
            v-for="action in actionsFor(niuniuActionIds)"
            :key="action.id"
            type="button"
            class="order-record-card__inline-action"
            :class="`order-record-actions__item--${action.tone || 'neutral'}`"
            :data-contract-action="action.id"
            data-mobile-inline-action
            :data-mobile-action-tone="action.tone || 'neutral'"
            @click.stop="emit('action', action, row)"
          >
            {{ action.label }}
          </button>
        </span>
      </div>
    </div>

    <aside class="order-record-actions" aria-label="订单操作" data-mobile-record-actions>
      <button
        v-for="action in railActions"
        :key="action.id"
        type="button"
        class="order-record-actions__item"
        :class="{
          // 编辑是所有可编辑订单的固定首项；保留 is-primary 兼容旧版卡片样式中
          // 仅展示 primary 操作的规则，避免静态资源缓存时把它折叠掉。
          'is-primary': action.id === primaryActionId || action.id === 'edit',
          'is-rail-edit': action.id === 'edit',
          [`order-record-actions__item--${action.tone || 'neutral'}`]: true
        }"
        :data-contract-action="action.id"
        :data-mobile-action-tone="action.tone || 'primary'"
        :data-order-primary-action="action.id === primaryActionId ? action.id : undefined"
        @click.stop="emit('action', action, row)"
      >
        {{ action.label }}
      </button>
    </aside>
  </article>
</template>

<script setup>
import BenefitBadge from '@/components/benefit/BenefitBadge.vue'
import { computed } from 'vue'
import OrderCover from './OrderCover.vue'
import { isSyncReadOnly, syncRecordLabel } from '@/utils/crossSiteSync'
import StatusBadge from './StatusBadge.vue'
import { getNiuniuDepositStatusMeta, isNiuniuOrder } from '@/config/coreOperations'

const props = defineProps({
  row: { type: Object, required: true },
  fields: { type: Array, default: () => [] },
  actions: { type: Array, default: () => [] },
  context: { type: Object, default: () => ({}) },
  coverUrl: { type: String, default: '' },
  statusText: { type: String, default: '' },
  statusTone: { type: String, default: 'neutral' },
  statusColor: { type: String, default: '' },
  risk: { type: Boolean, default: false }
})

const emit = defineEmits(['action', 'open-detail'])
const sendActionIds = Object.freeze(['sendTrack', 'sendJdView', 'sendJdImport'])
const returnActionIds = Object.freeze(['returnTrack', 'returnJdView', 'returnJdImport'])
const niuniuActionIds = Object.freeze(['niuniuDetail', 'niuniuGenerate', 'idCardWaive'])
const inlineActionIds = new Set(['profit', ...sendActionIds, ...returnActionIds, ...niuniuActionIds])

const fieldMap = computed(() => new Map(props.fields.map(field => [field.id, field])))
const actionMap = computed(() => new Map(props.actions.map(action => [action.id, action])))
const fieldValue = id => fieldMap.value.get(id)?.value(props.row, props.context) ?? '-'
const niuniuOrder = computed(() => isNiuniuOrder(props.row))
const hasNiuniuDeposit = computed(() => niuniuOrder.value && !!props.row?.niuniuDepositNo)
const niuniuDepositStatus = computed(() => getNiuniuDepositStatusMeta(props.row?.depositStatus))
const actionsFor = ids => ids.map(id => actionMap.value.get(id)).filter(Boolean)
const railActions = computed(() => props.actions.filter(action => !inlineActionIds.has(action.id)))
const primaryActionId = computed(() => {
  const preferred = { PENDING: 'confirm', CONFIRMED: 'send', SHIPPED: 'deliver', DELIVERED: 'return', RETURNING: 'complete' }[props.row.status]
  return railActions.value.find(action => action.id === preferred)?.id || railActions.value[0]?.id
})
</script>

<style scoped>
.order-record-card {
  min-width: 0;
  min-height: 148px;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 104px;
  align-items: stretch;
  gap: 16px;
  padding: 12px;
  border: 1px solid var(--workbench-divider);
  border-radius: 12px;
  background: var(--workbench-surface);
  color: var(--workbench-text);
  box-shadow: 0 8px 22px color-mix(in srgb, var(--workbench-text) 4%, transparent);
}
.order-record-card.is-risk {
  border-color: color-mix(in srgb, var(--workbench-danger) 82%, var(--workbench-divider));
  box-shadow: 0 8px 24px color-mix(in srgb, var(--workbench-danger) 9%, transparent);
}
.order-record-card__cover-link { min-width: 0; padding: 0; border: 0; background: transparent; cursor: pointer; }
.order-record-card__cover {
  width: 96px;
  height: 100%;
  min-height: 104px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 8px;
  background: color-mix(in srgb, var(--workbench-surface-raised) 88%, var(--workbench-canvas));
  color: var(--workbench-primary);
  font-size: 12px;
  font-weight: 800;
}
.order-record-card__cover img { width: 100%; height: 100%; object-fit: contain; }
.order-record-card__summary { min-width: 0; display: grid; align-content: center; gap: 9px; }
.order-record-card__line { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 5px 16px; color: var(--workbench-text-muted); font-size: 12px; line-height: 1.45; }
.order-record-card__line > span { min-width: 0; overflow-wrap: anywhere; }
.order-record-card__recipient-address { align-items: flex-start; }
.order-record-card__recipient-address > span { flex: 1 1 100%; white-space: normal; word-break: break-word; }
.order-record-card__line em { color: var(--workbench-text-muted); font-style: normal; }
.order-record-card__headline { gap: 6px 12px; }
.order-record-card__headline-meta { display: inline-flex; align-items: center; gap: 12px; min-width: 0; }
.order-record-card__title { max-width: min(100%, 480px); padding: 0; overflow: hidden; border: 0; background: transparent; color: var(--workbench-text); font: inherit; font-size: 15px; font-weight: 760; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.order-record-card__sn { font-variant-numeric: tabular-nums; }
.order-record-card__status { display: inline-flex; }
.order-record-card__risk-slot { display: inline-flex; }
.order-record-card__risk-badge { padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 720; }
.order-record-card__risk-badge { background: color-mix(in srgb, var(--workbench-danger) 12%, transparent); color: var(--workbench-danger); }
.order-record-card__risk-normal { display: none; }
.order-record-card__money { font-variant-numeric: tabular-nums; font-weight: 760; }
.order-record-card__money.is-rent { color: var(--workbench-danger); }
.order-record-card__money.is-profit { color: var(--workbench-success); }
.order-record-card__niuniu { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.order-record-card__niuniu :deep(.workbench-status-badge) { min-height: 22px; gap: 4px; padding: 2px 7px; font-size: 10px; white-space: nowrap; }
.order-record-card__niuniu :deep(.workbench-status-badge__dot) { width: 5px; height: 5px; box-shadow: none; }
.order-record-card__inline-actions { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 5px; min-width: 0; }
.order-record-card__inline-action, .order-record-actions__item {
  min-height: 32px;
  padding: 5px 12px;
  border: 1px solid color-mix(in srgb, var(--workbench-primary) 15%, var(--workbench-divider));
  border-radius: 9px;
  background: color-mix(in srgb, var(--workbench-primary-soft) 55%, var(--workbench-surface));
  color: var(--workbench-primary);
  font: inherit;
  font-size: 11px;
  font-weight: 720;
  cursor: pointer;
  box-shadow: 0 5px 12px color-mix(in srgb, var(--workbench-primary) 8%, transparent);
}
.order-record-card__inline-action { min-height: 28px; padding: 4px 10px; }
.order-record-actions { min-width: 0; display: flex; flex-direction: column; align-items: stretch; justify-content: center; gap: 6px; padding-left: 12px; border-left: 1px solid var(--workbench-divider); }
.order-record-actions__item { width: 100%; }
.order-record-actions__item.is-primary:not(.is-rail-edit), .order-record-actions__item--success { border-color: color-mix(in srgb, var(--workbench-success) 18%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-success) 10%, var(--workbench-surface)); color: var(--workbench-success); }
.order-record-actions__item.is-rail-edit { border-color: color-mix(in srgb, var(--workbench-primary) 24%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-primary-soft) 62%, var(--workbench-surface)); color: var(--workbench-primary); }
.order-record-actions__item--warning { border-color: color-mix(in srgb, var(--workbench-warning) 18%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-warning) 10%, var(--workbench-surface)); color: var(--workbench-warning); }
.order-record-actions__item--danger { border-color: color-mix(in srgb, var(--workbench-danger) 18%, var(--workbench-divider)); background: color-mix(in srgb, var(--workbench-danger) 8%, var(--workbench-surface)); color: var(--workbench-danger); }
.order-record-card__inline-action:active, .order-record-actions__item:active { transform: scale(.97); }

@media (max-width: 1024px) {
  .order-record-card { grid-template-columns: 82px minmax(0, 1fr) 96px; gap: 12px; }
  .order-record-card__cover { width: 82px; }
  .order-record-card__line { gap-inline: 12px; }
}

@media (max-width: 767px) {
  .order-record-card {
    grid-template-columns: 72px minmax(0, 1fr);
    column-gap: 12px;
    row-gap: 8px;
    padding: 12px;
    background-color: var(--workbench-surface);
    background-image: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  .order-record-card__cover { width: 72px; height: 76px; min-height: 76px; }
  .order-record-card__summary { display: contents; }
  .order-record-card__cover-link { grid-column: 1; grid-row: 2 / span 8; align-self: start; }
  .order-record-card__line { gap: 5px 10px; font-size: 11px; }
  .order-record-card__headline { display: grid; grid-column: 1 / -1; grid-template-columns: 72px minmax(0, 1fr); column-gap: 12px; row-gap: 4px; }
  .order-record-card__summary > .order-record-card__line:not(.order-record-card__headline) { grid-column: 2; }
  .order-record-card__title { grid-column: 1 / -1; width: 100%; font-size: 14px; text-align: center; white-space: normal; }
  .order-record-card__headline-meta { grid-column: 2; display: inline-flex; align-items: center; justify-content: flex-start; gap: 4px; min-width: 0; max-width: 100%; }
  .order-record-card__sn { flex: 0 1 auto; width: auto; min-width: 0; max-width: min(200px, calc(100vw - 180px)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .order-record-card__status,
  .order-record-card__risk-slot { align-items: center; align-self: center; }
  .order-record-card__status :deep(.workbench-status-badge) { min-height: 20px; gap: 4px; padding: 2px 6px; font-size: 10px; }
  .order-record-card__status :deep(.workbench-status-badge__dot) { width: 4px; height: 4px; box-shadow: none; }
  .order-record-card__risk-badge { padding: 2px 6px; font-size: 10px; line-height: 1.2; white-space: nowrap; }
  .order-record-actions {
    grid-column: 1 / -1;
    flex-direction: row;
    flex-wrap: nowrap;
    justify-content: flex-start;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    padding: 10px 0 0;
    border-top: 1px solid var(--workbench-divider);
    border-left: 0;
    scrollbar-width: none;
  }
  .order-record-actions::-webkit-scrollbar { display: none; }
  .order-record-actions__item { width: auto; min-height: 44px; flex: 0 0 auto; white-space: nowrap; }
  .order-record-card__inline-action { min-height: 36px; }
}

@media (max-width: 339px) {
  .order-record-card { grid-template-columns: 64px minmax(0, 1fr); column-gap: 8px; row-gap: 8px; padding: 10px; }
  .order-record-card__cover { width: 64px; height: 70px; min-height: 70px; }
  .order-record-card__headline { grid-template-columns: 64px minmax(0, 1fr); column-gap: 8px; }
}
</style>
