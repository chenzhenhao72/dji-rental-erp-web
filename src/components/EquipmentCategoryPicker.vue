<template>
  <div class="equipment-category-picker">
    <el-select
      v-if="showCategory"
      data-equipment-category-select
      :model-value="normalizedCategoryId"
      clearable
      filterable
      placeholder="请选择设备分类"
      :disabled="disabled || loading"
      @update:model-value="onCategoryChange"
    >
      <el-option v-for="category in categories" :key="category.id" :label="category.label" :value="category.id" />
    </el-select>

    <el-select
      v-if="showEquipment"
      ref="equipmentSelect"
      data-equipment-select
      :model-value="effectiveModelValue"
      filterable
      clearable
      :filter-method="onEquipmentFilter"
      :loading="loading"
      :disabled="disabled"
      :placeholder="devicePlaceholder"
      popper-class="equipment-smart-picker-popper"
      @update:model-value="onEquipmentChange"
    >
      <template v-if="recommendationLoading || bestRecommendation || recommendationMessage" #header>
        <div v-if="recommendationLoading" class="equipment-recommendation-state">推荐计算中…</div>
        <div v-else-if="bestRecommendation" class="equipment-recommendation-card equipment-recommendation-card--best">
          <div class="equipment-recommendation-card__head">
            <span class="equipment-recommendation-card__badge">算法最优</span>
            <strong>{{ bestRecommendation.equipmentName || '-' }}</strong>
            <span>{{ bestRecommendation.equipmentSn || '-' }}</span>
            <span class="equipment-recommendation-card__status">可用</span>
          </div>
          <div class="equipment-recommendation-timeline">{{ recommendationTimeline(bestRecommendation) }}</div>
          <div class="equipment-recommendation-card__reason">{{ bestRecommendation.reasonText }}</div>
          <div v-if="bestRecommendation.consolidationBenefit" class="equipment-recommendation-benefit">{{ consolidationSummary(bestRecommendation) }}</div>
          <div class="equipment-recommendation-card__footer">
            <span>剩余空闲 {{ bestRecommendation.totalRemainingDays || 0 }} 天</span>
            <el-button size="small" type="primary" @click.stop="adoptRecommendation(bestRecommendation)">采用推荐</el-button>
          </div>
        </div>
        <div v-else class="equipment-recommendation-state">{{ recommendationMessage }}</div>
      </template>
      <el-option
        v-for="item in orderedEquipment"
        :key="String(item.id)"
        :label="optionLabel(item)"
        :value="optionValue(item)"
        :disabled="isDisabled(item)"
        :class="{
          'equipment-recommendation-best-option--hidden': recommendationOf(item)?.algorithmBest,
          'equipment-recommendation-blocked-option': Boolean(blockedRecommendationOf(item))
        }"
      >
        <div v-if="featuredRecommendationOf(item)" class="equipment-recommendation-option" :class="{ 'is-best': featuredRecommendationOf(item).algorithmBest }">
          <div class="equipment-recommendation-option__head">
            <span class="equipment-recommendation-option__badge">{{ recommendationRankLabel(featuredRecommendationOf(item)) }}</span>
            <strong>{{ item.name || '-' }}</strong><span>{{ item.sn || '-' }}</span>
            <span class="equipment-recommendation-card__status">可用</span>
          </div>
          <div class="equipment-recommendation-timeline">{{ recommendationTimeline(featuredRecommendationOf(item)) }}</div>
          <div v-if="featuredRecommendationOf(item).consolidationBenefit" class="equipment-recommendation-benefit">{{ consolidationSummary(featuredRecommendationOf(item)) }}</div>
          <div class="equipment-recommendation-option__meta">{{ featuredRecommendationOf(item).reasonText }} · 剩余空闲 {{ featuredRecommendationOf(item).totalRemainingDays || 0 }} 天</div>
        </div>
        <span v-else class="equipment-category-picker__option">
          <span class="equipment-category-picker__availability" :class="availabilityClass(item)">{{ availabilityMark(item) }}</span>
          <span class="equipment-category-picker__option-copy">
            <span class="equipment-category-picker__option-text">{{ item.sn }} - {{ item.name }}</span>
            <small v-if="blockedRecommendationOf(item)" class="equipment-recommendation-blocked-reason">
              {{ blockedRecommendationOf(item).blockedReason }}
            </small>
          </span>
        </span>
      </el-option>
      <template #empty>
        <el-empty :image-size="56" :description="emptyDescription" />
      </template>
    </el-select>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import {
  equipmentCategoryOptions,
  filterEquipmentCandidates,
  isEquipmentInAvailabilitySnapshot,
  normalizeEquipmentCategoryId
} from './equipmentCategoryPicker'
import { orderRecommendationCandidates } from '@/utils/equipmentRecommendation'

