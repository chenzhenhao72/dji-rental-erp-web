<template>
<div class="wechat-check">
  <div class="header">
    <div class="header-logo-row">
      <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="18" stroke="rgba(96,165,250,0.3)" stroke-width="1.5" fill="rgba(37,99,235,0.06)">
          <animate attributeName="opacity" values="0.15;1;0.15" dur="2.5s" repeatCount="indefinite"/>
        </circle>
        <circle cx="20" cy="20" r="11" stroke="#60a5fa" stroke-width="1.2" fill="rgba(37,99,235,0.1)">
          <animate attributeName="opacity" values="1;0.15;1" dur="2.5s" begin="0.3s" repeatCount="indefinite"/>
        </circle>
        <circle cx="20" cy="20" r="7" stroke="#60a5fa" stroke-width="2" fill="rgba(37,99,235,0.15)">
          <animateTransform attributeName="transform" type="rotate" from="0 20 20" to="360 20 20" dur="4s" repeatCount="indefinite"/>
        </circle>
        <circle cx="20" cy="20" r="3" fill="#60a5fa" opacity="0.9">
          <animate attributeName="r" values="2;4.5;2" dur="1.2s" repeatCount="indefinite"/>
        </circle>
        <circle cx="20" cy="20" r="1" fill="#0f172a"/>
        <rect x="8" y="19" width="4" height="2" rx="1" fill="#60a5fa" opacity="0.5">
          <animate attributeName="opacity" values="0.1;1;0.1" dur="1.8s" begin="0s" repeatCount="indefinite"/>
        </rect>
        <rect x="28" y="19" width="4" height="2" rx="1" fill="#60a5fa" opacity="0.5">
          <animate attributeName="opacity" values="0.1;1;0.1" dur="1.8s" begin="0s" repeatCount="indefinite"/>
        </rect>
      </svg>
      <h1>大疆 Pocket4 租赁</h1>
    </div>
    <p class="subtitle">租期灵活，长租优惠</p>
    <div class="promoter-input-row">
      <span class="promoter-input-label">优惠码：</span>
      <el-input v-model="manualPromoterCode" placeholder="输入优惠码，享专属折扣！" size="small" style="width:180px" @change="onManualPromoterCode" />
      <el-tag v-if="promoterCode" type="success" size="small" closable @close="clearPromoterCode">{{ promoterCode }}</el-tag>
    </div>
    <Transition name="fade">
      <div v-if="promoterCode" class="promoter-bind-banner">
        ✅ 优惠码「{{ promoterCode }}」已使用，已为您提供专属优惠价！
      </div>
    </Transition>
  </div>

  <el-steps :active="currentStep" simple class="step-bar">
    <el-step title="选日期" :status="currentStep > 0 ? 'success' : ''" />
    <el-step title="选设备" :status="currentStep > 1 ? 'success' : ''" />
    <el-step title="选押金" :status="currentStep > 2 ? 'success' : ''" />
    <el-step title="确认下单" :status="currentStep > 3 ? 'success' : ''" />
  </el-steps>

  <el-card class="search-card">
    <div class="section-title">📅 可租设备查询</div>
    <el-form :model="form" inline>
      <el-form-item label="租赁日开始时间">
        <el-date-picker v-model="form.startDate" type="date" placeholder="选择开始日期" value-format="YYYY-MM-DD" :disabled-date="disablePast" style="width:160px" @change="onDateChange" />
      </el-form-item>
      <el-form-item label="租赁日结束时间">
        <el-date-picker v-model="form.endDate" type="date" placeholder="选择结束日期" value-format="YYYY-MM-DD" :disabled-date="disablePast" style="width:160px" @change="onDateChange" />
      </el-form-item>
    </el-form>

    <div v-if="form.startDate && form.endDate" class="section-title" style="margin-top:16px">取件方式</div>
    <el-radio-group v-if="form.startDate && form.endDate" v-model="pickupMethod" @change="onPickupMethodChange">
      <el-radio value="EXPRESS" border>快递（顺丰标快/京东标快）</el-radio>
      <el-radio value="SELF" border>自提（限广州石围塘地铁站/深圳世界之窗地铁站）</el-radio>
    </el-radio-group>

    <template v-if="pickupMethod === 'EXPRESS'">
      <div class="section-title" style="margin-top:16px">运费时效查询</div>
      <el-form :model="deliveryForm" inline>
        <el-form-item label="收件省份">
          <el-select v-model="deliveryForm.province" placeholder="选择省份" filterable style="width:150px" @change="onProvinceChange">
            <el-option v-for="p in provinceList" :key="p.prov_id" :label="p.prov_name" :value="p.prov_name" />
          </el-select>
        </el-form-item>
        <el-form-item label="收件城市">
          <el-select v-model="deliveryForm.city" placeholder="选择城市" filterable :disabled="!deliveryForm.province" style="width:150px">
            <el-option v-for="c in cityList" :key="c.city_id" :label="c.city_name" :value="c.city_name.replace(/市$/, '')" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleDeliveryQuery" :loading="deliveryLoading">查询时效</el-button>
        </el-form-item>
      </el-form>
      <div v-if="deliveryResult" class="delivery-result">
        <div v-if="deliveryResult.error" class="delivery-error">{{ deliveryResult.error }}</div>
        <div v-else>
          <div class="delivery-item"><span class="label">快递方式：</span>{{ deliveryResult.desc }}/京东标快</div>
          <div class="delivery-item"><span class="label">预计运费：</span><strong>¥{{ deliveryResult.fee }}</strong></div>
          <div class="delivery-item"><span class="label">预计送达：</span>{{ deliveryResult.deliver }}</div>
        </div>
      </div>
    </template>

    <el-button type="primary" @click="handleSearchEquipment" :loading="loading" :disabled="!canSearch" style="margin-top:16px">
      查询可租设备
    </el-button>
  </el-card>

  <el-card class="result-card" v-if="searched">
    <template v-if="loading">
      <div class="skeleton-list">
        <div class="skeleton-card" v-for="n in 3" :key="n"><div class="skeleton-line w60" /><div class="skeleton-line w30" /></div>
      </div>
    </template>
    <template v-else>
      <div class="result-summary" v-if="equipment.length > 0">
        共 <strong>{{ totalCount }}</strong> 台设备可租（请勾选需要租赁的机器）
        <template v-if="pickupMethod === 'EXPRESS' && deliveryResult && !deliveryResult.error">
          ，快递 <strong>{{ deliveryResult.deliver }}</strong> 送达，运费 <strong>¥{{ deliveryResult.fee }}</strong>
        </template>
        <template v-else-if="pickupMethod === 'SELF'">
          ，自提免运费
        </template>
      </div>
      <div class="result-summary empty-result" v-else>
        <span class="empty-icon">📭</span>
        <span>该时段暂无可用设备，可缩短租期或联系商家</span>
      </div>

      <TransitionGroup name="card-fade" tag="div" class="equipment-list" v-if="equipment.length > 0">
        <div class="equipment-card" v-for="item in equipment" :key="item.name" :class="{ selected: selectedCategory === item.name }" @click="onSelectCategory(item)">
          <div v-if="categoryMap[item.name]?.image" class="card-thumb">
            <img :src="categoryMap[item.name].image" alt="" @click.stop="openPreview(categoryMap[item.name]?.image)" />
          </div>
          <div class="card-left">
            <div class="card-name">{{ item.name }}</div>
            <div class="card-price-row">
              <div v-if="item.dailyPrice" class="card-price">¥{{ item.dailyPrice }}<span class="card-unit">/天</span></div>
              <div class="card-extras">
                <span v-if="categoryMap[item.name]?.depositPrice != null" class="card-extra-label">押金 ¥{{ categoryMap[item.name].depositPrice }}</span>
              </div>
            </div>
          </div>
          <div class="card-action">
            <div class="card-stock" :class="item.count > 0 ? 'in-stock' : 'out-stock'"><span class="stock-dot" />{{ item.count }} 台可租</div>
            <el-radio v-model="selectedCategory" :value="item.name" size="large" @change="onSelectCategory(item)" />
          </div>
        </div>
      </TransitionGroup>
    </template>
  </el-card>

  <el-card class="summary-card" v-if="searched && selectedCategory">
    <div class="section-title">押金方式</div>
    <div class="deposit-group">
      <div class="deposit-card" :class="{ active: depositType === 'CASH' }" @click="depositType = 'CASH'; onDepositTypeChange('CASH')">
        <div class="deposit-icon"><img class="deposit-img" src="https://img.alicdn.com/tfs/TB19WObTNv1gK0jSZFFXXb0sXXa-144-144.png" alt=""></div>
        <div class="deposit-info">
          <div class="deposit-name">闲鱼押金（可花呗免押）</div>
          <div class="deposit-desc">设备官网定价 + 2年随心换</div>
        </div>
        <Transition name="pop-in">
          <div class="deposit-check" v-if="depositType === 'CASH'">✓</div>
        </Transition>
      </div>
      <div class="deposit-card" :class="{ active: depositType === 'FREE' }" @click="depositType = 'FREE'; onDepositTypeChange('FREE')">
        <div class="deposit-icon"><img class="deposit-img" src="https://ts1.tc.mm.bing.net/th/id/ODF.tFQwCWKfvMeJYOFxHknauw?w=32&h=32&qlt=98&pcl=fffffa&o=6&pid=1.2" alt=""></div>
        <div class="deposit-info">
          <div class="deposit-name">支付宝免押码</div>
          <div class="deposit-desc">需芝麻分 650 分以上</div>
        </div>
        <Transition name="pop-in">
          <div class="deposit-check" v-if="depositType === 'FREE'">✓</div>
        </Transition>
      </div>
    </div>
  </el-card>

  <el-card class="summary-card" v-if="searched && selectedCategory && depositPlatformId">
    <div class="section-title">预估租金 <br><span style="color:red">(此价格为系统预估价格，长租有优惠，有疑问可随时咨询客服)</span></div>
    <div class="rental-fee">{{ rentalFeeText }}</div>
  </el-card>

  <el-card class="summary-card" v-if="searched && selectedCategory && depositPlatformId && timeline">
    <div class="section-title">租期概览</div>
    <div class="timeline-v">
      <div class="tl-item">
        <div class="tl-dot" />
        <div class="tl-body">
          <div class="tl-label">发货日期</div>
          <div class="tl-value">{{ timeline.shipDate }}</div>
        </div>
      </div>
      <div class="tl-item">
        <div class="tl-dot" />
        <div class="tl-body">
          <div class="tl-label">到手日期</div>
          <div class="tl-value">{{ timeline.arriveDate }}</div>
        </div>
      </div>
      <div class="tl-item">
        <div class="tl-dot tl-dot-primary" />
        <div class="tl-body">
          <div class="tl-label">租期</div>
          <div class="tl-value">{{ timeline.rentStart }} ~ {{ timeline.rentEnd }}</div>
        </div>
      </div>
      <div class="tl-item">
        <div class="tl-dot" />
        <div class="tl-body">
          <div class="tl-label">寄回截止</div>
          <div class="tl-value">{{ timeline.returnDeadline }}</div>
        </div>
      </div>
    </div>

    <el-collapse v-model="activeCollapse" class="info-collapse">
      <el-collapse-item name="delivery">
        <template #title><el-icon style="margin-right:6px;vertical-align:-2px"><Van /></el-icon> 配送服务</template>
        <div class="delivery-list">
          <p><strong>[同城]</strong> 广州市/深圳市支持闪送、跑腿直达（费用到付）</p>
          <p><strong>[跨城]</strong> 顺丰/京东邮寄（免发货运费/寄回运费自理/签收和寄回当天不算租期）</p>
          <p><strong>[自提]</strong> 广州市荔湾区石围塘地铁站 / 深圳市世界之窗地铁站</p>
        </div>
      </el-collapse-item>
      <el-collapse-item name="notice">
        <template #title><el-icon style="margin-right:6px;vertical-align:-2px"><Document /></el-icon> 下单须知</template>
        <div class="info-content">
          <p v-html="noticeLines[0]"></p>
          <p v-html="noticeLines[1]"></p>
          <p v-html="noticeLines[2]"></p>
          <p>4、1天租赁仅支持自提，3天寄出包邮，寄回买家顺丰/京东寄回；</p>
          <p>5、双向视频存证：交接时双方需录制完整验机视频；</p>
          <p>6、下单预约成功后买家原因取消需扣款一半租金！！！</p>
          <p>7、本店支持自提，广州石围塘地铁站/深圳世界之窗地铁站；</p>
          <p v-html="noticeLines[3]"></p>
        </div>
      </el-collapse-item>
    </el-collapse>
  </el-card>

  <el-card class="summary-card" v-if="searched && selectedCategory && depositPlatformId && timeline">
    <div class="section-title">客户信息</div>
    <el-form :model="customerForm" label-width="100px">
      <el-form-item label="客户姓名" required :error="customerForm.name && customerForm.name.length < 2 ? '姓名至少2个字符' : ''">
        <el-input v-model="customerForm.name" placeholder="请输入姓名" style="width:240px" maxlength="20" />
      </el-form-item>
      <el-form-item label="手机号码" required :error="customerForm.mobile && !/^1\d{10}$/.test(customerForm.mobile) ? '手机号格式不正确' : ''">
        <el-input v-model="customerForm.mobile" placeholder="请输入手机号" style="width:240px" maxlength="11" />
      </el-form-item>
      <el-form-item>
        <el-button type="danger" size="large" @click="handleSubmit" :disabled="!canSubmit">提交查询</el-button>
      </el-form-item>
    </el-form>
  </el-card>

  <div class="footer">
    <span>大疆Pocket4租赁 · 推广员专属</span>
  </div>
