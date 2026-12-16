<template>
  <PageFrame class="core-operation-page xianyu-order-workbench">
    <PageHeader title="闲鱼订单" description="查询闲鱼订单状态、客户、物流与商品快照。" mobile-compact />
    <el-form :model="queryForm" inline>
      <FilterBar
        v-model:mobile-expanded="xianyuFiltersExpanded"
        mobile-density="compact"
        :active-filter-count="xianyuActiveFilterCount"
        :loading="loading"
        apply-label="查询"
        @apply="handleSearch"
        @reset="handleReset"
      >
        <template #primary>
          <el-form-item label="订单状态">
            <el-select v-model="queryForm.orderStatus" placeholder="全部" clearable style="width:140px">
              <el-option label="待付款" :value="11" />
              <el-option label="待发货" :value="12" />
              <el-option label="已发货" :value="21" />
              <el-option label="已完成" :value="22" />
              <el-option label="已退款" :value="23" />
              <el-option label="已关闭" :value="24" />
            </el-select>
          </el-form-item>
        </template>
        <template #advanced>
          <el-form-item data-filter-span="full" label="更新时间">
            <el-date-picker
              v-model="updateTimeRange"
              type="datetimerange"
              range-separator="至"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              value-format="x"
              style="width:360px"
            />
          </el-form-item>
        </template>
      </FilterBar>
    </el-form>

    <DataSurface body-mode="inset" title="闲鱼订单台账" label="闲鱼订单台账">
      <TableSkeleton :loading="loading" :rows="8">
        <el-table :data="orderList" border stripe style="width:100%">
        <el-table-column prop="orderNo" label="订单号" width="200" />
        <el-table-column prop="orderStatus" label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="statusType(row.orderStatus)" size="small">{{ statusLabel(row.orderStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="totalAmount" label="金额" width="110">
          <template #default="{ row }">¥{{ (row.totalAmount / 100).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="buyerNick" label="顾客名称" width="130" />
        <el-table-column prop="sellerName" label="卖家名称" width="130" />
        <el-table-column prop="receiverName" label="收货人" width="100" />
        <el-table-column prop="receiverMobile" label="手机号" width="120" />
        <el-table-column prop="waybillNo" label="快递单号" width="160" />
        <el-table-column prop="expressName" label="快递公司" width="120" />
        <el-table-column label="商品信息" min-width="200">
          <template #default="{ row }">
            <div class="goods-info" v-if="row.goods">
              <el-tooltip :content="row.goods.title" placement="top" show-after="500" :enterable="false">
                <span class="goods-title">{{ row.goods.title }}</span>
              </el-tooltip>
              <div class="goods-meta" v-if="row.goods.skuText">
                <span class="sku-text">{{ row.goods.skuText }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="160">
          <template #default="{ row }">{{ formatTime(row.orderTime) }}</template>
        </el-table-column>
      </el-table>

      </TableSkeleton>
    </DataSurface>
    <PaginationBar
      v-model:current-page="currentPage"
      v-model:page-size="pageSize"
      :total="total"
      :page-sizes="[20, 50, 100]"
      desktop-layout="total, sizes, prev, pager, next"
      background
      @current-change="handlePageChange"
      @size-change="handleSizeChange"
    />
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { queryXianyuOrderList } from '@/api/xianyu'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const loading = ref(true)
const orderList = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(20)
const updateTimeRange = ref(null)
const xianyuFiltersExpanded = ref(false)

const queryForm = reactive({
  orderStatus: undefined,
  pageNo: 1,
  pageSize: 20
})
let listRequestSeq = 0
const xianyuActiveFilterCount = computed(() => (updateTimeRange.value?.length === 2 ? 1 : 0))

const fetchList = async () => {
  const requestSeq = ++listRequestSeq
  loading.value = true
  const params = { ...queryForm }
  const range = Array.isArray(updateTimeRange.value) ? [...updateTimeRange.value] : null
  if (range?.length === 2) {
    params.updateTime = range.map(t => Math.floor(Number(t) / 1000))
  }
  try {
    const res = await queryXianyuOrderList(params)
    if (requestSeq !== listRequestSeq) return
    if (res.data?.code === 0) {
      const d = res.data.data || {}
      orderList.value = Array.isArray(d.list) ? d.list : []
      total.value = Number(d.count) || 0
      currentPage.value = Number(d.pageNo) || params.pageNo
      const responseSize = Number(d.pageSize)
      if (responseSize > 0) {
        pageSize.value = responseSize
        queryForm.pageSize = responseSize
      }
    } else {
      ElMessage.warning(res.data?.msg || '查询失败')
      orderList.value = []
      total.value = 0
    }
  } catch {
    if (requestSeq !== listRequestSeq) return
    orderList.value = []
    total.value = 0
  } finally {
    if (requestSeq === listRequestSeq) loading.value = false
  }
}

const handleSearch = () => {
  queryForm.pageNo = 1
  currentPage.value = 1
  fetchList()
}

const handleReset = () => {
  queryForm.orderStatus = undefined
  updateTimeRange.value = null
  handleSearch()
}

const handlePageChange = (page) => {
  queryForm.pageNo = page
  currentPage.value = page
  fetchList()
}

const handleSizeChange = (size) => {
  queryForm.pageSize = size
  pageSize.value = size
  handleSearch()
}

const statusLabel = (s) => {
  const map = { 11: '待付款', 12: '待发货', 21: '已发货', 22: '已完成', 23: '已退款', 24: '已关闭' }
  return map[s] || s
}

const statusType = (s) => {
  const map = { 11: 'warning', 12: 'info', 21: 'primary', 22: 'success', 23: 'danger', 24: 'info' }
  return map[s] || ''
}

const formatTime = (ts) => {
  if (!ts) return ''
  return new Date(ts * 1000).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

onMounted(fetchList)
</script>

<style scoped>
.goods-title {
  display: inline-block;
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.goods-meta { margin-top: 2px; }
.sku-text { font-size: 12px; color: #999; }

</style>
