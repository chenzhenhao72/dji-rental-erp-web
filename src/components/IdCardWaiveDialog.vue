<template>
  <el-dialog v-model="visible" title="身份证核验免押" width="92%" class="workbench-sheet workbench-sheet--compact" style="max-width: 420px" destroy-on-close append-to-body :close-on-click-modal="false">
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      class="idc-tip"
      title="请当面核对客户身份证原件后再录入。提交后这单的免押方式会从牛牛改成身份证，直接标记为已免押，不可撤销"
    />
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px" @submit.prevent>
      <el-form-item label="客户姓名">
        <el-input :model-value="targetRow?.customerName" disabled />
      </el-form-item>
      <el-form-item label="身份证号" prop="idCardNo">
        <el-input v-model="form.idCardNo" maxlength="18" clearable placeholder="18位身份证号，末位可以是X" @input="onInput" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" v-permission="'rental-order:update'" @click="submit">确认免押</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { waiveDepositByIdCard } from '@/api/order'
import { normalizeIdCard, isValidIdCard } from '@/utils/idCard'

const emit = defineEmits(['waived'])

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const targetRow = ref(null)

const form = reactive({ idCardNo: '' })

const rules = {
  idCardNo: [
    { required: true, message: '请填写身份证号', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value && !isValidIdCard(normalizeIdCard(value))) {
          callback(new Error('身份证号格式不对，请核对后重新输入'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

// 手机号盘输入法很多没有 X，输入过程中先原样存，失焦/提交前再统一转大写
const onInput = (value) => {
  form.idCardNo = value.replace(/[^0-9Xx]/g, '')
}

const open = (row) => {
  targetRow.value = row
  form.idCardNo = row?.customerIdCard || ''
  visible.value = true
}

defineExpose({ open })

const submit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid || !targetRow.value) return
  const idCardNo = normalizeIdCard(form.idCardNo)
  submitting.value = true
  try {
    await waiveDepositByIdCard(targetRow.value.id, idCardNo)
    ElMessage.success('已切换为身份证免押')
    visible.value = false
    emit('waived', targetRow.value)
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '操作失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.idc-tip { margin-bottom: 14px; }
</style>