</div>

<teleport to="body">
  <div v-if="previewVisible" class="preview-overlay" @click.self="closePreview">
    <button class="preview-close-btn" @click="closePreview">✕</button>
    <div class="preview-content">
      <img :src="previewUrl" alt="" @click="closePreview" />
    </div>
  </div>
</teleport>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getAvailableEquipment, queryDelivery, getProvinces, getCities, getCategoryPrices, calcPrice, getPublicDepositPlatforms, validatePromoterCode } from '@/api/wechat'
import { useRentalPrice, resolveWechatMarkupRate } from '@/composables/useRentalPrice'

const categoryMap = ref({})

const R = '<span style=color:red>'
const _ = '</span>'
const showPrice = (price) => price != null ? `<span style=color:red>¥${price}</span>` : '<span style=color:red>?</span>'
const noticeLines = computed(() => {
  const cat = categoryMap.value[selectedCategory.value]
  const exchange = cat?.exchangePrice
  const deposit = cat?.depositPrice
  return [
    `1、本店所有机器都已购买随心换，日常使用${R}小磕小碰${_}不需要赔偿（只要不影响正常功能使用就行）`,
    `2、造成${R}机器损坏${_}，把机器完整归还，最高仅需赔付${R}置换价格${_}${showPrice(exchange)}。${R}配件丢失，需按官网原价赔偿${_}；`,
    `3、如果${R}全机丢失${_}需赔偿官网原价+2年随心换的价格（${showPrice(deposit)}）`,
    `8、寄出的时候如果有大疆/影石${R}原装盒子，务必归还${_}，否则需赔付100元！`,
  ]
})

