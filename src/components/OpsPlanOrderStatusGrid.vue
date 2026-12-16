<template>
  <div class="ops-order-status-grid" data-ops-order-status-grid>
    <CopyableText class="ops-order-status-grid__order-no" :value="item.orderNo" label="订单号" />
    <BenefitBadge :row="item" />

    <div
      class="ops-order-status-grid__actions"
      data-ops-order-status-actions
      :data-status-count="statusItems.length"
      aria-label="订单状态"
    >
      <div
        v-for="statusItem in statusItems"
        :key="statusItem.id"
        class="ops-order-status-grid__item"
        :class="`is-${statusItem.kind}`"
        data-ops-order-status-item
        :data-status-id="statusItem.id"
        data-ops-status-span="auto"
      >
        <el-tag
          v-if="statusItem.kind === 'risk'"
          type="danger"
          size="small"
          effect="dark"
          class="ops-order-status-grid__risk"
        >{{ statusItem.label }}</el-tag>

        <OpsPlanNiuniuStatus
          v-else-if="statusItem.kind === 'niuniu'"
          :deposit-no="item.niuniuDepositNo"
          :status="item.niuniuExternalStatus"
          :order-status="item.niuniuExternalOrderStatus"
          status-only
        />

        <el-button
          v-else-if="statusItem.kind === 'action'"
          data-mobile-inline-action
          :data-mobile-action-tone="statusItem.tone"
          data-ops-order-status-action
          :type="statusItem.tone"
          link
          size="small"
          @click="emit(statusItem.event, item)"
        >{{ statusItem.label }}</el-button>

        <el-tag
          v-else
          :type="statusItem.tone || undefined"
          size="small"
          effect="light"
        >{{ statusItem.label }}</el-tag>
      </div>
    </div>
  </div>
</template>

<script setup>
import BenefitBadge from '@/components/benefit/BenefitBadge.vue'
import { computed } from 'vue'
import CopyableText from '@/components/ui/CopyableText.vue'
import OpsPlanNiuniuStatus from '@/components/OpsPlanNiuniuStatus.vue'
import { getOrderStatusText, getOrderStatusTagType } from '@/constants/status'
import { useUserStore } from '@/store/user'

const props = defineProps({
  item: { type: Object, required: true },
  canGenerateNiuniu: { type: Boolean, default: false },
  trackSignedHint: { type: Boolean, default: false }
})

const emit = defineEmits(['generate-niuniu', 'id-card-waive'])
const userStore = useUserStore()

const statusItems = computed(() => {
  const item = props.item || {}
  const items = []

  if (item.niuniuUnprotected) items.push({ id: 'risk-unprotected', kind: 'risk', label: '未免押' })
  if (item.scheduleConflict || item.overlapping) items.push({ id: 'risk-conflict', kind: 'risk', label: '租期冲突' })
  if (item.niuniuSharedRisk) items.push({ id: 'risk-shared', kind: 'risk', label: '共租风险' })
  if (item.niuniuDeepRisk) items.push({ id: 'risk-deep', kind: 'risk', label: '风控风险' })

  if (item.niuniuDepositNo) {
    items.push({ id: 'niuniu-status', kind: 'niuniu' })
  } else if (props.canGenerateNiuniu) {
    if (userStore.hasPermission('niuniu:update')) {
      items.push({ id: 'generate-niuniu', kind: 'action', label: '生成免押码', tone: 'warning', event: 'generate-niuniu' })
    }
    if (userStore.hasPermission('rental-order:update')) {
      items.push({ id: 'id-card-waive', kind: 'action', label: '身份证免押', tone: 'primary', event: 'id-card-waive' })
    }
  }

  items.push({
    id: 'order-status',
    kind: 'status',
    label: getOrderStatusText(item.status),
    tone: getOrderStatusTagType(item.status)
  })

  if (props.trackSignedHint) {
    items.push({ id: 'track-signed', kind: 'status', label: '轨迹已签收', tone: 'success' })
  }

  return items
})

</script>

<style scoped>
.ops-order-status-grid {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  min-width: 0;
  margin-bottom: 10px;
}
.ops-order-status-grid__order-no {
  min-width: 0;
  margin-right: auto;
  color: var(--text-1);
  font: 700 14px 'SF Mono', 'Fira Code', monospace;
}
.ops-order-status-grid__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}
.ops-order-status-grid__item {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  max-width: 100%;
  min-width: 0;
}
.ops-order-status-grid__item :deep(.el-tag) {
  height: 24px;
  max-width: 100%;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
}
@media (min-width: 768px) {
  .ops-order-status-grid__item :deep(.el-button[data-ops-order-status-action]) {
    width: auto !important;
    height: 28px !important;
    min-height: 28px !important;
    margin: 0 !important;
    padding: 0 8px !important;
    border-radius: 5px;
    font-size: 12px !important;
    white-space: nowrap !important;
  }
}
.ops-order-status-grid__risk {
  animation: ops-order-risk-pulse 1.2s ease-in-out infinite;
  font-weight: 700;
}
@keyframes ops-order-risk-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.12); }
  50% { box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.18); }
}
@media (max-width: 767px) {
  .ops-order-status-grid { gap: 4px 8px; }
  .ops-order-status-grid__order-no { font-size: 13px; }
  .ops-order-status-grid__item :deep(.el-button[data-ops-order-status-action]) {
    /* Override the page-wide 44px button minimum, not the shared mobile action styling. */
    min-height: var(--mobile-inline-action-visual-height) !important;
  }
  .ops-order-status-grid__item :deep(.el-button[data-ops-order-status-action]::after) {
    /* Absolute insets start at the padding edge: include both 1px borders in the hit area. */
    margin-block: -1px;
  }
  .ops-order-status-grid__risk { animation: none; box-shadow: inset 0 0 0 1px rgba(220, 38, 38, 0.24); }
}
@media (prefers-reduced-motion: reduce) {
  .ops-order-status-grid__risk { animation: none; box-shadow: inset 0 0 0 1px rgba(220, 38, 38, 0.24); }
}
</style>
