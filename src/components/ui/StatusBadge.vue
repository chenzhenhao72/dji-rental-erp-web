<template><span class="workbench-status-badge" :class="`workbench-status-badge--${tone}`" :style="color ? { '--badge-color': color } : undefined"><span class="workbench-status-badge__dot" aria-hidden="true"></span><slot>{{ label }}</slot></span></template>
<script setup>defineProps({ label: { type: String, default: '' }, tone: { type: String, default: 'neutral', validator: value => ['neutral', 'primary', 'success', 'warning', 'danger'].includes(value) }, color: { type: String, default: '' } })</script>
<style scoped>
.workbench-status-badge { --badge-color: var(--workbench-text-muted); display: inline-flex; align-items: center; gap: 7px; min-height: 26px; padding: 3px 10px; border: 1px solid color-mix(in srgb, var(--badge-color) 24%, transparent); border-radius: var(--workbench-chip-radius); background: color-mix(in srgb, var(--badge-color) 9%, transparent); color: var(--badge-color); font-size: 12px; font-weight: 680; line-height: 1.2; }
.workbench-status-badge__dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 10%, transparent); }
.workbench-status-badge--primary { --badge-color: var(--workbench-primary); }
.workbench-status-badge--success { --badge-color: var(--workbench-success); }
.workbench-status-badge--warning { --badge-color: var(--workbench-warning); }
.workbench-status-badge--danger { --badge-color: var(--workbench-danger); }
</style>