async function loadCategoryMap() {
  try {
    const res = await getCategoryPrices()
    const map = {}
    for (const c of res.data || []) {
      map[c.name] = c
    }
    categoryMap.value = map
    refreshRentalPrices()
    if (promoterCode.value) {
      const firstCat = Object.values(map)[0]
      if (firstCat?.id) {
        try {
          const priceRes = await calcPrice(firstCat.id, 7, promoterCode.value)
          markupRate.value = resolveWechatMarkupRate(priceRes.data, promoterCode.value)
        } catch {}
      }
    }
  } catch (e) { console.error('加载分类信息失败', e) }
}

const form = reactive({
  startDate: '',
  endDate: ''
})

const loading = ref(false)
const searched = ref(false)
const equipment = ref([])
const totalCount = ref(0)

const provinceList = ref([])
const cityList = ref([])

const deliveryForm = reactive({
  province: '',
  city: ''
})

const deliveryLoading = ref(false)
const deliveryResult = ref(null)

async function loadProvinces() {
  try {
    const res = await getProvinces()
    provinceList.value = res.data || []
  } catch (e) { console.error('加载省份失败', e) }
}

const router = useRouter()
const route = useRoute()
const promoterCode = ref(route.query.promoterCode || '')
const manualPromoterCode = ref('')
const promoterInfo = ref({})