const props = defineProps({
  modelValue: { type: [String, Number], default: null },
  categoryId: { type: [String, Number], default: null },
  equipment: { type: Array, default: () => [] },
  availabilityMap: { type: Object, default: null },
  statusMap: { type: Object, default: () => ({}) },
  availabilityChecked: { type: Boolean, default: true },
  disabled: Boolean,
  loading: Boolean,
  editId: { type: [String, Number], default: null },
  stringValue: { type: Boolean, default: true },
  showCategory: { type: Boolean, default: true },
  showEquipment: { type: Boolean, default: true },
  recommendationCandidates: { type: Array, default: () => [] },
  recommendationUnavailable: { type: Array, default: () => [] },
  recommendationLoading: Boolean,
  recommendationMessage: { type: String, default: '' },
  startDate: { type: String, default: '' },
  endDate: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'update:categoryId', 'adopt-recommendation'])

const equipmentSelect = ref(null)
const query = ref('')
const normalizedCategoryId = computed(() => normalizeEquipmentCategoryId(props.categoryId))
const categories = computed(() => equipmentCategoryOptions(props.equipment))
const filteredEquipment = computed(() => filterEquipmentCandidates(
  (props.equipment || []).map(item => ({ ...item, status: statusOf(item) })),
  normalizedCategoryId.value, query.value,
  { availabilityMap: props.availabilityMap, availabilityChecked: props.availabilityChecked }
))
const orderedEquipment = computed(() => orderRecommendationCandidates(filteredEquipment.value, props.recommendationCandidates))
const recommendationMap = computed(() => new Map((props.recommendationCandidates || []).map(item => [String(item.equipmentId), item])))
const unavailableRecommendationMap = computed(() => new Map((props.recommendationUnavailable || []).map(item => [String(item.equipmentId), item])))
const bestRecommendation = computed(() => (props.recommendationCandidates || []).find(item => item.algorithmBest)
  || (props.recommendationCandidates || [])[0] || null)
const historicalDisabledEquipment = computed(() => (props.editId == null ? null : (props.equipment || []).find(item =>
  String(item?.id) === String(props.modelValue)
  && (['MAINTENANCE', 'BROKEN', 'DISABLED', 'SOLD'].includes(String(statusOf(item) || '').toUpperCase())
    || !isEquipmentInAvailabilitySnapshot(item, props.availabilityMap, props.availabilityChecked)))) || null)
const effectiveModelValue = computed(() => historicalDisabledEquipment.value ? null : props.modelValue)
const devicePlaceholder = computed(() => {
  if (historicalDisabledEquipment.value) {
    return `${historicalDisabledEquipment.value.sn || '-'} - ${historicalDisabledEquipment.value.name || '-'}（${({ MAINTENANCE: '维修中', BROKEN: '故障', DISABLED: '已禁用', SOLD: '已卖出' })[statusOf(historicalDisabledEquipment.value)] || '退出库存'}，历史关联）`
  }
  return props.disabled ? '请先选择日期和时效' : '按名称或 SN 搜索设备'
})
const emptyDescription = computed(() => normalizedCategoryId.value ? '该分类下没有匹配设备' : '没有匹配设备')

