<template>
  <el-drawer v-model="visible" title="排机优化" class="optimization-drawer workbench-theme" size="min(760px, 96vw)" append-to-body destroy-on-close>
    <div class="optimization-toolbar">
      <div>
        <strong>待处理 {{ items.length }} 条</strong>
        <span>冲突优先 · 集中排机 · 直发机会；单笔或双单整组均须人工预览确认</span>
      </div>
      <el-button :loading="rescanning" @click="rescan">重新检测</el-button>
    </div>
    <el-alert v-if="!applyEnabled" title="当前为建议核对阶段：可预览方案，一键调整入口暂未启用。" type="info" :closable="false" show-icon class="optimization-stage-alert" />
    <el-alert v-if="detectionStale" title="最近一次检测失败，下面保留的是上次成功结果。" type="warning" :closable="false" show-icon class="optimization-stage-alert" />

    <el-empty v-if="!visibleGroups.length" data-optimization-empty description="暂无待处理建议" :image-size="64" />
    <section v-for="group in visibleGroups" :key="group.type" class="optimization-group" :data-optimization-group="group.type">
      <button
        type="button"
        class="optimization-group__toggle"
        data-optimization-group-toggle
        :aria-expanded="!isGroupCollapsed(group.type)"
        :aria-controls="`optimization-group-${group.type}`"
        @click="toggleGroup(group.type)"
      >
        <span class="group-dot" :class="group.tone" />
        <span>{{ group.title }}</span>
        <em>{{ group.items.length }}</em>
        <span class="optimization-group__chevron" :class="{ collapsed: isGroupCollapsed(group.type) }" aria-hidden="true">⌄</span>
      </button>
      <div
        v-if="!isGroupCollapsed(group.type)"
        :id="`optimization-group-${group.type}`"
        data-optimization-group-items
      >
      <article v-for="item in group.items" :key="item.id" class="optimization-card" :class="group.tone">
        <div class="optimization-card__head">
          <div><b>{{ isSwap(item) ? '双单互换' : (item.orderNo || `订单 #${item.orderId}`) }}</b><span>{{ formatTime(item.detectedAt) }}</span></div>
          <el-tag :type="group.tagType" effect="plain">{{ isSwap(item) ? '双单互换' : group.title }}</el-tag>
        </div>
        <p class="optimization-reason">{{ item.reason }}</p>
        <div v-if="selectedPlan(item)?.consolidationBenefit" class="optimization-benefit" data-consolidation-benefit>
          <strong>单独调整收益</strong>
          <div v-for="metric in benefitMetrics" :key="metric.key">
            <template v-if="selectedPlan(item).consolidationBenefit.before?.[metric.key] != null && selectedPlan(item).consolidationBenefit.after?.[metric.key] != null">
              <span>{{ metric.label }}</span>
              <b>{{ selectedPlan(item).consolidationBenefit.before[metric.key] }} → {{ selectedPlan(item).consolidationBenefit.after[metric.key] }}</b>
            </template>
          </div>
          <small>各条收益不可直接相加，以实时预览复核为准；不自动改设备、不自动发货。</small>
        </div>
        <div v-if="isSwap(item)" class="swap-moves" data-two-order-swap>
          <div v-for="move in item.bestPlan.moves" :key="move.orderId">
            <b>{{ move.orderNo || `订单 #${move.orderId}` }}</b>
            <span>{{ move.startDate }} → {{ move.endDate }}</span>
            <strong>{{ move.fromEquipmentName || move.fromEquipmentId }} → {{ move.toEquipmentName || move.toEquipmentId }}</strong>
          </div>
        </div>
        <div v-if="isSwap(item)" class="optimization-benefit" data-consolidation-benefit>
          <strong>整组互换收益</strong>
          <div v-for="metric in benefitMetrics" :key="metric.key">
            <template v-if="item.bestPlan.before?.[metric.key] != null && item.bestPlan.after?.[metric.key] != null">
              <span>{{ metric.label }}</span><b>{{ item.bestPlan.before[metric.key] }} → {{ item.bestPlan.after[metric.key] }}</b>
            </template>
          </div>
          <small>只比较碎片空档、连续空闲和实际寄递次数；不宣称增加租金或出租天数。</small>
        </div>
        <div v-if="!isSwap(item)" class="optimization-route">
          <span><small>现用设备</small>{{ item.currentEquipmentName || item.currentEquipmentId }}</span>
          <i>→</i>
          <span><small>建议设备</small>{{ bestName(item) }}</span>
        </div>
        <div v-if="options(item).length" class="optimization-options">
          <span>推荐方案 + 备选方案（最多三个）</span>
          <el-radio-group v-model="selection[item.id]">
            <el-radio-button v-for="option in options(item)" :key="option.equipmentId" :value="option.equipmentId">
              {{ String(option.equipmentId) === String(item.bestPlan?.equipmentId) ? '推荐 · ' : '' }}{{ option.equipmentName || option.equipmentSn || option.equipmentId }}
            </el-radio-button>
          </el-radio-group>
        </div>
        <div class="optimization-context" v-if="selectedPlan(item)">
          <span v-if="selectedPlan(item).previous">前单至 {{ selectedPlan(item).previous.endDate }}</span>
          <span v-if="selectedPlan(item).previousDirectShipRequired">前段直发 · {{ selectedPlan(item).previousTransportDays }} 整天</span>
          <span v-if="selectedPlan(item).next">后单自 {{ selectedPlan(item).next.startDate }}</span>
          <span v-if="selectedPlan(item).nextDirectShipRequired">后段直发 · {{ selectedPlan(item).nextTransportDays }} 整天</span>
        </div>
        <div class="optimization-actions">
          <el-button text @click="ignore(item)">忽略本版本</el-button>
          <el-button v-if="isSwap(item) || options(item).length" type="primary" plain :loading="previewing === item.id" @click="preview(item)">
            预览调整
          </el-button>
          <el-button v-else @click="openOrder(item)">人工查看</el-button>
        </div>
      </article>
      </div>
    </section>

    <el-dialog v-model="previewVisible" title="确认调整" width="min(620px, 94vw)" class="workbench-sheet workbench-sheet--standard workbench-theme" append-to-body>
      <div v-if="previewData" class="optimization-preview">
        <div v-if="!isSwap(activeItem)"><small>订单</small><b>{{ previewData.orderNo }}</b></div>
        <div v-if="isSwap(activeItem)" class="swap-preview" data-swap-preview>
          <strong>两张订单将同时互换设备</strong>
          <div v-for="(move, index) in previewData.beforeMoves || []" :key="move.orderId">
            <b>{{ move.orderNo || `订单 #${move.orderId}` }}</b>
            <span>{{ move.startDate }} → {{ move.endDate }}</span>
            <span>{{ move.equipmentName || move.equipmentId }} → {{ previewData.afterMoves?.[index]?.equipmentName || previewData.afterMoves?.[index]?.equipmentId }}</span>
          </div>
        </div>
        <div v-if="!isSwap(activeItem)" class="preview-diff">
          <span><small>调整前</small>{{ previewData.before?.equipmentName || previewData.before?.equipmentId }}</span>
          <i>→</i>
          <span><small>调整后</small>{{ previewData.after?.equipmentName || previewData.after?.equipmentId }}</span>
        </div>
        <div v-if="scheduleComparisons.length" class="schedule-comparison" data-schedule-comparison>
          <h4>源设备 / 目标设备档期对比</h4>
          <section v-for="comparison in scheduleComparisons" :key="comparison.key">
            <strong>{{ comparison.label }}</strong>
            <div class="schedule-comparison__columns">
              <div v-for="side in ['before', 'after']" :key="side">
                <small>{{ side === 'before' ? '调整前' : '调整后' }}</small>
                <ul v-if="comparison[side].length">
                  <li v-for="entry in comparison[side]" :key="`${entry.orderId}-${entry.startDate}`" :class="{ 'is-moving-order': movingOrderIds.includes(String(entry.orderId)) }">
                    <span>订单 #{{ entry.orderId }}</span>
                    <b>{{ entry.startDate }} → {{ entry.endDate }}</b>
                    <small>发货准备 {{ entry.sendEstimateDays ?? 0 }} 天 · 退货 {{ entry.returnEstimateDays ?? 0 }} 天</small>
                  </li>
                </ul>
                <p v-else>该设备无其他未来订单</p>
              </div>
            </div>
          </section>
        </div>
        <el-alert v-if="previewData.warning" :title="previewData.warning" type="warning" :closable="false" show-icon />
        <el-checkbox v-if="previewData.directShipRequired" v-model="directShipConfirmed" data-direct-ship-confirmation>
          我已核对前后租客、交接订单和至少两整天运输时效，并确认保存直发计划
        </el-checkbox>
        <p>本操作只保存设备调整和直发计划，不会触发实际发货、顺丰叫件、牛牛、资金流水或设备交接。</p>
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">取消</el-button>
        <el-button type="primary" :loading="applying" :disabled="!allowApply" @click="apply">
          {{ applyButtonText }}
        </el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { optimizationOptions } from '@/utils/scheduleBoardOrdering'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  applyScheduleOptimization,
  getScheduleOptimizationSummary,
  getScheduleOptimizations,
  ignoreScheduleOptimization,
  previewScheduleOptimization,
  rescanScheduleOptimizations
} from '@/api/scheduleOptimization'

