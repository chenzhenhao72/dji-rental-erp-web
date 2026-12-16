<template>
  <el-dialog v-model="visible" title="录入京东物流轨迹" width="700px" class="workbench-sheet jd-import-sheet workbench-sheet--wide" destroy-on-close @closed="handleClose">
    <div style="margin-bottom: 12px;">
      <strong>快递单号：</strong>{{ trackingNo }}
    </div>
    <el-input
      v-model="jsonData"
      type="textarea"
      :rows="12"
      placeholder="请粘贴京东返回的JSON数据（从浏览器Network中复制）"
      style="font-family: monospace; font-size: 12px;"
    />
    <div style="margin-top: 8px; color: #999; font-size: 12px;">
      提示：在京东物流页面按F12，打开Network标签，找到trackNoPin接口，复制Response内容粘贴到这里
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">确认录入</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { importJdTrace } from '@/api/jdImport'

const props = defineProps({
  modelValue: Boolean,
  trackingNo: { type: String, default: '' },
  orderId: { type: [String, Number], default: null }
})
const emit = defineEmits(['update:modelValue', 'imported'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const jsonData = ref('')
const submitting = ref(false)

const handleClose = () => {
  jsonData.value = ''
}

const handleSubmit = async () => {
  if (!jsonData.value.trim()) {
    ElMessage.warning('请粘贴京东JSON数据')
    return
  }
  submitting.value = true
  try {
    const res = await importJdTrace(jsonData.value, props.orderId, props.trackingNo)
    if (res.data > 0) {
      ElMessage.success(`成功录入 ${res.data} 条轨迹`)
      visible.value = false
      emit('imported')
    } else {
      ElMessage.error('录入失败，请检查JSON格式是否正确')
    }
  } catch (e) {
    ElMessage.error(e.message || '录入失败')
  } finally {
    submitting.value = false
  }
}
</script>