const optionValue = item => props.stringValue ? String(item.id) : item.id
const optionLabel = item => `${item.sn || '-'} - ${item.name || '-'}`
const availabilityOf = item => {
  const mapped = props.availabilityMap?.[item.id]
  return mapped === undefined ? item.available : mapped
}
const statusOf = item => props.statusMap?.[item.id] || item.status
const isDisabled = item => ['MAINTENANCE', 'BROKEN', 'DISABLED', 'SOLD'].includes(statusOf(item))
  || Boolean(blockedRecommendationOf(item))
  || (props.availabilityChecked && availabilityOf(item) === false && !recommendationOf(item)?.eligible)
const isCurrentEditEquipment = item => props.editId != null
  && String(item.id) === String(props.modelValue)
const availabilityMark = item => {
  if (['MAINTENANCE', 'BROKEN', 'DISABLED', 'SOLD'].includes(statusOf(item))) return '○'
  if (isCurrentEditEquipment(item)) return '🟣'
  if (availabilityOf(item) === true) return '🟢'
  if (availabilityOf(item) === false) return '🔴'
  return ''
}
const availabilityClass = item => ({
  maintenance: statusOf(item) === 'MAINTENANCE',
  current: isCurrentEditEquipment(item),
  available: availabilityOf(item) === true,
  unavailable: availabilityOf(item) === false
})

const onEquipmentFilter = value => {
  query.value = value
}

const onCategoryChange = value => {
  const nextCategoryId = normalizeEquipmentCategoryId(value)
  if (nextCategoryId === normalizedCategoryId.value) return
  query.value = ''
  emit('update:categoryId', nextCategoryId)
  emit('update:modelValue', null)
}
const onEquipmentChange = value => emit('update:modelValue', value == null || value === '' ? null : value)
const recommendationOf = item => recommendationMap.value.get(String(item?.id))
const blockedRecommendationOf = item => unavailableRecommendationMap.value.get(String(item?.id))
const featuredRecommendationOf = item => {
  const candidate = recommendationOf(item)
  return candidate && Number(candidate.rank || 999) <= 3 ? candidate : null
}
const recommendationRankLabel = candidate => candidate.algorithmBest ? '算法最优' : `备选 ${Math.max(1, Number(candidate.rank || 2) - 1)}`
const consolidationSummary = candidate => {
  const benefit = candidate?.consolidationBenefit
  if (!benefit) return ''
  const before = benefit.before || {}
  const after = benefit.after || {}
  const metrics = [
    ['occupiedDeviceCount', '占用设备', '台'],
    ['internalGapCount', '内部空档', '段'],
    ['shipmentCount', '运输次数', '次']
  ].filter(([key]) => before[key] != null && after[key] != null)
    .map(([key, label, unit]) => `${label} ${before[key]} → ${after[key]}${unit}`)
  if (before.idleLengthSquared != null && after.idleLengthSquared != null) {
    metrics.push(`连续空闲指标 ${before.idleLengthSquared} → ${after.idleLengthSquared}（越大越集中）`)
  }
  return `${benefit.strictImprovement ? '合并收益' : '排期对比'}：${metrics.join(' · ') || '按当前排期测算'}`
}
const neighborDate = (neighbor, field) => neighbor?.[field] || '暂无'
const recommendationTimeline = candidate => {
  const before = candidate.previous || candidate.previousTemporary
    ? `${neighborDate(candidate.previous, 'endDate') !== '暂无' ? neighborDate(candidate.previous, 'endDate') : (candidate.previousTemporaryEndDate || '批次相邻订单')} → ${candidate.previousTransportDays || 0}天运输`
    : '此前无订单'
  const after = candidate.next || candidate.nextTemporary
    ? `${candidate.nextTransportDays || 0}天运输 → ${neighborDate(candidate.next, 'startDate') !== '暂无' ? neighborDate(candidate.next, 'startDate') : (candidate.nextTemporaryStartDate || '批次相邻订单')}`
    : '后续暂无订单'
  return `${before} → ${props.startDate || '本单开始'}～${props.endDate || '本单结束'} → ${after}`
}
const adoptRecommendation = candidate => {
  emit('adopt-recommendation', candidate)
  // The header button is not an el-option: selection alone does not dismiss the menu.
  equipmentSelect.value?.blur()
}
</script>