const props = defineProps({ modelValue: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue', 'changed'])
const router = useRouter()
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })
const items = ref([])
const selection = reactive({})
const rescanning = ref(false)
const previewing = ref(null)
const previewVisible = ref(false)
const previewData = ref(null)
const applying = ref(false)
const activeItem = ref(null)
const applyEnabled = ref(false)
const directShipConfirmed = ref(false)
const isSwap = item => item?.planKind === 'TWO_ORDER_SWAP' || item?.bestPlan?.planKind === 'TWO_ORDER_SWAP'
const allowApply = computed(() => applyEnabled.value && previewData.value?.applyEnabled !== false
  && (!previewData.value?.directShipRequired || directShipConfirmed.value))
const applyButtonText = computed(() => {
  if (!applyEnabled.value || previewData.value?.applyEnabled === false) return '调整入口暂未启用'
  if (previewData.value?.directShipRequired && !directShipConfirmed.value) return '请先确认直发安排'
  return isSwap(activeItem.value) && previewData.value?.directShipRequired ? '确认互换并保存直发计划'
    : isSwap(activeItem.value) ? '确认双单互换' : '确认调整'
})
const detectionStale = ref(false)
const collapsedGroups = ref([])

const groups = computed(() => [
  { type: 'CONFLICT_RESOLUTION', title: '冲突处理', tone: 'danger', tagType: 'danger', items: items.value.filter(i => i.type === 'CONFLICT_RESOLUTION') },
  { type: 'CONSOLIDATION', title: '集中排机', tone: 'consolidation', tagType: 'info', items: items.value.filter(i => i.type === 'CONSOLIDATION') },
  { type: 'DIRECT_SHIP', title: '直发机会', tone: 'warning', tagType: 'warning', items: items.value.filter(i => i.type === 'DIRECT_SHIP') }
])
const visibleGroups = computed(() => groups.value.filter(group => group.items.length > 0))
const isGroupCollapsed = type => collapsedGroups.value.includes(type)
const toggleGroup = type => {
  collapsedGroups.value = isGroupCollapsed(type)
    ? collapsedGroups.value.filter(groupType => groupType !== type)
    : [...collapsedGroups.value, type]
}
const resetCollapsedGroups = () => { collapsedGroups.value = [] }
const options = optimizationOptions
const benefitMetrics = [
  { key: 'occupiedDeviceCount', label: '占用设备数' },
  { key: 'internalGapCount', label: '内部空档数' },
  { key: 'idleLengthSquared', label: '连续空闲评分' },
  { key: 'shipmentCount', label: '发货次数' }
]
const scheduleComparisons = computed(() => Array.isArray(previewData.value?.deviceTimelines)
  ? previewData.value.deviceTimelines.map((timeline, index) => ({ key: timeline.equipmentId, label: `设备 ${timeline.equipmentId}`, before: timeline.before, after: timeline.after }))
  : [
      { key: 'source', label: '源设备', before: previewData.value?.sourceScheduleBefore, after: previewData.value?.sourceScheduleAfter },
      { key: 'target', label: '目标设备', before: previewData.value?.targetScheduleBefore, after: previewData.value?.targetScheduleAfter }
    ].filter(comparison => Array.isArray(comparison.before) && Array.isArray(comparison.after)))
