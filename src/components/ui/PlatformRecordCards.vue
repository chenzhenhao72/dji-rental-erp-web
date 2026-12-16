<template>
  <RecordCardList
    :records="records"
    :fields="platformFields"
    :actions="actions"
    material="solid"
    :label="label"
    @action="(...args) => emit('action', ...args)"
  >
    <template #header="{ row }">
      <div class="platform-record__header" data-platform-card-header>
        <div class="platform-record__identity">
          <strong>{{ row.name || '-' }}</strong>
          <span class="platform-record__code">{{ row.code || '未设置代码' }}</span>
        </div>
        <StatusBadge :label="row.isDefault ? '默认' : '非默认'" :tone="row.isDefault ? 'success' : 'neutral'" />
      </div>
    </template>
    <template #field-feeRate="{ row }">
      <strong class="platform-record__fee">{{ feeRate(row) }}</strong>
    </template>
    <template #field-remark="{ row }">
      <span>{{ row.remark || '暂无备注' }}</span>
    </template>
  </RecordCardList>
</template>

<script setup>
import RecordCardList from './RecordCardList.vue'
import StatusBadge from './StatusBadge.vue'

defineProps({
  records: { type: Array, default: () => [] },
  actions: { type: Array, default: () => [] },
  label: { type: String, default: '平台卡片' }
})

const emit = defineEmits(['action'])
const feeRate = row => `${(Number(row?.feeRate || 0) * 100).toFixed(2)}%`
const platformFields = Object.freeze([
  { id: 'feeRate', label: '手续费率', primary: true, mobileSpan: 'half', value: feeRate },
  { id: 'remark', label: '备注', mobileSpan: 'full', value: row => row?.remark || '暂无备注' },
  { id: 'createTime', label: '创建时间', mobileSpan: 'full', value: row => row?.createTime || '-' }
])
</script>

<style scoped>
.platform-record__header { display: flex; min-width: 0; align-items: flex-start; justify-content: space-between; gap: 12px; }
.platform-record__identity { display: grid; min-width: 0; gap: 3px; }
.platform-record__identity strong { overflow: hidden; color: var(--workbench-text); font-size: 14px; font-weight: 760; text-overflow: ellipsis; white-space: nowrap; }
.platform-record__code { overflow: hidden; color: var(--workbench-text-muted); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.platform-record__fee { color: var(--workbench-primary); font-size: 15px; font-variant-numeric: tabular-nums; }
</style>