<style scoped>
.equipment-category-picker { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; width: 100%; min-width: 0; }
.equipment-category-picker > * { min-width: 0; width: 100%; }
.equipment-category-picker__option { display: flex; min-width: 0; align-items: center; gap: 6px; }
.equipment-category-picker__option-copy { display:grid; min-width:0; line-height:1.25; }
.equipment-category-picker__option-copy small { color:var(--el-color-danger); font-size:11px; }
.equipment-recommendation-blocked-reason { overflow:visible; text-overflow:clip; white-space:normal; overflow-wrap:anywhere; word-break:break-word; }
.equipment-category-picker__availability { flex: 0 0 auto; line-height: 1; font-size: 13px; }
.equipment-category-picker__availability.maintenance { color: var(--el-text-color-placeholder); }
.equipment-category-picker__option-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.equipment-recommendation-card { display:grid; gap:6px; padding:10px; border:1px solid var(--el-border-color); border-radius:10px; }
.equipment-recommendation-card--best { background:#eef6ff; border-color:#9bc8ff; }
.equipment-recommendation-card__head,.equipment-recommendation-option__head,.equipment-recommendation-card__footer { display:flex; gap:8px; align-items:center; min-width:0; }
.equipment-recommendation-card__head strong,.equipment-recommendation-option__head strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.equipment-recommendation-card__head > span:last-child,.equipment-recommendation-option__head > span:last-child { color:var(--el-text-color-secondary); font-size:12px; }
.equipment-recommendation-card__badge,.equipment-recommendation-option__badge { flex:0 0 auto; color:#1769c2; background:#dcecff; border-radius:999px; padding:2px 7px; font-size:12px; }
.equipment-recommendation-card__status { margin-left:auto; flex:0 0 auto; color:#16825d!important; background:#e7f7ef; border-radius:999px; padding:2px 7px; font-size:12px!important; }
.equipment-recommendation-card__reason,.equipment-recommendation-option__meta,.equipment-recommendation-timeline { color:var(--el-text-color-regular); font-size:12px; line-height:1.4; }
.equipment-recommendation-benefit { color:var(--el-color-success-dark-2); font-size:12px; line-height:1.5; white-space:normal; }
.equipment-recommendation-state { padding:10px; color:var(--el-text-color-secondary); font-size:13px; }
.equipment-recommendation-card__footer { justify-content:space-between; }
.equipment-recommendation-option { display:grid; gap:3px; width:100%; padding:5px 2px; }
.equipment-recommendation-option.is-best { color:#155da8; }
</style>

<style>
.equipment-smart-picker-popper { min-width:min(620px, calc(100vw - 24px))!important; max-width:calc(100vw - 24px); }
.equipment-smart-picker-popper .el-select-dropdown__header { padding:8px; }
.equipment-smart-picker-popper .el-select-dropdown__item.equipment-recommendation-best-option--hidden { display:none; }
.equipment-smart-picker-popper .el-select-dropdown__item.equipment-recommendation-blocked-option { height:auto; min-height:52px; padding:7px 12px; line-height:1.35; white-space:normal; }
.equipment-smart-picker-popper .equipment-recommendation-blocked-option .equipment-category-picker__option { align-items:flex-start; width:100%; }
.equipment-smart-picker-popper .el-select-dropdown__item:has(.equipment-recommendation-option) { height:auto; min-height:72px; padding:7px 12px; line-height:1.35; white-space:normal; }
.equipment-smart-picker-popper .equipment-recommendation-timeline,.equipment-smart-picker-popper .equipment-recommendation-option__meta { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
@media (max-width:640px) {
  .equipment-smart-picker-popper { min-width:calc(100vw - 24px)!important; }
  .equipment-smart-picker-popper .equipment-recommendation-timeline { white-space:normal; }
}
</style>