const movingOrderIds = computed(() => (previewData.value?.beforeMoves || [{ orderId: previewData.value?.orderId || activeItem.value?.orderId }])
  .map(move => String(move.orderId)))
const selectedPlan = item => options(item).find(o => String(o.equipmentId) === String(selection[item.id])) || item.bestPlan
const bestName = item => selectedPlan(item)?.equipmentName || selectedPlan(item)?.equipmentSn || '暂无自动方案'
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'

const load = async () => {
  const [res, summary] = await Promise.all([
    getScheduleOptimizations({ status: 'PENDING' }),
    getScheduleOptimizationSummary()
  ])
  items.value = Array.isArray(res.data) ? res.data : []
  applyEnabled.value = summary.data?.applyEnabled === true
  detectionStale.value = summary.data?.detectionStale === true
  for (const item of items.value) {
    if (!options(item).some(option => String(option.equipmentId) === String(selection[item.id]))) {
      selection[item.id] = item.bestPlan?.equipmentId ?? item.recommendedEquipmentId ?? options(item)[0]?.equipmentId
    }
  }
}
const rescan = async () => {
  rescanning.value = true
  try {
    const res = await rescanScheduleOptimizations()
    if (res.data?.status !== 'SUCCESS') throw new Error(res.data?.error || '检测失败')
    await load(); emit('changed'); ElMessage.success(`检测完成，发现 ${res.data.suggestions || 0} 条建议`)
  } catch (error) { ElMessage.error(error?.message || '重新检测失败') }
  finally { rescanning.value = false }
}
const preview = async item => {
  previewing.value = item.id
  try {
    const res = await previewScheduleOptimization(item.id, isSwap(item) ? undefined : selection[item.id])
    previewData.value = res.data
    activeItem.value = item
    directShipConfirmed.value = false
    previewVisible.value = true
  } catch (error) { ElMessage.error(error?.message || '预览失败') }
  finally { previewing.value = null }
}
const apply = async () => {
  if (!allowApply.value || !activeItem.value || !previewData.value || applying.value) return
  applying.value = true
  try {
    const idempotencyKey = globalThis.crypto?.randomUUID?.() || `schedule-${Date.now()}-${activeItem.value.id}`
    await applyScheduleOptimization(activeItem.value.id, {
      equipmentId: isSwap(activeItem.value) ? undefined : (previewData.value.after?.equipmentId ?? selection[activeItem.value.id]),
      basisHash: activeItem.value.basisHash,
      idempotencyKey,
      directShipConfirmed: directShipConfirmed.value
    })
    previewVisible.value = false
    await load(); emit('changed'); ElMessage.success('排机调整与直发计划已保存')
  } catch (error) { ElMessage.error(error?.message || '调整失败') }
  finally { applying.value = false }
}
const ignore = async item => {
  try {
    await ElMessageBox.confirm('忽略后，相同依据不会再次提醒；关键条件变化后会生成新版本。', '忽略本版本', { type: 'warning' })
    await ignoreScheduleOptimization(item.id)
    await load(); emit('changed')
  } catch (_) { /* cancelled */ }
}
const openOrder = item => { visible.value = false; router.push({ path: '/order/list', query: { keyword: item.orderNo } }) }