async function onManualPromoterCode() {
  const val = manualPromoterCode.value
  if (!val || !val.trim()) return
  try {
    const res = await validatePromoterCode(val.trim())
    if (!res.data.valid) {
      ElMessage.warning('当前优惠码无效')
      return
    }
    promoterCode.value = val.trim()
    promoterInfo.value = { name: res.data.name, commissionRate: res.data.commissionRate }
    manualPromoterCode.value = ''
    refreshRentalPrices()
  } catch (e) {
    ElMessage.error('验证优惠码失败')
  }
}

function clearPromoterCode() {
  promoterCode.value = ''
  promoterInfo.value = {}
  refreshRentalPrices()
}
const depositPlatformList = ref([])
const depositPlatformId = ref(null)
const depositType = ref('')
const selectedDepositPlatform = computed(() => depositPlatformList.value.find(p => String(p.id) === String(depositPlatformId.value)))
// 公开下单默认邮寄；客户仍可主动切换自提。
const pickupMethod = ref('EXPRESS')
const timeline = ref(null)

function onDateChange() {
  searched.value = false
  equipment.value = []
  selectedCategory.value = ''
  selectedEquipment.value = null
  depositPlatformId.value = null
  depositType.value = ''
  timeline.value = null
  pickupMethod.value = 'EXPRESS'
  deliveryResult.value = null
  deliveryForm.province = ''
  deliveryForm.city = ''
  cityList.value = []
}

function onPickupMethodChange(val) {
  searched.value = false
  equipment.value = []
  selectedCategory.value = ''
  selectedEquipment.value = null
  depositPlatformId.value = null
  depositType.value = ''
  timeline.value = null
  deliveryResult.value = null
  deliveryShipDays.value = 0
}

const selectedCategory = ref('')
const selectedEquipment = ref(null)
function onSelectCategory(row) {
  selectedEquipment.value = row
  selectedCategory.value = row.name
  depositPlatformId.value = null
  depositType.value = ''
  timeline.value = null
  updateTimeline()
}

function onDepositTypeChange(val) {
  if (val === 'CASH') {
    const cash = depositPlatformList.value.find(p => p.code === 'XIANYU_CASH')
    depositPlatformId.value = cash ? String(cash.id) : null
  } else {
    const def = depositPlatformList.value.find(p => p.isDefault)
    depositPlatformId.value = def ? String(def.id) : null
  }
}

const canSearch = computed(() => {
  if (!form.startDate || !form.endDate) return false
  if (!pickupMethod.value) return false
  if (pickupMethod.value === 'EXPRESS') {
    return deliveryResult.value && !deliveryResult.value.error
  }
  return true
})

const rentalDays = computed(() => {
  if (!form.startDate || !form.endDate) return 0
  return daysBetween(parseDate(form.startDate), parseDate(form.endDate)) + 1
})

const {
  rentalFee,
  rentalFeeLoading,
  markupRate,
  fetchRentalFee,
  calcEquipmentPrices,
  refreshRentalPrices,
  rentalFeeText,
  DEFAULT_WECHAT_MARKUP
} = useRentalPrice({
  calcPrice,
  rentalDays,
  equipment,
  categoryMap,
  selectedEquipment,
  wechat: true,
  promoterCode
})

const customerForm = reactive({
  name: '',
  mobile: ''
})

const activeCollapse = ref(['delivery', 'notice'])

const canSubmit = computed(() => {
  return form.startDate && form.endDate && searched.value && selectedCategory.value && pickupMethod.value && (pickupMethod.value === 'SELF' || (deliveryResult.value && !deliveryResult.value.error)) && depositPlatformId.value && customerForm.name && /^1\d{10}$/.test(customerForm.mobile)
})

const currentStep = computed(() => {
  if (!form.startDate || !form.endDate || !pickupMethod.value) return 0
  if (!searched.value || !selectedCategory.value) return 1
  if (!depositPlatformId.value) return 2
  return 3
})

