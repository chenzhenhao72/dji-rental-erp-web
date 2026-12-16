<template>
  <div v-if="items.length" class="ops-accessory-summary" data-ops-accessory-summary>
    <span class="ops-accessory-summary__label">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="m4 7 8-4 8 4-8 4-8-4Z" />
        <path d="M4 7v10l8 4 8-4V7M12 11v10" />
      </svg>
      随机配件
    </span>
    <span class="ops-accessory-summary__chips">
      <span v-for="item in items" :key="item" class="ops-accessory-summary__chip" data-ops-accessory-chip>{{ item }}</span>
    </span>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ summary: { type: String, default: '' } })
// 后端用中文顿号连接不同配件；逗号允许作为配件名称自身的一部分。
const items = computed(() => String(props.summary || '').split(/、+/).map(item => item.trim()).filter(Boolean))
</script>

<style scoped>
.ops-accessory-summary { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; color: var(--workbench-text-muted); font-size: 12px; }
.ops-accessory-summary__label,
.ops-accessory-summary__chip {
  min-height: 28px;
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--workbench-warning) 26%, var(--workbench-divider));
  border-radius: 8px;
  background-color: color-mix(in srgb, var(--workbench-warning) 6%, var(--workbench-surface));
  background-image: none;
}
.ops-accessory-summary__label { gap: 5px; padding: 4px 8px; color: var(--workbench-text); font-weight: 680; }
.ops-accessory-summary__label svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ops-accessory-summary__chips { min-width: 0; display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.ops-accessory-summary__chip { padding: 4px 9px; color: var(--workbench-text); font-variant-numeric: tabular-nums; }
</style>
