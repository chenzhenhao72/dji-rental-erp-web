<template>
<div class="confirm-page">
  <div class="header">
    <h1>确认下单</h1>
    <p class="subtitle">请核对以下信息，确认后提交</p>
  </div>

  <el-card class="order-card">
    <div v-if="countdown > 0" class="countdown-section">
      <div class="countdown-ring">
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="34" fill="none" stroke="#ebeef5" stroke-width="5" />
          <circle cx="40" cy="40" r="34" fill="none" stroke="#e6a23c" stroke-width="5"
            :stroke-dasharray="213.6" :stroke-dashoffset="213.6 * (1 - countdown / 3)"
            transform="rotate(-90,40,40)" stroke-linecap="round" />
        </svg>
        <span class="countdown-num">{{ countdown }}</span>
      </div>
      <p class="countdown-text">请核对订单信息，<strong>{{ countdown }}秒</strong>后可确认</p>
    </div>

    <div class="section-group">
      <div class="section-title"><el-icon style="margin-right:6px;vertical-align:-2px"><Monitor /></el-icon>设备信息</div>
      <div class="info-grid">
        <div class="info-row"><span class="label">设备：</span><span class="value">{{ orderData.equipmentName }}</span></div>
        <div class="info-row"><span class="label">客户姓名：</span><span class="value">{{ orderData.customerName }}</span></div>
        <div class="info-row"><span class="label">手机号码：</span><span class="value">{{ orderData.customerMobile }}</span></div>
      </div>
    </div>

    <div class="section-group">
      <div class="section-title"><el-icon style="margin-right:6px;vertical-align:-2px"><Clock /></el-icon>租期与费用</div>
      <div class="info-grid">
        <div class="info-row"><span class="label">租期：</span><span class="value">{{ orderData.startDate }} ~ {{ orderData.endDate }}（{{ orderData.rentalDays }}天）</span></div>
        <div class="info-row"><span class="label">租金：</span><span class="value price-highlight">¥{{ orderData.totalRentalFee }}</span></div>
        <div class="info-row"><span class="label">押金金额：</span><span class="value">¥{{ displayDepositAmount }}</span></div>
        <div class="info-row"><span class="label">押金方式：</span><span class="value">{{ depositTypeLabel }}</span></div>
        <div v-if="orderData.pickupMethod === 'SELF'" class="info-row"><span class="label">取件方式：</span><span class="value">自提</span></div>
        <div v-else class="info-row"><span class="label">收件地址：</span><span class="value">{{ orderData.deliveryProvince }} {{ orderData.deliveryCity }}</span></div>
        <div v-if="orderData.pickupMethod !== 'SELF'" class="info-row"><span class="label">快递方式：</span><span class="value">{{ orderData.deliveryDesc }}/京东标快</span></div>
      </div>
    </div>

    <div class="section-group notice-box">
      <div class="section-title"><el-icon style="margin-right:6px;vertical-align:-2px"><WarningFilled /></el-icon>下单须知</div>
      <div class="info-content">
        <p v-html="noticeLines[0]"></p>
        <p v-html="noticeLines[1]"></p>
        <p v-html="noticeLines[2]"></p>
        <p v-html="noticeLines[3]"></p>
        <p>5、下单预约成功后买家原因取消需扣款一半租金！</p>
        <p v-html="noticeLines[4]"></p>
      </div>
    </div>

    <div class="action-row">
      <el-button @click="handleBack" :disabled="submitting">返回修改</el-button>
      <el-button type="danger" size="large" @click="handleConfirm" :disabled="countdown > 0 || submitting" :loading="submitting">
        {{ submitting ? '提交中...' : '确认下单' }}
      </el-button>
    </div>
  </el-card>
</div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Monitor, Clock, WarningFilled } from '@element-plus/icons-vue'
import { createPublicOrder, getCategoryPrices } from '@/api/wechat'

const categoryMap = ref({})
const R = '<span style=color:red>'
const _ = '</span>'
const noticeLines = computed(() => {
  const cat = categoryMap.value[orderData.value?.equipmentName]
  const depositPrice = cat?.depositPrice
  const exchangePrice = cat?.exchangePrice
  return [
    `1、本店所有机器都已购买随心换，日常使用${R}小磕小碰${_}不需要赔偿。`,
    exchangePrice
      ? `2、造成${R}机器损坏${_}，把机器完整归还，最高仅需赔付${exchangePrice}元。`
      : `2、造成${R}机器损坏${_}，把机器完整归还，最高仅需赔付?元。`,
    depositPrice
      ? `3、${R}全机丢失${_}需赔偿官网原价+2年随心换的价格（${depositPrice}元）。`
      : `3、${R}全机丢失${_}需赔偿官网原价+2年随心换的价格。`,
    `4、${R}配件丢失${_}需按官网原价赔偿。`,
    `6、寄出的时候如果有大疆${R}原装盒子，务必归还${_}，否则需赔付100元！`,
  ]
})

const router = useRouter()
const countdown = ref(3)
const submitting = ref(false)
let timer = null

const displayDepositAmount = computed(() => {
  const cat = categoryMap.value[orderData.value?.equipmentName]
  return cat?.depositPrice ?? orderData.value?.depositAmount ?? 0
})

