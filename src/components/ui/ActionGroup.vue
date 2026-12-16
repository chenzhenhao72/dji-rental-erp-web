<template>
  <div
    class="workbench-action-group"
    :class="[`workbench-action-group--${align}`, `workbench-action-group--scope-${scope}`]"
    :data-mobile-action-scope="scope"
  >
    <slot />
  </div>
</template>
<script setup>
defineProps({
  align: { type: String, default: 'end', validator: value => ['start', 'center', 'end'].includes(value) },
  scope: { type: String, default: 'page', validator: value => ['page', 'filter', 'record', 'dialog'].includes(value) }
})
</script>
<style scoped>
.workbench-action-group { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.workbench-action-group--start { justify-content: flex-start; }
.workbench-action-group--center { justify-content: center; }
.workbench-action-group--end { justify-content: flex-end; }
@media (max-width: 767px) {
  .workbench-action-group {
    width: 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    scrollbar-width: none;
  }
  .workbench-action-group::-webkit-scrollbar { display: none; }
  .workbench-action-group :deep(.el-button) {
    flex: 0 0 auto;
    min-height: 44px !important;
    margin-left: 0 !important;
    white-space: nowrap;
  }
  .workbench-action-group--scope-page :deep(.el-button),
  .workbench-action-group--scope-filter :deep(.el-button),
  .workbench-action-group--scope-dialog :deep(.el-button) {
    flex: 1 1 0;
    min-width: 0;
  }
  .workbench-action-group--scope-record :deep(.el-button),
  .workbench-action-group--scope-record :deep(button) {
    flex: 1 0 68px;
    min-width: 68px;
  }
}
</style>
