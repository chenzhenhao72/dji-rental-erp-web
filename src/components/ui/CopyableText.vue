<template>
  <button
    v-if="copyValue"
    type="button"
    class="copyable-text"
    :title="`点击复制${label}`"
    :aria-label="`复制${label}`"
    @click.stop="copyToClipboard(copyValue)"
  >{{ copyValue }}</button>
  <span v-else class="copyable-text-empty">{{ emptyText }}</span>
</template>

<script setup>
import { computed } from 'vue'
import { copyToClipboard } from '@/utils/clipboard'

const props = defineProps({
  value: { type: [String, Number], default: '' },
  label: { type: String, default: '内容' },
  emptyText: { type: String, default: '-' }
})
const copyValue = computed(() => {
  const value = String(props.value ?? '').trim()
  return ['-', '—', '–'].includes(value) ? '' : value
})
</script>

<style scoped>
.copyable-text {
  display: inline-block;
  max-width: 100%;
  min-width: 0;
  min-height: 24px;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
  line-height: 1.6;
  text-align: start;
  text-decoration: underline dotted var(--workbench-divider, #cbd5e1);
  text-underline-offset: 4px;
  white-space: normal;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.copyable-text:hover {
  color: var(--workbench-primary, #316cff);
  text-decoration-color: currentColor;
}
.copyable-text:focus-visible {
  outline: 2px solid var(--workbench-primary, #316cff);
  outline-offset: 3px;
}
.copyable-text-empty { color: var(--workbench-text-muted); }
@media (max-width: 767px) {
  .copyable-text { min-height: 44px; padding-block: 8px; }
}
</style>