function handleSubmit() {
  if (!form.startDate || !form.endDate) { ElMessage.warning('请先选择租赁日期'); return }
  if (!searched.value) { ElMessage.warning('请先查询可用设备'); return }
  if (!selectedCategory.value) { ElMessage.warning('请选择设备分类'); return }
  if (!pickupMethod.value) { ElMessage.warning('请选择取件方式'); return }
  if (pickupMethod.value !== 'SELF' && (!deliveryResult.value || deliveryResult.value.error)) { ElMessage.warning('请先查询运费时效'); return }
  if (!depositPlatformId.value) { ElMessage.warning('请选择押金方式'); return }
  if (!customerForm.name) { ElMessage.warning('请输入客户姓名'); return }
  if (!customerForm.mobile) { ElMessage.warning('请输入手机号码'); return }
  if (!/^1\d{10}$/.test(customerForm.mobile)) { ElMessage.warning('手机号格式不正确'); return }
  const fee = rentalFee.value
  const equipName = selectedEquipment.value?.name || ''
  const cat = categoryMap.value[equipName]
  const depositAmount = cat?.depositPrice || 0
  const dp = selectedDepositPlatform.value
  const orderData = {
    equipmentId: selectedEquipment.value?.equipmentId || 0,
    equipmentName: equipName,
    price: selectedEquipment.value?.price || 0,
    customerName: customerForm.name,
    customerMobile: customerForm.mobile,
    startDate: form.startDate,
    endDate: form.endDate,
    rentalDays: rentalDays.value,
    totalRentalFee: fee.total,
    baseTotal: fee.baseTotal || fee.total,
    depositType: depositType.value,
    depositPlatformId: depositPlatformId.value,
    depositPlatformName: dp?.name || '',
    depositAmount,
    pickupMethod: pickupMethod.value,
    sendEstimateDays: pickupMethod.value === 'SELF' ? 1 : deliveryShipDays.value,
    returnEstimateDays: pickupMethod.value === 'SELF' ? 1 : deliveryShipDays.value,
    deliveryProvince: deliveryForm.province,
    deliveryCity: deliveryForm.city,
    deliveryDesc: deliveryResult.value?.desc || '',
    deliveryFee: deliveryResult.value?.fee || 0,
    promoterCode: promoterCode.value
  }
  const snapshot = {
    form: { startDate: form.startDate, endDate: form.endDate },
    searched: searched.value,
    equipment: equipment.value,
    selectedCategory: selectedCategory.value,
    selectedEquipment: selectedEquipment.value,
    deliveryForm: { province: deliveryForm.province, city: deliveryForm.city },
    cityList: cityList.value,
    deliveryResult: deliveryResult.value,
    deliveryShipDays: deliveryShipDays.value,
    pickupMethod: pickupMethod.value,
    depositPlatformId: depositPlatformId.value,
    depositType: depositType.value,
    timeline: timeline.value,
    customerForm: { name: customerForm.name, mobile: customerForm.mobile },
    promoterCode: promoterCode.value,
    markupRate: markupRate.value
  }
  sessionStorage.setItem('wechat_check_snapshot', JSON.stringify(snapshot))
  sessionStorage.setItem('wechat_order_data', JSON.stringify(orderData))
  router.push('/wechat/order/confirm')
}
const deliveryShipDays = ref(0)

function updateTimeline() {
  if (!form.startDate || !form.endDate) return
  const start = parseDate(form.startDate)
  const end = parseDate(form.endDate)
  const retDeadline = addDays(end, 1)
  if (pickupMethod.value === 'SELF') {
    const pickup = addDays(start, -1)
    timeline.value = {
      shipDate: fmtDate(pickup),
      arriveDate: fmtDate(pickup),
      rentStart: fmtDate(start),
      rentEnd: fmtDate(end),
      returnDeadline: fmtDate(retDeadline) + '下午5点前归还至商家'
    }
  } else if (deliveryResult.value && !deliveryResult.value.error) {
    const arrive = addDays(start, -1)
    const ship = addDays(arrive, -deliveryShipDays.value)
    timeline.value = {
      shipDate: fmtDate(ship),
      arriveDate: fmtDate(arrive),
      rentStart: fmtDate(start),
      rentEnd: fmtDate(end),
      returnDeadline: fmtDate(retDeadline) + '晚6点前揽件'
    }
  }
}

function fmtDate(d) {
  return `${d.getMonth() + 1}月${d.getDate()}日`
}
function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}
function daysBetween(a, b) {
  const ms = b.getTime() - a.getTime()
  return Math.round(ms / 86400000)
}
function dateStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

async function onProvinceChange(provName) {
  deliveryForm.city = ''
  cityList.value = []
  if (!provName) return
  const prov = provinceList.value.find(p => p.prov_name === provName)
  if (!prov) return
  try {
    const res = await getCities({ provId: prov.prov_id })
    cityList.value = res.data || []
  } catch (e) { console.error('加载城市失败', e) }
}

function disablePast(time) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return time.getTime() < today.getTime()
}