watch(() => props.modelValue, value => {
  if (value) load().catch(error => ElMessage.error(error?.message || '加载建议失败'))
  else resetCollapsedGroups()
})
</script>

<style scoped>
.workbench-theme { color: var(--workbench-text, #172033); background: var(--workbench-surface, #fff); }
.group-dot.consolidation { background: #8b5cf6; }
.optimization-card.consolidation { border-left-color: #8b5cf6; }
.optimization-benefit { display: grid; gap: 6px; padding: 12px; border-radius: 10px; background: var(--workbench-canvas, #f5f7fa); }
.optimization-benefit > div { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; }
.optimization-benefit small { color: var(--workbench-text-muted, #667085); font-size: 11px; }
.swap-moves, .swap-preview { display: grid; gap: 8px; margin: 12px 0; }
.swap-moves > div, .swap-preview > div { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1.3fr); gap: 10px; align-items: center; padding: 10px; border: 1px solid var(--workbench-divider, #dde3ea); border-radius: 10px; }
.swap-moves span, .swap-preview span { color: var(--workbench-text-muted, #667085); font-size: 11px; }
.schedule-comparison { display: grid; gap: 12px; }
.schedule-comparison h4 { margin: 0; }
.schedule-comparison__columns { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
.schedule-comparison ul { display: grid; gap: 6px; margin: 6px 0 0; padding: 0; list-style: none; }
.schedule-comparison li { display: grid; gap: 3px; padding: 8px; border: 1px solid var(--workbench-divider, #dde3ea); border-radius: 8px; font-size: 11px; }
.schedule-comparison .is-moving-order { border-color: var(--workbench-primary, #2f6bff); background: var(--workbench-primary-soft, #edf3ff); }
.optimization-options :deep(.el-radio-group) { display: flex; flex-wrap: wrap; gap: 6px; }
.optimization-options :deep(.el-radio-button__inner) { border: 1px solid var(--workbench-divider, #dde3ea); border-radius: 8px; box-shadow: none; white-space: normal; }

.optimization-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 14px; border: 1px solid var(--workbench-divider, #dde3ea); border-radius: 14px; background: var(--workbench-surface-raised, #fff); }
.optimization-stage-alert { margin-top: 10px; }
.optimization-toolbar > div { display: grid; gap: 3px; } .optimization-toolbar span { color: var(--workbench-text-muted, #667085); font-size: 12px; }
.optimization-group { margin-top: 20px; }
.optimization-group__toggle { display: flex; width: 100%; align-items: center; gap: 8px; margin: 0 0 10px; padding: 4px 0; border: 0; background: transparent; color: inherit; font: inherit; font-weight: 750; text-align: left; cursor: pointer; }
.optimization-group__toggle:focus-visible { border-radius: 6px; outline: 2px solid var(--workbench-primary, #2f6bff); outline-offset: 3px; }
.optimization-group__toggle em { min-width: 20px; padding: 2px 6px; border-radius: 999px; background: var(--workbench-canvas, #f5f7fa); color: var(--workbench-text-muted, #667085); font-style: normal; font-size: 11px; text-align: center; }
.optimization-group__chevron { margin-left: auto; color: var(--workbench-text-muted, #667085); font-size: 18px; line-height: 1; transition: transform .18s ease; }
.optimization-group__chevron.collapsed { transform: rotate(-90deg); }
.group-dot { width: 8px; height: 8px; border-radius: 50%; } .group-dot.danger { background: var(--workbench-danger, #d94a52); } .group-dot.warning { background: var(--workbench-warning, #c17b20); }
.optimization-card { margin-top: 10px; padding: 15px; border: 1px solid var(--workbench-divider, #dde3ea); border-left-width: 4px; border-radius: 14px; background: var(--workbench-surface, #fff); }
.optimization-card.danger { border-left-color: var(--workbench-danger, #d94a52); } .optimization-card.warning { border-left-color: var(--workbench-warning, #c17b20); }
.optimization-card__head, .optimization-card__head > div, .optimization-actions { display: flex; align-items: center; gap: 10px; }
.optimization-card__head { justify-content: space-between; } .optimization-card__head span, .optimization-card p { color: var(--workbench-text-muted, #667085); font-size: 12px; }
.optimization-route, .preview-diff { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items: center; gap: 12px; margin: 12px 0; }
.optimization-route span, .preview-diff span { display: grid; gap: 3px; padding: 10px; border-radius: 10px; background: var(--workbench-canvas, #f5f7fa); font-weight: 700; }
.optimization-route small, .preview-diff small, .optimization-preview small { color: var(--workbench-text-muted, #667085); font-weight: 500; }
.optimization-options { display: grid; gap: 8px; } .optimization-options > span { color: var(--workbench-text-muted, #667085); font-size: 11px; }
.optimization-context { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; } .optimization-context span { padding: 4px 7px; border-radius: 999px; background: var(--workbench-primary-soft, #edf3ff); color: var(--workbench-primary, #2f6bff); font-size: 11px; }
.optimization-actions { justify-content: flex-end; margin-top: 14px; } .optimization-preview { display: grid; gap: 14px; }
@media (max-width: 600px) { .optimization-toolbar { align-items: flex-start; } .optimization-route, .preview-diff, .swap-moves > div, .swap-preview > div { grid-template-columns: 1fr; } .optimization-route i, .preview-diff i { transform: rotate(90deg); text-align: center; } .optimization-actions { flex-wrap: wrap; } }
</style>
