<template>
  <section class="ops-neighbor-flow" data-ops-neighbor-flow aria-label="租客流转">
    <header class="ops-neighbor-flow__header">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="3" />
        <circle cx="16" cy="16" r="3" />
        <path d="M10.5 9.5 13.5 14.5M14.5 6.5H19v4.5M9.5 17.5H5V13" />
      </svg>
      <span>租客流转</span>
    </header>
    <div class="ops-neighbor-flow__stack">
      <OpsPlanNeighborCard
        title="上一租客" direction="previous" :renter="previousRenter"
        :can-query-tracking="canQueryTracking" :can-import-tracking="canImportTracking" :imported-nos="importedNos"
        @track="emit('track', $event)" @import-track="emit('import-track', $event)"
      />
      <OpsPlanNeighborCard
        title="下一租客" direction="next" :renter="nextRenter"
        :can-query-tracking="canQueryTracking" :can-import-tracking="canImportTracking" :imported-nos="importedNos"
        @track="emit('track', $event)" @import-track="emit('import-track', $event)"
      />
    </div>
  </section>
</template>

<script setup>
import OpsPlanNeighborCard from '@/components/OpsPlanNeighborCard.vue'

defineProps({
  previousRenter: { type: Object, default: null },
  nextRenter: { type: Object, default: null },
  canQueryTracking: { type: Boolean, default: false },
  canImportTracking: { type: Boolean, default: false },
  importedNos: { type: Array, default: () => [] }
})
const emit = defineEmits(['track', 'import-track'])
</script>

<style scoped>
.ops-neighbor-flow { min-width: 0; padding: 0 0 0 16px; border-left: 1px solid var(--workbench-divider); background: transparent; }
.ops-neighbor-flow__header { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; color: var(--workbench-text); font-size: 12px; font-weight: 600; }
.ops-neighbor-flow__header svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ops-neighbor-flow__stack { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 16px; min-width: 0; }
.ops-neighbor-flow__stack > :deep(.neighbor-card + .neighbor-card) { border-left: 1px solid var(--workbench-divider); padding-left: 16px; }
@container (max-width: 940px) {
  .ops-neighbor-flow { padding: 12px 0 0; border-left: 0; border-top: 1px solid var(--workbench-divider); }
}
@media (max-width: 767px) {
  .ops-neighbor-flow { padding: 12px 0 0; border-left: 0; border-top: 1px solid var(--workbench-divider); }
  .ops-neighbor-flow__stack { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .ops-neighbor-flow__stack > :deep(.neighbor-card + .neighbor-card) { border-left: 0; padding-left: 0; border-top: 1px solid var(--workbench-divider); padding-top: 12px; }
}
</style>
