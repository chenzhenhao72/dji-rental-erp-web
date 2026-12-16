<template>
  <section
    class="workbench-data-surface"
    :class="[`workbench-data-surface--${bodyMode}`, { 'workbench-data-surface--mobile-inset': mobileInset }]"
    :data-body-mode="bodyMode"
    :aria-label="label || undefined"
  >
    <header v-if="title || $slots.header" class="workbench-data-surface__header"><h2 v-if="title">{{ title }}</h2><slot name="header" /></header>
    <div class="workbench-data-surface__body"><slot /></div>
    <footer v-if="$slots.footer" class="workbench-data-surface__footer"><slot name="footer" /></footer>
  </section>
</template>
<script setup>
defineProps({
  title: { type: String, default: '' },
  label: { type: String, default: '' },
  bodyMode: { type: String, default: 'flush', validator: value => ['flush', 'inset'].includes(value) },
  mobileInset: { type: Boolean, default: false }
})
</script>
<style scoped>
.workbench-data-surface { min-width: 0; overflow: hidden; border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent); border-radius: var(--workbench-panel-radius); background: var(--workbench-surface); box-shadow: 0 12px 34px rgba(18, 32, 61, .045), inset 0 1px 0 color-mix(in srgb, #fff 82%, transparent); }
.workbench-data-surface__header, .workbench-data-surface__footer { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; }
.workbench-data-surface__header::after, .workbench-data-surface__footer::before { content: ''; position: absolute; left: 20px; right: 20px; height: 1px; background: linear-gradient(to right, transparent, var(--workbench-divider) 8%, var(--workbench-divider) 92%, transparent); }
.workbench-data-surface__header::after { bottom: 0; }
.workbench-data-surface__footer::before { top: 0; }
h2 { margin: 0; font-size: 16px; letter-spacing: -.02em; }
.workbench-data-surface__body { min-width: 0; overflow-x: auto; }
.workbench-data-surface--inset .workbench-data-surface__body { box-sizing: border-box; padding-inline: 20px; padding-bottom: 16px; }
.workbench-data-surface--inset .workbench-data-surface__body :deep(.workbench-record-list--desktop-flat) { padding-inline: 0; }
:global(html.dark) .workbench-data-surface { box-shadow: 0 14px 38px rgba(0, 0, 0, .2), inset 0 1px 0 rgba(255, 255, 255, .045); }
@media (min-width: 768px) and (max-width: 1024px) {
  .workbench-data-surface--inset .workbench-data-surface__header,
  .workbench-data-surface--inset .workbench-data-surface__footer { padding-inline: 16px; }
  .workbench-data-surface--inset .workbench-data-surface__header::after,
  .workbench-data-surface--inset .workbench-data-surface__footer::before { left: 16px; right: 16px; }
  .workbench-data-surface--inset .workbench-data-surface__body { padding-inline: 16px; }
}
@media (max-width: 767px) {
  .workbench-data-surface__header, .workbench-data-surface__footer { padding: 16px; }
  .workbench-data-surface__header::after, .workbench-data-surface__footer::before { left: 16px; right: 16px; }
  .workbench-data-surface--inset .workbench-data-surface__body { padding: 0; }
  .workbench-data-surface--inset.workbench-data-surface--mobile-inset .workbench-data-surface__body { padding: 0 16px 16px; }
}
</style>
