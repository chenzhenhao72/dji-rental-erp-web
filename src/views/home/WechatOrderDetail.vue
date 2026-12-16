<template>
<div class="detail-page">
  <div class="header">
    <div class="success-icon-wrapper">
      <div class="success-icon">✓</div>
    </div>
    <h1>提交成功</h1>
    <p class="subtitle">请截图此页面发送给商家确认</p>
  </div>

  <el-card class="detail-card">
    <div class="order-no">订单号：{{ order.orderNo }}</div>
    <div class="order-status">状态：<el-tag type="warning" size="small">待确认</el-tag></div>

    <el-divider />

    <div class="section-group">
      <div class="info-grid">
        <div class="info-row"><span class="label">设备：</span><span class="value">{{ order.equipmentName }}</span></div>
        <div class="info-row"><span class="label">客户：</span><span class="value">{{ order.customerName }}</span></div>
        <div class="info-row"><span class="label">手机：</span><span class="value">{{ order.customerMobile }}</span></div>
        <div class="info-row"><span class="label">租期：</span><span class="value">{{ order.startDate }} ~ {{ order.endDate }}（{{ order.rentalDays }}天）</span></div>
        <div class="info-row"><span class="label">租金：</span><span class="value price-hl">¥{{ order.totalRentalFee }}</span></div>
        <div class="info-row"><span class="label">押金方式：</span><span class="value">{{ depositLabel }}</span></div>
        <div class="info-row"><span class="label">押金金额：</span><span class="value">¥{{ order.depositAmount }}</span></div>
        <div v-if="order.pickupMethod === 'SELF'" class="info-row"><span class="label">取件方式：</span><span class="value">自提</span></div>
        <div v-else class="info-row"><span class="label">收货地址：</span><span class="value">{{ order.deliveryProvince }} {{ order.deliveryCity }}</span></div>
        <div v-if="order.pickupMethod !== 'SELF'" class="info-row"><span class="label">快递方式：</span><span class="value">{{ order.deliveryDesc }}/京东标快</span></div>
        <div class="info-row"><span class="label">下单时间：</span><span class="value">{{ formatTime(order.createTime) }}</span></div>
      </div>
    </div>

    <div class="reminder">
      <div class="reminder-title">⚠️ 请务必截图发送给商家</div>
      <p>将本确认页面截图发送给商家微信，商家确认后订单生效，并会安排发货事宜。</p>
    </div>

    <div class="merchant-contact">
      <span class="merchant-label">商家微信：</span>
      <span class="merchant-wechat">2kchen</span>
      <span class="merchant-label">  (添加好友 , 免押通过后安排发货)</span>
    </div>

    <div class="action-row">
      <el-button type="primary" size="large" @click="goHome">返回首页</el-button>
      <el-button @click="goCheck">重新查询</el-button>
    </div>
  </el-card>
</div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()

const order = ref({
  orderNo: '',
  equipmentName: '',
  customerName: '',
  customerMobile: '',
  startDate: '',
  endDate: '',
  rentalDays: 0,
  totalRentalFee: 0,
  depositType: '',
  depositAmount: 0,
  deliveryProvince: '',
  deliveryCity: '',
  createTime: ''
})

const depositLabel = computed(() => {
  if (order.value.depositType === 'CASH') return '闲鱼押金（可花呗免押）'
  if (order.value.depositType === 'FREE') return '支付宝免押码'
  return '--'
})

function formatTime(t) {
  if (!t) return ''
  if (Array.isArray(t)) {
    return t.slice(0, 5).join('-') + ' ' + t.slice(5, 8).join(':')
  }
  return String(t)
}

onMounted(() => {
  const raw = sessionStorage.getItem('wechat_order_result')
  if (!raw) {
    ElMessage.error('未找到订单信息')
    router.replace('/wechat/check')
    return
  }
  try {
    order.value = JSON.parse(raw)
  } catch {
    ElMessage.error('订单数据异常')
    router.replace('/wechat/check')
  }
})

function goHome() {
  sessionStorage.clear()
  router.push('/wechat/check')
}

function goCheck() {
  sessionStorage.clear()
  router.push('/wechat/check')
}
</script>

<style scoped>
.detail-page {
  max-width: 600px;
  margin: 40px auto;
  padding: 0 20px;
}
.header {
  text-align: center;
  margin-bottom: 24px;
}
.header h1 {
  margin: 0 0 8px;
  font-size: 24px;
  color: var(--success);
}
.subtitle {
  color: var(--text-2);
  margin: 0;
  font-size: 14px;
}
.success-icon-wrapper {
  animation: success-bounce .5s ease;
}
.success-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--success);
  color: #fff;
  font-size: 30px;
  line-height: 64px;
  margin: 0 auto 16px;
  animation: success-scale .4s ease;
}
@keyframes success-bounce {
  0% { transform: translateY(-20px); opacity: 0; }
  60% { transform: translateY(4px); opacity: 1; }
  100% { transform: translateY(0); }
}
@keyframes success-scale {
  0% { transform: scale(0); }
  60% { transform: scale(1.2); }
  100% { transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .success-icon-wrapper,
  .success-icon { animation: none; }
}

.detail-card {
  text-align: center;
}
.order-no {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}
.order-status {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.section-group {
  text-align: left;
  padding: 12px 16px;
  background: var(--bg-hover);
  border-radius: 8px;
  margin: 16px 0;
}
.info-grid {
  font-size: 14px;
  line-height: 2.4;
}
.info-row { display: flex; }
.info-row .label { color: var(--text-2); min-width: 90px; flex-shrink: 0; }
.info-row .value { color: var(--text-1); }
.price-hl { color: var(--danger); font-weight: 700; }

.reminder {
  background: var(--danger-light);
  border-radius: 8px;
  padding: 16px;
  text-align: left;
  font-size: 14px;
  color: var(--danger);
  line-height: 1.8;
  border: 1px solid var(--border);
}
.reminder-title {
  font-weight: 700;
  font-size: 15px;
  margin-bottom: 6px;
}
.reminder p { margin: 0; }

.merchant-contact {
  background: var(--primary);
  border-radius: 10px;
  padding: 18px 20px;
  text-align: center;
  margin: 16px 0;
  font-size: 18px;
  color: #fff;
  font-weight: 700;
  letter-spacing: 1px;
}
.merchant-label {
  opacity: 0.9;
}
.merchant-wechat {
  font-size: 22px;
  text-decoration: underline;
}

.action-row {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 20px;
}

@media (max-width: 640px) {
  .detail-page { margin: 16px auto; padding: 0 12px; }
  .header h1 { font-size: 20px; }
  .section-group { padding: 10px 12px; }
  .info-row { flex-wrap: wrap; }
  .info-row .label { min-width: 65px; }
  .action-row { flex-direction: column; gap: 10px; }
  .action-row .el-button { width: 100%; }
}
</style>
