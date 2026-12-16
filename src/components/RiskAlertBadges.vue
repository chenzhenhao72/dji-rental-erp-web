<template>
  <span v-if="hasRiskAlert(item)" class="risk-alert-badges" :class="{ compact }">
    <el-tag v-if="item.niuniuUnprotected" type="danger" size="small" effect="dark" class="risk-alert-pulse">未免押</el-tag>
    <el-tag v-if="item.scheduleConflict || item.overlapping" type="danger" size="small" effect="dark" class="risk-alert-pulse">租期冲突</el-tag>
    <el-tag v-if="item.niuniuSharedRisk" type="danger" size="small" effect="dark" class="risk-alert-pulse">共租风险</el-tag>
    <el-tag v-if="item.niuniuDeepRisk" type="danger" size="small" effect="dark" class="risk-alert-pulse">风控风险</el-tag>
  </span>
</template>

<script setup>
import { hasRiskAlert } from '@/utils/riskAlert'

defineProps({
  item: { type: Object, required: true },
  compact: { type: Boolean, default: false }
})
</script>

<style scoped>
.risk-alert-badges {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.risk-alert-badges.compact { gap: 4px; }
.risk-alert-pulse {
  animation: risk-tag-pulse 1.2s ease-in-out infinite;
  font-weight: 700;
}
@keyframes risk-tag-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.12); filter: brightness(1); }
  50% { box-shadow: 0 0 0 5px rgba(220, 38, 38, 0.2); filter: brightness(1.14); }
}
@media (prefers-reduced-motion: reduce) {
  .risk-alert-pulse { animation: none; box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.24); }
}
</style>
