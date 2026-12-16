<template>
  <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="visible" title="牛牛免押详情" width="92%" style="max-width: 760px" destroy-on-close append-to-body>
    <div v-loading="loading" class="nn-body">
      <template v-if="data">
        <div class="nn-title-row">
          <strong>免押号：{{ data.out_order_no || depositNo }}</strong>
          <el-tag :type="statusMeta.type" effect="light">{{ statusMeta.label }}</el-tag>
        </div>
        <div class="nn-money-grid">
          <div><small>免押金额</small><strong>{{ money(data.amount) }}</strong></div>
          <div><small>总租金</small><strong>{{ money(data.total_rent_price) }}</strong></div>
          <div><small>扣款金额</small><strong>{{ money(data.dedu_amount_total) }}</strong></div>
        </div>
        <div class="nn-section">
          <h4>订单与租期</h4>
          <div class="nn-grid">
            <div><small>免押名称</small><span>{{ data.order_title || '-' }}</span></div>
            <div><small>授权时间</small><span>{{ data.day_num ?? '-' }} 天</span></div>
            <div><small>免押开始时间</small><span>{{ data.start_time || '-' }}</span></div>
            <div><small>免押结束时间</small><span>{{ data.end_time || '-' }}</span></div>
            <div><small>租赁开始时间</small><span>{{ data.rent_start_time || '-' }}</span></div>
            <div><small>租赁结束时间</small><span>{{ data.rent_end_time || '-' }}</span></div>
          </div>
        </div>
        <div class="nn-section">
          <h4>租客信息</h4>
          <div class="nn-grid">
            <div><small>租客姓名</small><span>{{ data.name || '-' }}</span></div>
            <div><small>性别</small><span>{{ data.sex || '-' }}</span></div>
            <div><small>身份证号</small><span>{{ data.id_card || '-' }}</span></div>
            <div><small>支付宝账号</small><span>{{ data.zfb_alipay || data.zfb_mobile || '-' }}</span></div>
            <div><small>联系电话</small><span>{{ data.mobile || '-' }}</span></div>
            <div><small>人脸认证</small><span>{{ faceCertText }}</span></div>
            <div class="nn-grid-full"><small>下单所在地</small><span>{{ data.ip_addr || '-' }}</span></div>
          </div>
        </div>
        <el-collapse class="nn-raw-collapse">
          <el-collapse-item title="查看接口原始返回（全部字段）">
            <pre class="nn-raw-json">{{ JSON.stringify(data, null, 2) }}</pre>
          </el-collapse-item>
        </el-collapse>
      </template>
      <el-empty v-else-if="!loading" description="未获取到详情" />
    </div>
    <template #footer><el-button @click="visible = false">关闭</el-button></template>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { getNiuniuOrderDetailByOrderNo } from '@/api/niuniu'

const visible = ref(false)
const loading = ref(false)
const data = ref(null)
const depositNo = ref('')

/** 并发保护：连开两次时，只认最后一次的返回 */
let seq = 0

const open = async (no) => {
  if (!no) return
  const current = ++seq
  depositNo.value = no
  data.value = null
  loading.value = true
  visible.value = true
  try {
    const res = await getNiuniuOrderDetailByOrderNo(no)
    if (current !== seq) return
    data.value = res.data || {}
  } catch (e) {
    if (current !== seq) return
    // 普通业务错误由请求拦截器统一提示，这里只补鉴权类
    if (e?.isAuthError) ElMessage.error(e.message || '没有查看免押详情的权限')
    visible.value = false
  } finally {
    if (current === seq) loading.value = false
  }
}

defineExpose({ open })

const money = (value) => {
  if (value == null || value === '') return '-'
  const n = Number(value)
  return Number.isFinite(n) ? `¥${n.toFixed(2)}` : '-'
}

const statusMeta = computed(() => {
  const d = data.value || {}
  const status = Number(d.status)
  const orderStatus = Number(d.order_status)
  if (status === 1 && orderStatus === 1) return { label: '待审核', type: 'warning' }
  if (status === 1) return { label: '进行中', type: 'success' }
  if (status === 2) return { label: '已结束', type: 'info' }
  if (status === 0) return { label: '未生效', type: 'info' }
  return { label: '未知', type: 'info' }
})

const faceCertText = computed(() => {
  const d = data.value || {}
  if (Number(d.is_face_cert) === 1) return '已通过'
  if (Number(d.face_cert_state) !== 2 && Number(d.elements_verify) === 1) return '三要素已验证'
  if (Number(d.face_cert_state) === 2) return '已通过'
  return '身份未验证'
})
</script>

<style scoped>
.nn-body { min-height: 120px; }
.nn-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  font-size: 15px;
  word-break: break-all;
}
.nn-money-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}
.nn-money-grid > div {
  background: var(--bg-page);
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nn-money-grid small { color: var(--text-3); font-size: 12px; }
.nn-money-grid strong { font-size: 17px; color: #23b064; }
.nn-section { margin-bottom: 16px; }
.nn-section h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--text-2);
  font-weight: 600;
}
.nn-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 16px;
}
.nn-grid > div {
  display: flex;
  gap: 8px;
  font-size: 13px;
  padding: 5px 0;
  border-bottom: 1px solid var(--border-light);
}
.nn-grid small { flex: 0 0 92px; color: var(--text-3); }
.nn-grid span { flex: 1; min-width: 0; word-break: break-all; }
.nn-grid-full { grid-column: 1 / -1; }
.nn-raw-collapse { margin-top: 6px; }
.nn-raw-json {
  max-height: 320px;
  overflow: auto;
  font-size: 12px;
  background: var(--bg-page);
  padding: 10px;
  border-radius: 6px;
  margin: 0;
}
</style>