function restoreSnapshot() {
  const raw = sessionStorage.getItem('wechat_check_snapshot')
  if (!raw) return
  sessionStorage.removeItem('wechat_check_snapshot')
  try {
    const s = JSON.parse(raw)
    form.startDate = s.form.startDate || ''
    form.endDate = s.form.endDate || ''
    searched.value = s.searched || false
    equipment.value = s.equipment || []
    totalCount.value = (s.equipment || []).reduce((sum, e) => sum + (e.count || 0), 0)
    selectedCategory.value = s.selectedCategory || ''
    selectedEquipment.value = s.selectedEquipment || null
    deliveryForm.province = s.deliveryForm?.province || ''
    deliveryForm.city = s.deliveryForm?.city || ''
    cityList.value = s.cityList || []
    deliveryResult.value = s.deliveryResult || null
    deliveryShipDays.value = s.deliveryShipDays || 0
    pickupMethod.value = s.pickupMethod || 'EXPRESS'
    depositPlatformId.value = s.depositPlatformId || null
    depositType.value = s.depositType || ''
    timeline.value = s.timeline || null
    customerForm.name = s.customerForm?.name || ''
    customerForm.mobile = s.customerForm?.mobile || ''
    promoterCode.value = s.promoterCode || ''
    markupRate.value = s.markupRate || (s.promoterCode ? 0 : DEFAULT_WECHAT_MARKUP)
  } catch (e) { console.error('恢复快照失败', e) }
}

loadProvinces()
restoreSnapshot()
loadCategoryMap()
getPublicDepositPlatforms().then(r => { depositPlatformList.value = r.data ?? [] }).catch(() => {})
if (promoterCode.value) {
  validatePromoterCode(promoterCode.value).then(r => {
    if (r.data.valid) {
      promoterInfo.value = { name: r.data.name, commissionRate: r.data.commissionRate }
    }
  }).catch(() => {})
}

watch(() => [form.startDate, form.endDate, pickupMethod.value, deliveryResult.value], () => {
  if (selectedCategory.value) updateTimeline()
})

async function handleSearchEquipment() {
  if (!form.startDate || !form.endDate) {
    ElMessage.warning('请选择开始日期和结束日期')
    return
  }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (new Date(form.startDate) < today || new Date(form.endDate) < today) {
    ElMessage.warning('租期不能包含今天及以前的日期')
    return
  }
  if (form.startDate > form.endDate) {
    ElMessage.warning('开始日期不能晚于结束日期')
    return
  }
  if (!pickupMethod.value) {
    ElMessage.warning('请选择取件方式')
    return
  }
  if (pickupMethod.value === 'EXPRESS' && (!deliveryResult.value || deliveryResult.value.error)) {
    ElMessage.warning('请先查询运费时效')
    return
  }
  selectedCategory.value = ''
  selectedEquipment.value = null
  depositPlatformId.value = null
  depositType.value = ''
  timeline.value = null
  loading.value = true
  try {
    let queryStartDate = form.startDate
    let queryEndDate = form.endDate
    if (pickupMethod.value === 'EXPRESS' && deliveryShipDays.value > 0) {
      const start = parseDate(form.startDate)
      start.setDate(start.getDate() - 1 - deliveryShipDays.value)
      queryStartDate = dateStr(start)
      const end = parseDate(form.endDate)
      end.setDate(end.getDate() + deliveryShipDays.value)
      queryEndDate = dateStr(end)
    } else if (pickupMethod.value === 'SELF') {
      const start = parseDate(form.startDate)
      start.setDate(start.getDate() - 1)
      queryStartDate = dateStr(start)
    }
    const res = await getAvailableEquipment({
      startDate: queryStartDate,
      endDate: queryEndDate
    })
    equipment.value = res.data || []
    totalCount.value = equipment.value.reduce((s, c) => s + (c.count || 0), 0)
    searched.value = true
    updateTimeline()
    if (equipment.value.length && promoterCode.value) {
      const first = equipment.value[0]
      const cat = categoryMap.value[first.name]
      if (cat?.id) {
        try {
          const priceRes = await calcPrice(cat.id, rentalDays.value || 7, promoterCode.value)
          markupRate.value = resolveWechatMarkupRate(priceRes.data, promoterCode.value)
        } catch {}
      }
    } else if (equipment.value.length) {
      markupRate.value = DEFAULT_WECHAT_MARKUP
    }
    calcEquipmentPrices()
  } catch {
    equipment.value = []
    totalCount.value = 0
    searched.value = true
  } finally {
    loading.value = false
  }
}

