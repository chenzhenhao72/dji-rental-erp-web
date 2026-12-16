<template>
  <PageFrame class="niuniu-qr-page">
    <PageHeader title="牛牛免押码" description="生成普通码或防检测码，可从 DJI 租赁订单自动带入信息。" mobile-compact />

    <div class="qr-layout">
      <section class="generator-panel" aria-labelledby="qr-generator-title">
        <div class="mode-switch" id="qr-generator-title">
          <button :class="{ active: form.qrMode === 1 }" type="button" @click="form.qrMode = 1">生成普通码</button>
          <button :class="{ active: form.qrMode === 2 }" type="button" @click="form.qrMode = 2">生成防检测码</button>
        </div>

        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent>
          <el-form-item label="牛牛账号"><el-select v-model="form.niuniuAccountId" :disabled="accountLocked" style="width:100%" placeholder="默认牛牛账号" @change="loadHistory"><el-option v-for="account in accounts" :key="String(account.id)" :label="`${account.depositPlatformMerchantName || account.username}${account.default ? '（默认）' : ''}`" :value="String(account.id)" :disabled="accountLocked || !account.enabled" /></el-select><div class="field-hint">订单已绑定免押商户时，系统会校验并固定对应牛牛账号。</div></el-form-item>
          <el-form-item label="关联 DJI 租赁订单">
            <el-select
              v-model="selectedOrderId"
              filterable
              remote
              reserve-keyword
              clearable
              :remote-method="searchRentalOrders"
              :loading="orderSearching"
              placeholder="输入订单号、设备 SN 或客户姓名"
              style="width: 100%"
              @change="fillFromRentalOrder"
            >
              <el-option
                v-for="order in orderOptions"
                :key="order.id"
                :label="rentalOrderLabel(order)"
                :value="order.id"
              />
            </el-select>
            <div class="field-hint">
              选中后生成的免押码会自动关联到该订单；不选则不会自动关联，需要之后去订单编辑页手动选择免押号关联。
            </div>
          </el-form-item>

          <el-form-item label="免押码类型" prop="goodsType">
            <el-radio-group v-model="form.goodsType">
              <el-radio :value="2">临时有效</el-radio>
              <el-radio :value="3">一次有效</el-radio>
            </el-radio-group>
          </el-form-item>

          <el-form-item v-if="form.goodsType === 2" label="二维码有效时间" prop="effectiveMinute">
            <el-input-number v-model="form.effectiveMinute" :min="1" :max="1440" controls-position="right" />
            <span class="field-unit">分钟</span>
          </el-form-item>

          <div class="form-grid">
            <el-form-item label="免押金额（元）" prop="amount">
              <el-input-number v-model="form.amount" :min="1" :max="20000" :precision="0" controls-position="right" />
            </el-form-item>
            <el-form-item label="实际总租金（元）" prop="totalRentPrice">
              <el-input-number v-model="form.totalRentPrice" :min="20" :precision="0" controls-position="right" />
            </el-form-item>
          </div>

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
            <el-input-number v-model="form.day" :min="1" :max="360" controls-position="right" />
          </el-form-item>

          <el-form-item label="免押物品名称" prop="orderTitle">
            <el-input v-model="form.orderTitle" maxlength="200" clearable placeholder="例如：大疆 Pocket 4 全能套装" />
          </el-form-item>

          <el-button
            class="generate-button"
            type="primary"
            :icon="Grid"
            :loading="submitting"
            v-permission="'niuniu:update'"
            @click="handleGenerate"
          >生成二维码</el-button>
        </el-form>
      </section>

      <section class="history-panel" aria-labelledby="qr-history-title">
        <div class="panel-heading">
          <div>
            <h4 id="qr-history-title">历史免押记录</h4>
            <p>点击记录可快速填充生成表单</p>
          </div>
        </div>

        <div v-loading="historyLoading" class="history-list">
          <button
            v-for="item in history"
            :key="item.id"
            type="button"
            class="history-item"
            @click="applyHistory(item)"
          >
            <div class="history-topline">
              <el-tag size="small" effect="light">{{ goodsTypeLabel(item.goods_type) }}</el-tag>
              <strong>{{ item.title || '-' }}</strong>
            </div>
            <dl>
              <div><dt>免押金额</dt><dd>{{ money(item.amount) }}</dd></div>
              <div><dt>实际租金</dt><dd>{{ money(item.total_rent_price) }}</dd></div>
              <div><dt>免押时间</dt><dd>{{ item.day_num || '-' }} 天</dd></div>
              <div><dt>租赁周期</dt><dd>{{ historyDateRange(item) }}</dd></div>
            </dl>
          </button>
          <el-empty v-if="!historyLoading && history.length === 0" description="暂无免押码记录" />
        </div>
      </section>
    </div>

    <el-dialog
      v-model="resultVisible"
      class="qr-preview-dialog workbench-sheet workbench-sheet--compact"
      width="360px"
      :show-close="false"
      align-center
    >
      <div class="qr-result">
        <img :src="resultBase64" alt="牛牛免押二维码" />
        <p>请客户使用支付宝扫码完成免押授权</p>
      </div>
      <template #footer>
        <el-button @click="resultVisible = false">关闭</el-button>
        <el-button type="primary" :icon="Download" @click="downloadQrCode">下载二维码</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Download, Grid } from '@element-plus/icons-vue'
