<template>
  <button v-if="number" type="button" class="waybill-copy" :aria-label="'复制' + label" :title="label + '：' + number" @click.stop="copyToClipboard(number)">
    <span>{{ number }}</span><el-icon aria-hidden="true"><CopyDocument /></el-icon>
  </button>
</template>

<script setup>
import { CopyDocument } from '@element-plus/icons-vue'
import { copyToClipboard } from '@/utils/clipboard'
defineProps({ number: String, label: { type: String, default: '发货运单号' } })
</script>

<style scoped>
.waybill-copy { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-width: 0; min-height: 44px; border: 0; padding: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; text-align: start; }
.waybill-copy span { min-width: 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.waybill-copy .el-icon { flex: none; }
.waybill-copy:hover, .waybill-copy:focus-visible { color: var(--el-color-primary); }
</style>
