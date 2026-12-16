<template>
  <el-dialog v-model="visible" title="物流跟踪" width="600px" class="workbench-sheet track-sheet workbench-sheet--standard" destroy-on-close @closed="handleClose">
    <div v-if="loading" class="track-state track-state--loading">加载中...</div>
    <div v-else-if="error" class="track-state track-state--error">{{ error }}</div>
    <div v-else>
      <p class="track-number"><strong>运单号：</strong>{{ data.mailNo }}</p>
      <el-timeline v-if="data.routes?.length">
        <el-timeline-item v-for="(route, i) in routesReversed" :key="i" :color="i === 0 ? 'var(--primary)' : ''">
          <div class="track-item">
            <div class="track-remark">{{ route.remark }}</div>
            <div class="track-time">{{ route.acceptTime }}</div>
            <div v-if="route.acceptAddress" class="track-address">{{ route.acceptAddress }}</div>
          </div>
        </el-timeline-item>
      </el-timeline>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { trackLogistics } from '@/api/logistics'

const props = defineProps({
  modelValue: Boolean
})
const emit = defineEmits(['update:modelValue'])
const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const loading = ref(false)
const error = ref('')
const data = ref({})

const routesReversed = computed(() => [...(data.value.routes ?? [])].reverse())

const handleClose = () => {
  data.value = {}
  error.value = ''
}

const load = async (trackingNo, phoneLast4) => {
  loading.value = true
  error.value = ''
  data.value = {}
  try {
    const res = await trackLogistics(trackingNo, phoneLast4, false)
    if (res.data?.success) {
      data.value = res.data
    } else {
      error.value = res.data?.message || '查询失败'
    }
  } catch (e) {
    error.value = e.message || '查询失败'
  } finally {
    loading.value = false
  }
}

defineExpose({ load })
</script>

<style scoped>
.track-state { text-align: center; padding: 40px; }
.track-state--loading { color: var(--text-3); }
.track-state--error { color: var(--danger); }
.track-number { margin-bottom: 12px; color: var(--text-1); }
.track-item { padding: 4px 0; }
.track-remark { font-weight: 600; color: var(--text-1); }
.track-time,
.track-address { color: var(--text-2); font-size: 12px; }
:deep(.el-timeline-item__node) { background: var(--primary) !important; }
</style>