async function handleDeliveryQuery() {
  if (!deliveryForm.city) {
    ElMessage.warning('请选择城市')
    return
  }
  searched.value = false
  equipment.value = []
  selectedCategory.value = ''
  selectedEquipment.value = null
  depositPlatformId.value = null
  depositType.value = ''
  timeline.value = null
  deliveryLoading.value = true
  deliveryResult.value = null
  try {
    const res = await queryDelivery({
      srcProvince: '广东省',
      srcCity: '广州市',
      destProvince: deliveryForm.province,
      destCity: cityList.value.find(c => c.city_name.replace(/市$/, '') === deliveryForm.city)?.city_name || deliveryForm.city,
      weight: 1
    })
    const products = res.data?.products || []
    const sf = products.find(p => p.businessType === '2')
    let product
    if (sf) {
      product = sf
    } else if (products.length > 0) {
      product = products[0]
    }
    if (product) {
      const times = (product.deliverTime || '').split(',')
      const pickup = times[0]?.trim() || ''
      const deliver = times[1]?.trim() || times[0]?.trim() || ''
      const pickupDate = pickup ? parseDate(pickup.slice(0, 10)) : null
      const deliverDate = deliver && deliver.indexOf('null') === -1 ? parseDate(deliver.slice(0, 10)) : null
      let shipDays = 0
      if (deliverDate) {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        shipDays = daysBetween(today, deliverDate)
      }
      const deliverLabel = shipDays <= 0 ? '当天' : shipDays + '天'
      deliveryShipDays.value = shipDays
      deliveryResult.value = {
        desc: product.businessTypeDesc || '顺丰标快',
        fee: product.fee || '?',
        deliver: deliverLabel
      }
      updateTimeline()
      handleSearchEquipment()
    } else {
      deliveryResult.value = { error: '暂未查询到该地址的时效信息' }
      timeline.value = null
    }
  } catch {
    deliveryResult.value = { error: '查询失败，请稍后重试' }
    timeline.value = null
  } finally {
    deliveryLoading.value = false
  }
}

const previewUrl = ref('')
const previewVisible = ref(false)

function openPreview(url) {
  previewUrl.value = url
  previewVisible.value = true
  document.body.style.overflow = 'hidden'
}

function closePreview() {
  previewVisible.value = false
  previewUrl.value = ''
  document.body.style.overflow = ''
}
</script>

<style scoped>
.wechat-check {
  max-width: 900px;
  margin: 40px auto;
  padding: 0 20px;
}

.header {
  text-align: center;
  margin-bottom: 24px;
}
.header-logo-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.header h1 {
  margin: 0;
  font-size: 24px;
  background: linear-gradient(135deg, #93c5fd 0%, #3b82f6 50%, #2563eb 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  animation: headerShimmer 4s linear infinite;
}
@keyframes headerShimmer {
  0% { background-position: -200% center; }
  100% { background-position: 200% center; }
}
.subtitle { color: #909399; margin: 0; }
.promoter-input-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}
.promoter-input-label { color: #606266; font-size: 13px; white-space: nowrap; }
.promoter-bind-banner {
  margin-top: 10px;
  padding: 10px 14px;
  background: #f0f9eb;
  border: 1px solid #b7eb8f;
  border-radius: 8px;
  color: #389e0d;
  font-size: 13px;
  text-align: center;
}
.fade-enter-active, .fade-leave-active { transition: opacity .3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.search-card,
.result-card,
.summary-card { margin-bottom: 20px; }

.step-bar {
  margin-bottom: 20px;
  font-size: 13px;
}
.step-bar :deep(.el-step__title) { font-size: 13px; }
.step-bar :deep(.el-step.is-simple:not(:last-of-type) .el-step__arrow) { display: none; }

.result-summary {
  margin-bottom: 16px;
  font-size: 14px;
  color: #606266;
}
.empty-result {
  text-align: center;
  padding: 32px 0;
  color: #909399;
}
.empty-icon { display: block; font-size: 36px; margin-bottom: 8px; }

.skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.skeleton-card {
  height: 58px;
  border-radius: 10px;
  background: #f5f7fa;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 18px;
  animation: skeleton-pulse 1.5s ease-in-out infinite;
}
.skeleton-line {
  height: 14px;
  border-radius: 4px;
  background: #e4e7ed;
}
.w60 { width: 60%; }
.w30 { width: 30%; }
@keyframes skeleton-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: .5; }
}
.card-fade-enter-active { transition: background-color .3s ease, border-color .3s ease, color .3s ease, box-shadow .3s ease, transform .3s ease; }
.card-fade-enter-from { opacity: 0; transform: translateY(10px); }
.card-fade-move { transition: transform .3s ease; }

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
  color: #303133;
}