import { getOrderPage } from '@/api/order'
import { orderRevenue } from '@/utils/orderAmount'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  createNiuniuQrCode,
  getNiuniuQrCodeHistory, getNiuniuAccounts
} from '@/api/niuniu'

const formRef = ref()
const submitting = ref(false)
const selectedOrderId = ref(null)
const orderOptions = ref([])
const orderSearching = ref(false)
const history = ref([])
const historyLoading = ref(false)
const resultVisible = ref(false)
const resultBase64 = ref('')
const requestKey = ref(newRequestKey())
const accounts = ref([])
let historyRequestSeq = 0
let rentalOrderRequestSeq = 0
const selectedRentalOrder = computed(() => orderOptions.value.find(item => String(item.id) === String(selectedOrderId.value)) || null)
const accountLocked = computed(() => !!selectedRentalOrder.value?.niuniuAccountId)

const form = reactive({
  goodsType: 3,
  qrMode: 2,
  effectiveMinute: 5,
  amount: null,
  totalRentPrice: null,
  dateRange: [],
  day: 30,
  orderTitle: '',
  niuniuAccountId: null
})

const rules = {
  goodsType: [{ required: true, message: '请选择免押码类型', trigger: 'change' }],
  effectiveMinute: [{ required: true, message: '请填写二维码有效时间', trigger: 'change' }],
  amount: [{ required: true, message: '请填写免押金额', trigger: 'change' }],
  totalRentPrice: [{ required: true, message: '请填写实际总租金', trigger: 'change' }],
  dateRange: [{ type: 'array', required: true, len: 2, message: '请选择完整租赁周期', trigger: 'change' }],
  day: [{ required: true, message: '请填写免押时间', trigger: 'change' }],
  orderTitle: [{ required: true, message: '请填写免押物品名称', trigger: 'blur' }]
}

const loadHistory = async () => {
  const requestSeq = ++historyRequestSeq
  historyLoading.value = true
  try {
    const res = await getNiuniuQrCodeHistory(form.niuniuAccountId ? { accountId: form.niuniuAccountId } : undefined)
    if (requestSeq !== historyRequestSeq) return
    history.value = res.data?.listData || []
  } finally {
    if (requestSeq === historyRequestSeq) historyLoading.value = false
  }
}

const searchRentalOrders = async (keyword = '') => {
  const requestSeq = ++rentalOrderRequestSeq
  orderSearching.value = true
  try {
    const res = await getOrderPage({ current: 1, size: 20, keyword: keyword.trim() || undefined })
    if (requestSeq !== rentalOrderRequestSeq) return
    orderOptions.value = res.data?.records || []
  } finally {
    if (requestSeq === rentalOrderRequestSeq) orderSearching.value = false
  }
}

const fillFromRentalOrder = (id) => {
  const order = orderOptions.value.find(item => String(item.id) === String(id))
  if (!order) return
  // 已有关联快照的订单只允许用它所属的账号生成二维码，避免跨账号产生无法自动关联的码。
  if (order.niuniuAccountId != null) {
    form.niuniuAccountId = String(order.niuniuAccountId)
    loadHistory()
  }
  form.amount = order.depositAmount == null ? null : Number(order.depositAmount)
  // 发给牛牛的总租金是客户实付，含随机配件；只填租金的话，
  // 免押码金额会比订单实收少一截，事后自动关联也会因为金额对不上而失败
  form.totalRentPrice = orderRevenue(order)
  form.dateRange = [order.startDate, order.endDate].filter(Boolean)
  form.day = Number(order.rentalDays || 1)
  form.orderTitle = order.equipmentName || ''
}

const applyHistory = (item) => {
  form.goodsType = Number(item.goods_type || 3)
  form.effectiveMinute = Number(item.effective_minute || 5)
  form.amount = item.amount == null ? null : Number(item.amount)
  form.totalRentPrice = item.total_rent_price == null ? null : Number(item.total_rent_price)
  form.day = Number(item.day_num || 1)
  form.orderTitle = item.title || ''
  form.dateRange = item.leaseStart && item.leaseEnd ? [item.leaseStart, item.leaseEnd] : []
}

