<template>
  <p v-if="preview?.enabled === true && preview.searchStatus === 'LIMIT_REACHED' && !preview.plan" class="joint-placement__hint" role="status" data-placement-limited>搜索达到计算上限，尚未完成全部组合评估。可继续手动选机。</p>
  <section v-if="preview?.enabled === true && preview?.plan" class="joint-placement" aria-label="联合排机方案" data-joint-placement>
    <div class="joint-placement__heading"><strong>联合排机方案</strong><el-tag size="small" :type="staged ? 'success' : 'info'">{{ staged ? '已暂存，待保存' : '仅建议' }}</el-tag></div>
    <p>本单安排至 <strong>{{ plan.equipmentName || `设备 #${plan.equipmentId}` }}</strong> <small>{{ plan.equipmentSn }}</small>；同时调整 {{ plan.moves.length }} 个未发货订单。</p>
    <p v-if="preview.searchStatus === 'LIMIT_REACHED'" class="joint-placement__hint" role="status" data-placement-limited>搜索达到计算上限；此方案来自已评估组合，不代表已穷尽全部更优方案。</p>
    <p data-placement-benefit v-if="plan.before">含本单占用设备 {{ plan.before.occupiedDeviceCount }} → {{ plan.after?.occupiedDeviceCount }} 台</p>
    <p v-else data-placement-benefit>原排期无可直接安排设备；联合调整后可安排本单。</p>
    <p v-if="plan.freedEquipmentIds?.length">释放设备：{{ plan.freedEquipmentIds.map(equipmentLabel).join('、') }}</p>
    <ul><li v-for="move in plan.moves" :key="move.orderId">{{ move.orderNo || `订单 #${move.orderId}` }}：{{ move.fromEquipmentName || `#${move.fromEquipmentId}` }} → {{ move.toEquipmentName || `#${move.toEquipmentId}` }}</li></ul>
    <p class="joint-placement__hint">采用仅暂存在本表单；确认保存时，本单与已有订单调整一起提交。关闭表单不会调整已有订单。</p>
    <div class="joint-placement__actions"><el-button :disabled="disabled" @click="showPreview = true">预览联合排期</el-button><el-button v-if="staged" :disabled="disabled" @click="$emit('discard')">取消暂存</el-button></div>
    <el-dialog v-model="showPreview" title="联合排期预览" width="min(680px, calc(100vw - 24px))" class="workbench-sheet workbench-sheet--standard joint-placement-dialog" append-to-body>
      <div class="joint-placement__schedule" data-placement-schedules>
        <p>本次调整对比 · 受影响订单（{{ plan.evaluationStart }} ～ {{ plan.evaluationEnd }}）</p>
        <article><strong>本单 · {{ draft.startDate }} ～ {{ draft.endDate }}</strong><p>未安排 → {{ plan.equipmentName || `设备 #${plan.equipmentId}` }}</p><p>履约 {{ draft.pickupMethod === 'SELF' ? '自提' : '快递' }} · 发出 {{ draft.sendEstimateDays }} 天 / 归还 {{ draft.returnEstimateDays }} 天</p></article>
        <article v-for="move in plan.moves" :key="move.orderId"><strong>{{ move.orderNo || `订单 #${move.orderId}` }} · {{ move.startDate }} ～ {{ move.endDate }}</strong><p>{{ move.fromEquipmentName || `设备 #${move.fromEquipmentId}` }} → {{ move.toEquipmentName || `设备 #${move.toEquipmentId}` }}</p><p v-if="move.selection?.previousTransportDays != null || move.selection?.nextTransportDays != null">调整后交接运输：前序 {{ move.selection?.previousTransportDays ?? '—' }} 天 / 后序 {{ move.selection?.nextTransportDays ?? '—' }} 天</p><p v-if="move.selection?.previousDirectShip || move.selection?.nextDirectShip" class="joint-placement__hint">含租客直发交接，保存时需一并确认。</p></article>
      </div>
      <p v-if="plan.directShipmentRequired" class="joint-placement__hint">含租客直发交接计划，请核对各订单安排后确认。</p>
      <p v-if="preview.applyEnabled !== true">当前仅开放预览，暂存采用入口未启用。</p>
      <p class="joint-placement__hint">此处采用不提交任何订单；全部调整将在新订单保存确认后一起生效。</p>
      <template #footer><el-button @click="showPreview = false">关闭预览</el-button><el-button type="primary" :disabled="disabled || preview.applyEnabled !== true" @click="adopt">采用方案（暂存）</el-button></template>
    </el-dialog>
  </section>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
const props = defineProps({ preview: Object, draft: { type: Object, required: true }, staged: Boolean, disabled: Boolean, equipment: { type: Array, default: () => [] } })
const emit = defineEmits(['adopt', 'discard'])
const plan = computed(() => props.preview?.plan)
const equipmentLabel = id => {
  const device = props.equipment.find(item => String(item.id) === String(id))
  if (device?.name) return device.sn ? `${device.name}（${device.sn}）` : device.name
  const move = plan.value?.moves?.find(item => String(item.fromEquipmentId) === String(id))
  return move?.fromEquipmentName || device?.sn || '设备（名称待刷新）'
}
const showPreview = ref(false)
watch(() => props.preview, () => { showPreview.value = false })
const adopt = () => { if (props.preview?.applyEnabled !== true || props.disabled) return; emit('adopt'); showPreview.value = false }
</script>
<style scoped>
.joint-placement { margin:0 0 20px;padding:14px;border:1px solid var(--el-border-color);border-radius:10px;background:var(--el-fill-color-light);font-size:13px;line-height:1.6;overflow-wrap:anywhere; }
.joint-placement__heading,.joint-placement__actions { display:flex;gap:10px;align-items:center;flex-wrap:wrap; }
.joint-placement p { margin:8px 0; }
.joint-placement ul { padding-left:20px; }
.joint-placement__hint,.joint-placement small { color:var(--el-text-color-secondary);font-size:12px; }
.joint-placement__schedule article { border-top:1px solid var(--el-border-color-lighter);padding:12px 0;line-height:1.7;overflow-wrap:anywhere; }
@media(max-width:640px) { .joint-placement__actions > * { margin-left:0; } }
</style>
