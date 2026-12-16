<template>
  <el-dialog v-model="queryVisible" title="时效价格查询" width="520px" class="workbench-sheet delivery-query-sheet workbench-sheet--standard" destroy-on-close>
    <el-form :model="form" label-width="80px">
      <el-divider content-position="left">寄件地址</el-divider>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="省">
            <el-select v-model="form.srcProvId" filterable remote reserve-keyword
              :remote-method="(kw) => searchProvince(kw, 'src')" placeholder="搜索或选择省份" style="width:100%"
              @change="(id) => provChange(id, 'src')">
              <el-option v-for="p in srcProvinces" :key="p.prov_id" :label="p.prov_name" :value="p.prov_id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="市">
            <el-select v-model="form.srcCityId" filterable remote reserve-keyword
              :remote-method="(kw) => searchCity(kw, 'src')" placeholder="先选省份" style="width:100%"
              :disabled="!form.srcProvId">
              <el-option v-for="c in srcCities" :key="c.city_id" :label="c.city_name" :value="c.city_id" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-divider content-position="left">收件地址</el-divider>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="省">
            <el-select v-model="form.destProvId" filterable remote reserve-keyword
              :remote-method="(kw) => searchProvince(kw, 'dest')" placeholder="搜索或选择省份" style="width:100%"
              @change="(id) => provChange(id, 'dest')">
              <el-option v-for="p in destProvinces" :key="p.prov_id" :label="p.prov_name" :value="p.prov_id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="市">
            <el-select v-model="form.destCityId" filterable remote reserve-keyword
              :remote-method="(kw) => searchCity(kw, 'dest')" placeholder="先选省份" style="width:100%"
              :disabled="!form.destProvId">
              <el-option v-for="c in destCities" :key="c.city_id" :label="c.city_name" :value="c.city_id" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="重量(kg)">
            <el-input-number v-model="form.weight" :min="1" :max="100" style="width:100%" />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="queryVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleQuery">查询</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="resultVisible" title="时效价格查询结果" width="470px" class="workbench-sheet delivery-result-sheet workbench-sheet--compact">
    <div v-if="loading" style="text-align:center;padding:40px">查询中...</div>
    <el-table v-else-if="result.length" :data="result" border stripe size="small">
      <el-table-column prop="businessTypeDesc" label="产品类型" />
      <el-table-column label="承诺时效" width="180">
        <template #default="{ row }">
          <div style="text-align:center;line-height:1.6">
            <div>{{ formatTime(row.deliverTime, 0) }}</div>
            <div style="color:#999">～</div>
            <div>{{ formatTime(row.deliverTime, 1) }}</div>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="fee" label="费用" width="80" align="center">
        <template #default="{ row }">{{ row.fee != null ? '¥' + row.fee : '-' }}</template>
      </el-table-column>
    </el-table>
    <div v-else style="text-align:center;padding:40px;color:#999">暂无数据</div>
  </el-dialog>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { queryDeliveryTimeAndPrice } from '@/api/logistics'
import request from '@/utils/request'

const queryVisible = ref(false)
const resultVisible = ref(false)
const loading = ref(false)
const result = ref([])

const form = reactive({
  srcProvId: null, srcCityId: null, srcProvName: '', srcCityName: '',
  destProvId: null, destCityId: null, destProvName: '', destCityName: '',
  weight: 1
})

const srcProvinces = ref([])
const srcCities = ref([])
const destProvinces = ref([])
const destCities = ref([])

const formatTime = (t, idx) => t?.split(',')[idx]?.trim() || '-'

const searchProvince = async (kw, side) => {
  const res = await request.get('/api/public/provinces', { params: { keyword: kw || undefined } })
  if (side === 'src') srcProvinces.value = res.data || []
  else destProvinces.value = res.data || []
}

const searchCity = async (kw, side) => {
  const provId = side === 'src' ? form.srcProvId : form.destProvId
  if (!provId) return
  const res = await request.get('/api/public/cities', { params: { provId, keyword: kw || undefined } })
  if (side === 'src') srcCities.value = res.data || []
  else destCities.value = res.data || []
}

const provChange = async (id, side) => {
  if (side === 'src') {
    form.srcCityId = null
    srcCities.value = []
    const p = srcProvinces.value.find(x => x.prov_id === id)
    form.srcProvName = p?.prov_name || ''
    if (id) searchCity('', 'src')
  } else {
    form.destCityId = null
    destCities.value = []
    const p = destProvinces.value.find(x => x.prov_id === id)
    form.destProvName = p?.prov_name || ''
    if (id) searchCity('', 'dest')
  }
}

const open = () => {
  form.srcProvId = 440000; form.srcCityId = 440100
  form.destProvId = null; form.destCityId = null
  form.srcProvName = '广东省'; form.srcCityName = '广州市'
  form.destProvName = ''; form.destCityName = ''
  form.weight = 1
  result.value = []
  srcProvinces.value = []; srcCities.value = []
  destProvinces.value = []; destCities.value = []
  // 加载默认省份列表
  searchProvince('', 'src')
  searchProvince('', 'dest')
  // 加载默认城市（广东省 → 广州市）
  searchCity('', 'src')
  queryVisible.value = true
}

const handleQuery = async () => {
  if (!form.destProvId || !form.destCityId) {
    ElMessage.warning('请选择收件地址的省、市')
    return
  }
  // 找城市名称
  const destCity = destCities.value.find(c => c.city_id === form.destCityId)
  form.destCityName = destCity?.city_name || ''
  const srcCity = srcCities.value.find(c => c.city_id === form.srcCityId)
  form.srcCityName = srcCity?.city_name || ''

  loading.value = true
  try {
    const res = await queryDeliveryTimeAndPrice({
      destProvince: form.destProvName, destCity: form.destCityName,
      srcProvince: form.srcProvName, srcCity: form.srcCityName,
      weight: form.weight, sandbox: false
    })
    if (res.data?.success) {
      result.value = res.data.products ?? []
      queryVisible.value = false
      resultVisible.value = true
    } else {
      ElMessage.error(res.data?.message || '查询失败')
    }
  } catch (e) {
    ElMessage.error(e.message || '查询失败')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>
