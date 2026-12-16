<template>
  <span v-if="depositNo" class="niuniu-status" :title="depositNo" :aria-label="`牛牛免押${meta.label}，免押单号${depositNo}`">
    <span v-if="!statusOnly" class="niuniu-no">{{ depositNo }}</span>
    <el-tag :type="meta.type || undefined" size="small" effect="light">牛牛·{{ meta.label }}</el-tag>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { getNiuniuStatusMeta } from '@/constants/status'

const props = defineProps({
  depositNo: { type: String, default: '' },
  status: { type: [Number, String], default: null },
  orderStatus: { type: [Number, String], default: null },
  statusOnly: { type: Boolean, default: false }
})

const meta = computed(() => getNiuniuStatusMeta(props.status, props.orderStatus))
</script>

<style scoped>
.niuniu-status { display: inline-flex; min-width: 0; align-items: center; gap: 6px; }
.niuniu-no { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #d97706; font: 700 11px 'SF Mono', 'Fira Code', monospace; }
</style>
