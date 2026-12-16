<template>
  <el-dialog v-model="visible" title="生成牛牛免押码" width="92%" class="workbench-sheet workbench-sheet--standard" style="max-width: 480px" destroy-on-close append-to-body :close-on-click-modal="false">
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="ng-tip"
      title="客户扫码完成免押授权后，系统最多 5 分钟内自动把免押号和押金状态回填到本订单，无需手动关联"
    />
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
      <el-form-item label="免押码类型" prop="goodsType">
        <el-radio-group v-model="form.goodsType">
          <el-radio :value="2">临时有效</el-radio>
          <el-radio :value="3">一次有效</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="form.goodsType === 2" label="二维码有效时间">
        <el-input-number v-model="form.effectiveMinute" :min="1" :max="1440" controls-position="right" />
        <span class="field-unit">分钟</span>
      </el-form-item>
      <el-form-item label="免押金额（元）" prop="amount">
        <el-input-number v-model="form.amount" :min="1" :max="20000" :precision="0" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item label="实际总租金（元）" prop="totalRentPrice">
        <el-input-number v-model="form.totalRentPrice" :min="20" :precision="0" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item label="实际租赁周期" prop="dateRange">
        <el-date-picker
          v-model="form.dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="免押时间（天）" prop="day">
        <el-input-number v-model="form.day" :min="1" :max="360" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item label="免押物品名称" prop="orderTitle">
        <el-input v-model="form.orderTitle" maxlength="200" clearable placeholder="例如：大疆 Pocket 4 全能套装" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" v-permission="'niuniu:update'" @click="submit">生成二维码</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="resultVisible" width="360px" class="workbench-sheet workbench-sheet--compact" :show-close="false" align-center append-to-body>
    <div class="qr-result">
      <img :src="resultBase64" alt="牛牛免押二维码" />
      <p>请客户使用支付宝扫码完成免押授权</p>
    </div>
    <template #footer>
      <el-button @click="resultVisible = false">关闭</el-button>
      <el-button type="primary" :icon="Download" @click="downloadQrCode">下载二维码</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { createNiuniuQrCode } from '@/api/niuniu'
import { orderRevenue } from '@/utils/orderAmount'

const emit = defineEmits(['generated'])

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const targetRow = ref(null)
const requestKey = ref('')
const resultVisible = ref(false)
const resultBase64 = ref('')

const form = reactive({
  goodsType: 3,
  qrMode: 2,
  effectiveMinute: 5,
  amount: null,
  totalRentPrice: null,
  dateRange: [],
  day: 30,
  orderTitle: ''
})

const rules = {
  goodsType: [{ required: true, message: '请选择免押码类型', trigger: 'change' }],
  amount: [{ required: true, message: '请填写免押金额', trigger: 'change' }],
  totalRentPrice: [{ required: true, message: '请填写实际总租金', trigger: 'change' }],
  dateRange: [{ type: 'array', required: true, len: 2, message: '请选择完整租赁周期', trigger: 'change' }],
  day: [{ required: true, message: '请填写免押时间', trigger: 'change' }],
  orderTitle: [{ required: true, message: '请填写免押物品名称', trigger: 'blur' }]
}

const newRequestKey = () =>
  globalThis.crypto?.randomUUID?.() || `qr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`

/** 免押时间默认给到租期结束后 7 天，给运营留缓冲；不足 1 天兜底成 1 天 */
const resolveNiuniuDay = (row) => {
  const endDateStr = row?.endDate
  if (!endDateStr) return Number(row?.rentalDays || 1)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = new Date(endDateStr)
  end.setHours(0, 0, 0, 0)
  if (Number.isNaN(end.getTime())) return Number(row?.rentalDays || 1)
  end.setDate(end.getDate() + 7)
  const diffDays = Math.round((end.getTime() - today.getTime()) / 86400000)
  return diffDays > 0 ? diffDays : 1
}

/**
 * 打开弹窗，用订单行数据预填表单。
 * @param {object} row 订单行（至少要有 id；depositAmount/totalRentalFee/accessoryFee/startDate/endDate/rentalDays/equipmentName 有就顺手预填，没有就留给操作者手填）
 */
const open = (row) => {
  targetRow.value = row
  requestKey.value = newRequestKey()
  Object.assign(form, {
    goodsType: 3,
    qrMode: 2,
    effectiveMinute: 5,
    amount: row?.depositAmount != null ? Number(row.depositAmount) : null,
    // 客户实付含随机配件，只填租金会让免押金额比实收少，事后自动关联也会因为金额对不上而失败
    totalRentPrice: orderRevenue(row),
    dateRange: [row?.startDate, row?.endDate].filter(Boolean),
    day: resolveNiuniuDay(row),
    orderTitle: row?.equipmentName || '闲鱼租赁物品'
  })
  visible.value = true
}

defineExpose({ open })

const submit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid || !targetRow.value) return
  submitting.value = true
  try {
    const res = await createNiuniuQrCode({
      goodsType: form.goodsType,
      qrMode: form.qrMode,
      effectiveMinute: form.effectiveMinute,
      amount: form.amount,
      totalRentPrice: form.totalRentPrice,
      rentStartTime: form.dateRange[0],
      rentEndTime: form.dateRange[1],
      day: form.day,
      orderTitle: form.orderTitle.trim(),
      requestKey: requestKey.value,
      rentalOrderId: targetRow.value.id
    })
    resultBase64.value = res.data?.base64 || ''
    resultVisible.value = true
    visible.value = false
    ElMessage.success('免押二维码已生成，客户扫码完成后最多 5 分钟内自动回填')
    emit('generated', targetRow.value)
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '生成免押码失败')
  } finally {
    submitting.value = false
  }
}

const downloadQrCode = () => {
  if (!resultBase64.value) return
  const link = document.createElement('a')
  link.href = resultBase64.value
  const orderNo = targetRow.value?.orderNo || Date.now()
  link.download = `牛牛免押码_${orderNo}.png`
  link.click()
}
</script>

<style scoped>
.ng-tip { margin-bottom: 14px; }
.field-unit { margin-left: 8px; color: var(--text-2); font-size: 13px; }
.qr-result { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.qr-result img { width: 260px; height: 260px; object-fit: contain; }
.qr-result p { color: var(--text-2); font-size: 13px; margin: 0; }
</style>