const handleGenerate = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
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
      // 必须带上，后端才会把 [ERP#订单号] 标签写进免押物品名称，
      // 定时同步才能按标签自动把生成的免押码回填关联到这张订单，
      // 否则即使在这里选了订单也只是帮你把表单字段填一遍，不会真正关联。
      rentalOrderId: selectedOrderId.value || undefined,
      niuniuAccountId: form.niuniuAccountId || undefined
    })
    resultBase64.value = res.data?.base64 || ''
    resultVisible.value = true
    ElMessage.success('免押二维码已生成')
    requestKey.value = newRequestKey()
    await loadHistory()
  } finally {
    submitting.value = false
  }
}

const downloadQrCode = () => {
  if (!resultBase64.value) return
  const link = document.createElement('a')
  link.href = resultBase64.value
  link.download = `牛牛免押码_${Date.now()}.png`
  link.click()
}

const rentalOrderLabel = (order) => [order.orderNo, order.equipmentName, order.customerName].filter(Boolean).join(' · ')
const goodsTypeLabel = (type) => Number(type) === 2 ? '临时有效码' : '一次有效码'
const historyDateRange = (item) => item.leaseStart && item.leaseEnd ? `${item.leaseStart} 至 ${item.leaseEnd}` : '-'
const money = (value) => value == null ? '-' : `¥${Number(value).toFixed(2)}`
function newRequestKey() {
  return globalThis.crypto?.randomUUID?.() || `qr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

onMounted(() => {
  getNiuniuAccounts().then(res => { accounts.value = res.data || []; const preferred = accounts.value.find(item => item.default) || accounts.value.find(item => item.enabled); form.niuniuAccountId = preferred ? String(preferred.id) : null }).then(() => loadHistory()).catch(() => {})
  searchRentalOrders('').catch(() => {})
})
</script>

<style scoped>
.niuniu-qr-page { min-width: 0; }
.qr-layout { display: grid; grid-template-columns: minmax(390px, 520px) minmax(0, 1fr); gap: 20px; align-items: start; }
.generator-panel,
.history-panel { border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); }
.generator-panel { padding: 22px 28px 28px; }
.mode-switch { display: grid; grid-template-columns: repeat(2, 1fr); margin-bottom: 22px; border-bottom: 1px solid var(--border); }
.mode-switch button { border: 0; border-bottom: 3px solid transparent; padding: 12px; background: transparent; color: var(--text-2); font: inherit; font-weight: 600; cursor: pointer; }
.mode-switch button.active { color: var(--primary); border-bottom-color: var(--primary); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.form-grid :deep(.el-input-number),
.generator-panel :deep(.el-input-number) { width: 100%; }
.field-unit { margin-left: 10px; color: var(--text-3); }
.generate-button { width: 100%; margin-top: 4px; }
.history-panel { min-height: 620px; overflow: hidden; }
.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 22px 16px; border-bottom: 1px solid var(--border); }
.panel-heading h4 { margin: 0; color: var(--text-1); font-size: 17px; }
.panel-heading p { margin: 4px 0 0; color: var(--text-3); font-size: 12px; }
.history-list { min-height: 540px; max-height: 680px; padding: 16px; overflow-y: auto; }
.history-item { width: 100%; margin-bottom: 12px; padding: 16px 18px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-hover); color: inherit; text-align: left; cursor: pointer; }
.history-item:hover { border-color: var(--primary); }
.history-topline { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.history-topline strong { overflow: hidden; color: var(--text-1); text-overflow: ellipsis; white-space: nowrap; }
.history-item dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px 18px; margin: 0; }
.history-item dl div { display: flex; justify-content: space-between; gap: 12px; }
.history-item dt { color: var(--text-3); }
.history-item dd { margin: 0; color: var(--text-1); font-weight: 600; text-align: right; }
.qr-result { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.qr-result img { width: min(280px, 100%); aspect-ratio: 1; object-fit: contain; }
.qr-result p { margin: 0; color: var(--text-2); }
:global(.qr-preview-dialog .el-dialog__header) { display: none; }
:global(.qr-preview-dialog .el-dialog__body) { padding: 24px 24px 16px; }
@media (max-width: 1100px) { .qr-layout { grid-template-columns: 1fr; } .history-panel { min-height: 420px; } }
@media (max-width: 640px) { .generator-panel { padding: 18px; } .form-grid { grid-template-columns: 1fr; gap: 0; } .history-item dl { grid-template-columns: 1fr; } }
</style>
