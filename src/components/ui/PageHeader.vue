<template>
  <header class="workbench-page-header" :class="{ 'workbench-page-header--mobile-compact': mobileCompact }">
    <div class="workbench-page-header__copy">
      <p v-if="eyebrow" class="workbench-page-header__eyebrow">{{ eyebrow }}</p>
      <h1>{{ title }}</h1>
      <p v-if="description" class="workbench-page-header__description">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="workbench-page-header__actions"><slot name="actions" /></div>
  </header>
</template>
<script setup>
defineProps({
  title: { type: String, required: true },
  eyebrow: { type: String, default: '' },
  description: { type: String, default: '' },
  mobileCompact: { type: Boolean, default: false }
})
</script>
<style scoped>
.workbench-page-header { display: flex; width: 100%; min-width: 0; box-sizing: border-box; align-items: end; justify-content: space-between; gap: 20px; padding: 4px 2px 2px; }
.workbench-page-header__copy { min-width: 0; }
.workbench-page-header__eyebrow { margin: 0 0 7px; color: var(--workbench-primary); font-size: 12px; font-weight: 700; letter-spacing: .01em; }
h1 { margin: 0; color: var(--workbench-text); font-size: clamp(25px, 2.1vw, 34px); line-height: 1.12; letter-spacing: -.035em; }
.workbench-page-header__description { margin: 8px 0 0; max-width: 70ch; color: var(--workbench-text-muted); font-size: 13px; line-height: 1.6; }
.workbench-page-header__actions { flex: none; }
@media (max-width: 767px) {
  .workbench-page-header { align-items: stretch; flex-direction: column; gap: 12px; padding-inline: 2px; }
  h1 { font-size: 26px; }
  .workbench-page-header__description { margin-top: 6px; }
  .workbench-page-header--mobile-compact { gap: 8px; padding-block: 0; }
  .workbench-page-header--mobile-compact h1 { font-size: 22px; line-height: 1.18; letter-spacing: -.025em; }
  .workbench-page-header--mobile-compact .workbench-page-header__description {
    display: -webkit-box;
    margin-top: 4px;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    line-height: 1.45;
  }
  .workbench-page-header--mobile-compact .workbench-page-header__actions { min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .workbench-page-header--mobile-compact .workbench-page-header__actions::-webkit-scrollbar { display: none; }
  .workbench-page-header--mobile-compact .workbench-page-header__actions :deep(.workbench-action-group) { flex-wrap: nowrap; gap: 6px; min-width: max-content; }
  .workbench-page-header--mobile-compact .workbench-page-header__actions :deep(.el-button) { min-height: 44px; padding-inline: 10px !important; font-size: 12px !important; }
}
</style>
