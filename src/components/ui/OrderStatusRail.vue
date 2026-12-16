<template>
  <ol class="order-status-rail" :class="{ 'order-status-rail--compact': compact, 'order-status-rail--cancelled': isCancelled }" aria-label="订单状态进度" data-order-status-rail>
    <li
      v-for="(node, index) in nodes"
      :key="node.value"
      class="order-status-rail__node"
      :class="{ 'is-complete': !isCancelled && index < activeIndex, 'is-current': !isCancelled && index === activeIndex }"
      :data-order-status-node="node.value"
    >
      <span class="order-status-rail__dot" aria-hidden="true"></span>
      <span class="order-status-rail__label">{{ node.label }}</span>
      <span v-if="index < nodes.length - 1" class="order-status-rail__line" aria-hidden="true"></span>
    </li>
    <li v-if="isCancelled" class="order-status-rail__node is-current is-cancelled" data-order-status-node="CANCELLED">
      <span class="order-status-rail__dot" aria-hidden="true"></span>
      <span class="order-status-rail__label">已取消</span>
    </li>
  </ol>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  status: { type: String, default: '' },
  compact: { type: Boolean, default: false }
})

const nodes = Object.freeze([
  { value: 'PENDING', label: '待确认' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'SHIPPED', label: '已发货' },
  { value: 'DELIVERED', label: '已送达' },
  { value: 'RETURNING', label: '退货中' },
  { value: 'COMPLETED', label: '已完成' }
])
const isCancelled = computed(() => props.status === 'CANCELLED')
const activeIndex = computed(() => Math.max(0, nodes.findIndex(node => node.value === props.status)))
</script>

<style scoped>
.order-status-rail { min-width: 0; display: flex; align-items: flex-start; margin: 0; padding: 4px 0 0; list-style: none; }
.order-status-rail__node { position: relative; flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; color: var(--workbench-text-muted); font-size: 10px; font-weight: 650; text-align: center; }
.order-status-rail__dot { position: relative; z-index: 1; width: 9px; height: 9px; border: 2px solid color-mix(in srgb, var(--workbench-divider) 82%, transparent); border-radius: 50%; background: var(--workbench-surface); box-shadow: 0 0 0 3px color-mix(in srgb, var(--workbench-divider) 8%, transparent); }
.order-status-rail__line { position: absolute; top: 4px; left: calc(50% + 7px); right: calc(-50% + 7px); height: 1px; background: color-mix(in srgb, var(--workbench-divider) 72%, transparent); }
.order-status-rail__label { max-width: 64px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.order-status-rail__node.is-complete { color: var(--workbench-primary); }
.order-status-rail__node.is-complete .order-status-rail__dot { border-color: var(--workbench-primary); background: var(--workbench-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--workbench-primary) 12%, transparent); }
.order-status-rail__node.is-complete .order-status-rail__line { background: color-mix(in srgb, var(--workbench-primary) 66%, var(--workbench-divider)); }
.order-status-rail__node.is-current { color: var(--workbench-primary); font-weight: 780; }
.order-status-rail__node.is-current .order-status-rail__dot { width: 11px; height: 11px; margin-top: -1px; border-color: var(--workbench-primary); background: var(--workbench-primary); box-shadow: 0 0 0 4px color-mix(in srgb, var(--workbench-primary) 16%, transparent), 0 3px 10px color-mix(in srgb, var(--workbench-primary) 28%, transparent); }
.order-status-rail__node.is-cancelled { color: var(--workbench-danger); }
.order-status-rail__node.is-cancelled .order-status-rail__dot { border-color: var(--workbench-danger); background: var(--workbench-danger); box-shadow: 0 0 0 4px color-mix(in srgb, var(--workbench-danger) 13%, transparent); }
.order-status-rail--compact { padding-top: 2px; }
.order-status-rail--compact .order-status-rail__node { gap: 4px; font-size: 9px; }
@media (max-width: 767px) { .order-status-rail__label { max-width: 52px; font-size: 9px; } }
</style>