const orderData = ref({
  equipmentName: '',
  price: 0,
  customerName: '',
  customerMobile: '',
  startDate: '',
  endDate: '',
  rentalDays: 0,
  depositType: '',
  depositPlatformId: null,
  depositPlatformName: '',
  deliveryProvince: '',
  deliveryCity: '',
  deliveryDesc: '',
  deliveryFee: 0,
  promoterCode: ''
})
const IDEMPOTENCY_STORAGE_KEY = 'wechat_order_idempotency_key'
const createIdempotencyKey = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
  ? crypto.randomUUID()
  : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2)
function getConfirmIdempotencyKey(payload) {
  const fingerprint = JSON.stringify(payload)
  try {
    const saved = JSON.parse(sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY) || 'null')
    if (saved?.fingerprint === fingerprint && saved?.key) return saved.key
  } catch (_) {}
  const key = createIdempotencyKey()
  sessionStorage.setItem(IDEMPOTENCY_STORAGE_KEY, JSON.stringify({ fingerprint, key }))
  return key
}

const depositTypeLabel = computed(() => {
  if (orderData.value?.depositType === 'CASH') return '闲鱼押金（可花呗免押）'
  if (orderData.value?.depositType === 'FREE') return '支付宝免押码'
  return orderData.value?.depositPlatformName || '--'
})

onMounted(() => {
  const raw = sessionStorage.getItem('wechat_order_data')
  if (!raw) {
    ElMessage.error('订单数据缺失，请重新选择')
    router.replace('/wechat/check')
    return
  }
  try {
    orderData.value = JSON.parse(raw)
  } catch {
    ElMessage.error('订单数据异常，请重新选择')
    router.replace('/wechat/check')
    return
  }
  timer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      clearInterval(timer)
    }
  }, 1000)
  loadCategoryMap()
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

async function loadCategoryMap() {
  try {
    const res = await getCategoryPrices()
    const map = {}
    for (const c of res.data || []) {
      map[c.name] = c
    }
    categoryMap.value = map
  } catch (_) {}
}

function handleBack() {
  router.back()
}

async function handleConfirm() {
  submitting.value = true
  try {
    const d = orderData.value
    const payload = {
      equipmentId: d.equipmentId,
      equipmentName: d.equipmentName,
      customerName: d.customerName,
      customerMobile: d.customerMobile,
      startDate: d.startDate,
      endDate: d.endDate,
      rentalDays: d.rentalDays,
      depositPlatformId: d.depositPlatformId,
      depositType: d.depositType,
      depositAmount: Number(d.depositAmount) || 0,
      totalRentalFee: d.promoterCode ? (d.baseTotal != null ? Number(d.baseTotal) : Number(d.totalRentalFee) || null) : Number(d.totalRentalFee) || null,
      sendCost: d.deliveryFee ? Number(d.deliveryFee) : null,
      sendEstimateDays: d.sendEstimateDays ?? null,
      returnEstimateDays: d.returnEstimateDays ?? null,
      pickupMethod: d.pickupMethod || 'EXPRESS',
      promoterCode: d.promoterCode || ''
    }
    const res = await createPublicOrder({ ...payload, idempotencyKey: getConfirmIdempotencyKey(payload) })
    const order = {
      ...res.data,
      deliveryProvince: d.deliveryProvince,
      deliveryCity: d.deliveryCity,
      deliveryDesc: d.deliveryDesc || '',
      pickupMethod: d.pickupMethod || 'EXPRESS'
    }
    sessionStorage.setItem('wechat_order_result', JSON.stringify(order))
    sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY)
    router.replace('/wechat/order/detail')
  } catch (e) {
    console.error('下单失败', e)
    ElMessage.error(e?.message || '下单失败，请重试')
    submitting.value = false
  }
}
</script>

<style scoped>
.confirm-page {
  max-width: 700px;
  margin: 40px auto;
  padding: 0 20px;
}
.header {
  text-align: center;
  margin-bottom: 24px;
}
.header h1 { margin: 0; font-size: 22px; }
.subtitle { color: var(--text-2); margin: 8px 0 0; font-size: 14px; }
.order-card { margin-bottom: 20px; }

.countdown-section {
  text-align: center;
  padding: 20px 0 10px;
}
.countdown-ring {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.countdown-num {
  position: absolute;
  font-size: 28px;
  font-weight: 700;
  color: var(--warning);
}
.countdown-text { margin-top: 12px; font-size: 15px; color: var(--text-2); }

.section-group {
  margin-bottom: 20px;
  padding: 16px;
  background: var(--bg-hover);
  border-radius: 8px;
}
.notice-box {
  background: var(--danger-light);
  border: 1px solid var(--border);
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--text-1);
}
.info-grid { font-size: 14px; line-height: 2.2; }
.info-row { display: flex; }
.info-row .label { color: var(--text-2); min-width: 100px; flex-shrink: 0; }
.info-row .value { color: var(--text-1); }
.price-highlight { color: var(--danger); font-weight: 700; font-size: 16px; }
.info-content {
  font-size: 14px;
  line-height: 2;
  color: var(--text-2);
}
.info-content p { margin: 0; }
.action-row {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 24px;
}

@media (max-width: 640px) {
  .confirm-page { margin: 16px auto; padding: 0 12px; }
  .header h1 { font-size: 18px; }
  .section-group { padding: 12px; }
  .info-row { flex-wrap: wrap; }
  .info-row .label { min-width: 70px; }
  .action-row { flex-direction: column; gap: 10px; }
  .action-row .el-button { width: 100%; }
}
</style>
