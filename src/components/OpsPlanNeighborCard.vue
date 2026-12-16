<template>
  <article
    class="neighbor-card"
    :class="[
      `neighbor-card--${direction}`,
      { 'is-empty': !renter, 'has-conflict': renter?.overlapping, 'risk-alert-card': hasRiskAlert(renter) }
    ]"
    data-ops-neighbor-card
    :data-neighbor-direction="direction"
  >
    <div class="neighbor-content">
      <header class="neighbor-header">
        <div class="neighbor-header__statuses">
          <span class="neighbor-title">{{ title }}</span>
          <RiskAlertBadges v-if="renter" :item="renter" compact />
          <el-tag v-if="renter" :type="getOrderStatusTagType(renter.status)" size="small" effect="plain">
            {{ getOrderStatusText(renter.status) }}
          </el-tag>
        </div>
        <strong v-if="renter" class="neighbor-fee">{{ renter.totalRentalFee != null ? `¥${renter.totalRentalFee}` : '租金 -' }}</strong>
      </header>

      <template v-if="renter">
        <div class="neighbor-customer">
          <span class="neighbor-customer__name" :title="renter.customerName || '-'">{{ renter.customerName || '-' }}</span>
          <OpsPlanNiuniuStatus
            v-if="renter.niuniuDepositNo"
            class="neighbor-customer__niuniu"
            :deposit-no="renter.niuniuDepositNo"
            :status="renter.niuniuExternalStatus"
            :order-status="renter.niuniuExternalOrderStatus"
            status-only
          />
        </div>
        <dl class="neighbor-facts">
          <div class="neighbor-fact neighbor-fact--wide"><dt>手机</dt><dd><CopyableText :value="renter.customerMobile" label="手机号" /></dd></div>
          <div class="neighbor-fact neighbor-fact--wide neighbor-fact--period"><dt>租期</dt><dd>{{ renter.startDate || '-' }} ~ {{ renter.endDate || '-' }}</dd></div>
          <div class="neighbor-fact neighbor-fact--full">
            <dt>订单号</dt>
            <dd class="neighbor-order-reference">
              <CopyableText :value="renter.orderNo" label="订单号" />
              <span class="neighbor-operating-shop" data-neighbor-operating-shop>{{ operatingShopText }}</span>
            </dd>
          </div>
          <div v-if="renter.niuniuDepositNo" class="neighbor-fact neighbor-fact--full neighbor-fact--niuniu">
            <dt>牛牛免押</dt>
            <dd><CopyableText :value="renter.niuniuDepositNo" label="牛牛免押号" /></dd>
          </div>
          <div v-for="entry in trackingEntries" :key="entry.type" class="neighbor-fact neighbor-fact--tracking">
            <dt>{{ entry.label }}</dt>
            <dd>
              <CopyableText class="neighbor-tracking-number" :value="entry.no" :label="`${entry.label}单号`" />
              <span v-if="entry.no" class="neighbor-tracking-actions" data-neighbor-tracking-actions>
                <button type="button"
                  v-if="canQueryTracking"
                  :data-neighbor-track="entry.type"
                  :aria-label="`查询${title}${entry.label}物流`"
                  class="neighbor-tracking-action"
                  :data-mobile-action-tone="entry.jd ? 'success' : 'primary'"
                  @click.stop="emit('track', { renter, type: entry.type })"
                >{{ entry.jd ? '京东' : '跟踪' }}</button>
                <button type="button"
                  v-if="entry.jd && canImportTracking && renter.id != null"
                  :data-neighbor-import="entry.type"
                  :aria-label="`录入${title}${entry.label}物流轨迹`"
                  :title="entry.imported ? '已录入轨迹，可重新录入' : '录入物流轨迹'"
                  class="neighbor-tracking-action"
                  :data-mobile-action-tone="entry.imported ? 'success' : 'warning'"
                  @click.stop="emit('import-track', { renter, type: entry.type })"
                >录入</button>
              </span>
            </dd>
          </div>
        </dl>
      </template>

      <div v-else class="neighbor-empty">暂无{{ title }}</div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import CopyableText from '@/components/ui/CopyableText.vue'
import { getOrderStatusText, getOrderStatusTagType } from '@/constants/status'
import OpsPlanNiuniuStatus from '@/components/OpsPlanNiuniuStatus.vue'
import RiskAlertBadges from '@/components/RiskAlertBadges.vue'
import { hasRiskAlert } from '@/utils/riskAlert'
import { isJdTracking, normalizeTrackingNo } from '@/utils/orderTracking'