.delivery-result {
  margin-top: 12px;
  padding: 12px 16px;
  background: #f5f7fa;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1.8;
}
.delivery-item .label { color: #909399; }
.delivery-error { color: #e6a23c; }

.timeline-v {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding-left: 12px;
}
.tl-item {
  display: flex;
  gap: 14px;
  padding-bottom: 20px;
  position: relative;
}
.tl-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 5px;
  top: 14px;
  bottom: 0;
  width: 2px;
  background: #e4e7ed;
}
.tl-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #c0c4cc;
  flex-shrink: 0;
  margin-top: 2px;
  z-index: 1;
}
.tl-dot-primary {
  width: 14px;
  height: 14px;
  background: #409eff;
  box-shadow: 0 0 0 3px rgba(64,158,255,.2);
}
.tl-body { flex: 1; }
.tl-body .tl-label { font-size: 12px; color: #909399; margin-bottom: 2px; }
.tl-body .tl-value { font-size: 15px; font-weight: 600; color: #303133; }

.deposit-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.deposit-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color .2s, border-color .2s, color .2s, box-shadow .2s, transform .2s;
  background: #fff;
  position: relative;
}
.deposit-card:hover { border-color: #409eff; }
.deposit-card.active {
  border-color: #409eff;
  background: #ecf5ff;
}

.deposit-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #f5f7fa;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}
.deposit-img {
  width: 22px;
  height: 22px;
  display: block;
}
.deposit-card.active .deposit-icon {
  background: #d9ecff;
}

.deposit-info { flex: 1; }
.deposit-name { font-size: 14px; font-weight: 600; color: #303133; }
.deposit-desc { font-size: 12px; color: #909399; margin-top: 2px; }

.deposit-check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #409eff;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}
.pop-in-enter-active { animation: pop-in .25s ease; }
@keyframes pop-in {
  0% { transform: scale(0); opacity: 0; }
  60% { transform: scale(1.2); }
  100% { transform: scale(1); opacity: 1; }
}

.info-content {
  font-size: 14px;
  line-height: 2;
  color: #303133;
}
.info-content p { margin: 0; }

:deep(.el-divider) { margin: 16px 0; }

.rental-fee {
  font-size: 16px;
  font-weight: 600;
  color: #e6a23c;
  padding: 8px 0;
}

.delivery-list {
  font-size: 14px;
  line-height: 2.2;
  color: #303133;
}
.delivery-list p { margin: 0; }

.info-collapse {
  margin-bottom: 20px;
  border: none;
}
.info-collapse :deep(.el-collapse-item__header) {
  font-size: 14px;
  font-weight: 600;
  padding-left: 4px;
}
.info-collapse :deep(.el-collapse-item__content) {
  font-size: 13px;
  line-height: 1.8;
  color: #606266;
  padding-bottom: 8px;
}

.equipment-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.equipment-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  border: 1.5px solid #ebeef5;
  border-radius: 10px;
  cursor: pointer;
  transition: background-color .25s ease, border-color .25s ease, color .25s ease, box-shadow .25s ease, transform .25s ease;
  background: #fff;
}
.equipment-card:hover { border-color: #a6c8ff; box-shadow: 0 2px 8px rgba(64,158,255,.1); }
.equipment-card.selected {
  border-color: #409eff;
  background: #ecf5ff;
  box-shadow: 0 2px 12px rgba(64,158,255,.18);
}
.equipment-card.selected .card-name { color: #409eff; }

.card-left { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.card-name { font-size: 15px; font-weight: 600; color: #303133; transition: color .2s; }
.card-price-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.card-price { font-size: 20px; color: #f56c6c; font-weight: 700; line-height: 1.2; }
.card-unit { font-size: 12px; color: #999; font-weight: 400; margin-left: 2px; }
.card-extras { display: flex; gap: 8px; align-items: center; }
.card-extra-label { font-size: 12px; color: #909399; background: #f5f7fa; padding: 1px 6px; border-radius: 4px; white-space: nowrap; }
.card-thumb {
  width: 72px;
  height: 72px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid #f0f0f0;
}
.card-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.card-action { display: flex; align-items: center; gap: 10px; }

.card-stock {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: #909399;
  white-space: nowrap;
}
.stock-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #67c23a;
  flex-shrink: 0;
}
.out-stock .stock-dot { background: #f56c6c; }

.footer {
  text-align: center;
  margin-top: 40px;
  color: #c0c4cc;
  font-size: 13px;
}

@media (max-width: 640px) {
  .wechat-check {
    margin: 12px auto;
    padding: 0 10px;
  }
  .header h1 { font-size: 17px; }
  .header { margin-bottom: 16px; }

  :deep(.el-form-item) {
    display: block;
    width: 100%;
    margin-right: 0 !important;
    margin-bottom: 8px;
  }
  :deep(.el-form-item__label) {
    display: block;
    text-align: left;
    padding-bottom: 4px;
  }
  :deep(.el-form-item__content) { width: 100%; }
  :deep(.el-date-editor) { width: 100% !important; }
  :deep(.el-select) { width: 100% !important; }
  :deep(.el-button--primary) { width: 100%; }
  :deep(.el-radio.is-bordered) {
    width: 100%;
    margin-right: 0 !important;
    margin-bottom: 8px;
    height: auto;
    padding: 10px 16px;
  }
  :deep(.el-radio__label) {
    white-space: normal;
    line-height: 1.4;
  }

  .deposit-card { padding: 12px; }
  .deposit-name { font-size: 13px; }
  .deposit-desc { font-size: 11px; }

  .delivery-result { padding: 10px 12px; }

  .equipment-card { padding: 10px 12px; gap: 8px; }
  .card-name { font-size: 14px; }
  .card-price { font-size: 17px; }
  .card-price-row { gap: 6px; }
  .card-extra-label { font-size: 11px; }
  .card-thumb { width: 56px; height: 56px; }

  .info-collapse :deep(.el-collapse-item__header) {
    font-size: 13px;
  }
  .step-bar :deep(.el-step__title) { font-size: 12px; }
  :deep(.el-input__wrapper) { width: 100%; }
  :deep(.el-input) { width: 100% !important; }
}

.preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0,0,0,.85);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: zoom-out;
}
.preview-overlay img {
  max-width: 95vw;
  max-height: 95vh;
  border-radius: 4px;
  display: block;
}
.preview-close-btn {
  position: fixed;
  top: 20px;
  right: 24px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: rgba(255,255,255,.15);
  color: #fff;
  font-size: 22px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  transition: background .2s;
}
.preview-close-btn:hover {
  background: rgba(255,255,255,.3);
}
</style>
