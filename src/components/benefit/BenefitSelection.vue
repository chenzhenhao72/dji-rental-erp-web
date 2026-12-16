<template>
  <section class="benefit-selection" data-benefit-selection aria-label="随心换权益">
    <el-checkbox :model-value="checked" @change="toggle">购买随心换权益</el-checkbox>
    <template v-if="checked">
      <p v-if="current?.benefitOrderNo && !selected" class="benefit-selection__saved">现有关联：{{ current.benefitOrderNo }} · {{ current.benefitReviewStatus === 'PENDING' ? '待核验' : '已关联' }}</p>
      <el-select v-model="selected" filterable remote :remote-method="search" :loading="loading" placeholder="选择权益单，或输入完整订单号查找" :teleported="true" @change="touched = true" @visible-change="openOptions">
        <el-option v-for="o in options" :key="o.sourceSnapshotId" :value="String(o.sourceSnapshotId)" :label="`${o.orderNo} · ${o.buyerNick || '未返回昵称'}`">
          <div class="benefit-option"><strong>{{ o.orderNo }} · ¥{{ Number(o.amount).toFixed(2) }}</strong><span>{{ o.buyerNick || '未返回昵称' }} · {{ o.shopName || '未命名店铺' }} · {{ o.matchReason }}</span><small>{{ o.title }} · 付款 {{ o.paidAt || '待核对' }}</small></div>
        </el-option>
      </el-select>
      <p v-if="!writeEnabled" class="benefit-selection__hint" role="status">当前仅开放只读候选预览，暂未开启关联保存。</p>
      <p class="benefit-selection__hint">同买家优先展示，不会自动绑定。支持单件实付权益订单（如 ¥20、¥30 等）；保存本单时才提交关联，权益只扣来源店铺平台费。</p>
      <p v-if="error" role="alert" class="benefit-selection__error">{{ error }}</p>
      <p v-else-if="loaded && !options.length" class="benefit-selection__hint">没有可关联权益单，请先配置权益商品并同步；退款、已占用和未付款记录不进入候选。</p>
    </template>
  </section>
</template>
<script setup>
import { ref, shallowRef, watch, onBeforeUnmount } from 'vue'
import { ElMessageBox } from 'element-plus'
import { benefitOptions } from '@/api/benefit'
const props = defineProps({ current: Object, rentalOrderId: [String, Number], mainOrderNo: String, buyerNick: String })
const checked = ref(false), selected = ref(''), touched = ref(false), loading = ref(false), loaded = ref(false), error = ref('')
const writeEnabled = ref(true)
const options = shallowRef([])
let sequence = 0, timer
watch(() => props.current, current => { ++sequence; clearTimeout(timer); checked.value = !!current?.benefitRecordId; selected.value = ''; touched.value = false; options.value = []; loaded.value = false; loading.value = false; error.value = '' }, { immediate: true })
const load = async (keyword = '') => {
  const version = ++sequence
  loading.value = true; error.value = ''
  try {
    const res = await benefitOptions({ rentalOrderId: props.rentalOrderId || undefined, mainOrderNo: props.mainOrderNo, buyerNick: props.buyerNick, keyword: keyword.trim() || undefined })
    if (version !== sequence) return
    options.value = res.data?.items || []; writeEnabled.value = res.data?.writeEnabled !== false; loaded.value = true
  } catch (e) { if (version === sequence) { options.value = []; error.value = e?.message || '权益候选加载失败，请重新展开选择器' } }
  finally { if (version === sequence) loading.value = false }
}
const toggle = value => { checked.value = value; touched.value = true; if (value) load(); else { ++sequence; clearTimeout(timer); loading.value = false } }
const search = keyword => { clearTimeout(timer); ++sequence; timer = setTimeout(() => load(keyword), 250) }
const openOptions = visible => { if (visible && !loaded.value && !loading.value) load() }
watch(() => [props.mainOrderNo, props.buyerNick], () => { if (checked.value) load() })
const buildSelection = async () => {
  if (!touched.value || (checked.value && !selected.value && props.current?.benefitRecordId)) return undefined
  if (!checked.value && !props.current?.benefitRecordId) return undefined
  if (!writeEnabled.value) throw new Error('当前仅开放权益只读预览，请先取消勾选；关联保存待管理员启用')
  if (checked.value && !selected.value) throw new Error('请选择随心换权益订单')
  const current = props.current?.benefitRecordId
  if (current) await ElMessageBox.confirm(checked.value ? '确认更换权益关联？仅修改关联，不触发平台退款。' : '确认解除权益关联？保留历史记录，不触发平台退款。', '权益关联变更', { type: 'warning', confirmButtonText: '确认变更', cancelButtonText: '返回编辑' })
  return checked.value ? { enabled: true, sourceSnapshotId: String(selected.value), confirmed: !!current } : { enabled: false, confirmed: !!current }
}
onBeforeUnmount(() => { ++sequence; clearTimeout(timer) })
defineExpose({ buildSelection })
</script>
<style scoped>
.benefit-selection { width:100%; padding:12px 14px; background:var(--workbench-surface-soft, #f5f7fb); border:1px solid var(--workbench-border, #dce3ed); border-radius:12px; }
.benefit-selection :deep(.el-select) { width:100%; }
.benefit-selection :deep(.el-checkbox) { min-height:44px; }
.benefit-selection__hint,.benefit-selection__saved,.benefit-selection__error { margin:6px 0 0; font-size:12px; line-height:1.6; overflow-wrap:anywhere; }
.benefit-selection__hint { color:var(--workbench-text-muted, #64748b); }
.benefit-selection__error { color:var(--el-color-danger); }
.benefit-option { display:grid; gap:2px; font-size:12px; line-height:1.5; padding:7px 0; }
.benefit-option small { color:var(--workbench-text-muted, #64748b); }
</style>
<style>.el-select-dropdown__item:has(.benefit-option) { height:auto; min-height:68px; max-width:min(680px, calc(100vw - 48px)); white-space:normal; overflow-wrap:anywhere; }</style>