const props = defineProps({
  title: { type: String, required: true },
  renter: { type: Object, default: null },
  direction: { type: String, default: 'previous', validator: value => ['previous', 'next'].includes(value) },
  canQueryTracking: { type: Boolean, default: false },
  canImportTracking: { type: Boolean, default: false },
  importedNos: { type: Array, default: () => [] }
})
const emit = defineEmits(['track', 'import-track'])
const operatingShopText = computed(() => {
  const shop = String(props.renter?.platformMerchantName || '').trim()
  return shop ? `店铺：${shop}` : '店铺未记录'
})
const trackingEntries = computed(() => props.renter ? [
  { type: 'send', label: '发货', no: props.renter.trackingNoSend },
  { type: 'return', label: '退货', no: props.renter.trackingNoReturn }
].map(entry => {
  const no = normalizeTrackingNo(entry.no)
  return { ...entry, no, jd: isJdTracking(no), imported: props.importedNos.includes(no) }
}) : [])
</script>

<style scoped>
.neighbor-card {
  min-width: 0;
  padding: 0;
  color: var(--workbench-text);
  background-color: color-mix(in srgb, var(--workbench-primary) 4%, var(--workbench-surface));
}
.neighbor-card--next {
  background-color: color-mix(in srgb, var(--workbench-success) 6%, var(--workbench-surface));
}
.neighbor-card.has-conflict,
.neighbor-card.risk-alert-card {
  border-left: 2px solid var(--workbench-danger);
  padding-left: 8px;
  background-color: color-mix(in srgb, var(--workbench-danger) 7%, var(--workbench-surface));
}
.neighbor-card.risk-alert-card { animation: risk-neighbor-pulse 1.2s ease-in-out infinite; }
@keyframes risk-neighbor-pulse {
  0%, 100% { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--workbench-danger) 15%, transparent); }
  50% { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--workbench-danger) 65%, transparent); }
}
@media (prefers-reduced-motion: reduce) { .neighbor-card.risk-alert-card { animation: none; } }
.neighbor-content { min-width: 0; }
.neighbor-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  min-width: 0;
}
.neighbor-header__statuses { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; }
.neighbor-title { color: var(--workbench-text-muted); font-size: 12px; font-weight: 600; }
.neighbor-header__statuses :deep(.el-tag) { flex: none; height: 22px; padding-inline: 6px; font-size: 12px; border-radius: 5px; }
.neighbor-fee { align-self: center; color: var(--workbench-text); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.neighbor-customer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; margin-top: 7px; }
.neighbor-customer__name { color: var(--workbench-text); font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
.neighbor-customer__niuniu { margin-left: auto; font-weight: 400; }
.neighbor-customer__niuniu :deep(.el-tag) { height: 22px; padding-inline: 5px; font-size: 12px; }
.neighbor-facts { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; min-width: 0; margin: 6px 0 0; }
.neighbor-fact { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: baseline; column-gap: 6px; min-width: 0; font-size: 12px; line-height: 1.7; }
.neighbor-fact dt { margin: 0; color: var(--workbench-text-muted); white-space: nowrap; }
.neighbor-fact dd { min-width: 0; margin: 0; color: var(--workbench-text); overflow-wrap: anywhere; }
.neighbor-order-reference { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 8px; }
.neighbor-order-reference > :deep(.copyable-text) { flex: 0 1 auto; min-width: 0; }
.neighbor-operating-shop { min-width: 0; max-width: 100%; color: var(--workbench-text-muted); white-space: normal; overflow-wrap: anywhere; }
.neighbor-fact--niuniu dd { color: var(--workbench-warning); }
.neighbor-fact--tracking dd { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; column-gap: 6px; }
.neighbor-tracking-number { justify-self: start; }
.neighbor-tracking-actions { display: flex; align-items: center; gap: 6px; }
.neighbor-tracking-actions .neighbor-tracking-action {
  flex: none;
  appearance: none;
  cursor: pointer;
  color: var(--workbench-primary);
  font-family: inherit;
  min-width: 0;
  height: 24px !important;
  min-height: 24px !important;
  margin: 0 !important;
  padding: 0 2px !important;
  border: 0 !important;
  border-radius: 3px !important;
  background: transparent !important;
  box-shadow: none !important;
  font-size: 12px;
  line-height: 1.6;
}
.neighbor-tracking-action[data-mobile-action-tone="success"] { color: var(--workbench-success); }
.neighbor-tracking-action[data-mobile-action-tone="warning"] { color: var(--workbench-warning); }
.neighbor-tracking-action:hover { text-decoration: underline; text-underline-offset: 3px; }
.neighbor-tracking-action:focus-visible { outline: 2px solid var(--workbench-primary); outline-offset: 2px; }
.neighbor-empty { margin-top: 6px; color: var(--workbench-text-muted); font-size: 12px; line-height: 1.7; }
@media (max-width: 767px) {
  .neighbor-fact { font-size: 13px; }
  .neighbor-tracking-actions .neighbor-tracking-action { min-height: 44px !important; height: 44px !important; min-width: 44px; }
}
</style>
