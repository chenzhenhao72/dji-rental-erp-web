<template>
  <el-dialog
    v-model="visible"
    title="已取消订单删除历史"
    width="min(1380px, 94vw)"
    class="workbench-sheet cleanup-history-sheet cleanup-history-dialog workbench-sheet--wide"
    destroy-on-close
  >
    <el-alert
      title="这里只记录首次部署和定时任务自动逻辑删除的已取消订单；手工删除不会出现在此处。"
      type="info"
      :closable="false"
      show-icon
      class="history-tip"
    />

    <div class="history-filters">
      <el-input
        v-model="keyword"
        clearable
        placeholder="订单号 / 设备 SN / 设备名称 / 客户"
        @keyup.enter="handleSearch"
      />
      <el-date-picker
        v-model="deletedRange"
        type="daterange"
        range-separator="至"
        start-placeholder="删除开始日期"
        end-placeholder="删除结束日期"
        value-format="YYYY-MM-DD"
        style="width: 100%"
      />
      <el-button type="primary" @click="handleSearch">查询</el-button>
      <el-button @click="handleReset">重置</el-button>
    </div>

    <el-table :data="records" border stripe v-loading="loading" max-height="510">
      <el-table-column prop="orderNo" label="订单号" width="190" show-overflow-tooltip />
      <el-table-column label="设备" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">
          <div class="device-cell">
            <strong>{{ row.equipmentName || '待绑定设备' }}</strong>
            <small>SN：{{ row.equipmentSn || '未绑定' }}</small>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="customerName" label="客户" width="100" show-overflow-tooltip />
      <el-table-column label="租期" width="220">
        <template #default="{ row }">
          {{ row.startDate || '-' }} 至 {{ row.endDate || '-' }}
          <small v-if="row.rentalDays">（{{ row.rentalDays }}天）</small>
        </template>
      </el-table-column>
      <el-table-column label="清理类型" width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="row.cleanupType === 'FIRST_DEPLOY' ? 'warning' : 'info'" size="small">
            {{ cleanupTypeText(row.cleanupType) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="取消时间" width="170" align="center">
        <template #default="{ row }">{{ formatTime(row.cancelledAt) }}</template>
      </el-table-column>
      <el-table-column label="删除时间" width="170" align="center">
        <template #default="{ row }">{{ formatTime(row.deletedAt) }}</template>
      </el-table-column>
      <el-table-column prop="taskBatch" label="任务批次" width="210" show-overflow-tooltip />
    </el-table>

    <PaginationBar
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[10, 20, 50, 100]"
      desktop-layout="total, sizes, prev, pager, next"
      class="history-pagination"
      @size-change="loadData"
      @current-change="loadData"
    />

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getOrderCleanupHistoryPage } from '@/api/order'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const visible = ref(false)
const loading = ref(false)
const records = ref([])
const keyword = ref('')
const deletedRange = ref([])
const pagination = reactive({ current: 1, size: 20, total: 0 })

const cleanupTypeText = (type) => type === 'FIRST_DEPLOY' ? '首次部署清理' : '定时任务'
const formatTime = (value) => value ? String(value).replace('T', ' ') : '-'

const loadData = async () => {
  loading.value = true
  try {
    const res = await getOrderCleanupHistoryPage({
      current: pagination.current,
      size: pagination.size,
      keyword: keyword.value.trim() || undefined,
      deletedStart: deletedRange.value?.[0] || undefined,
      deletedEnd: deletedRange.value?.[1] || undefined
    })
    records.value = res.data?.records || []
    pagination.total = Number(res.data?.total || 0)
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '删除历史加载失败')
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pagination.current = 1
  loadData()
}

const handleReset = () => {
  keyword.value = ''
  deletedRange.value = []
  pagination.current = 1
  loadData()
}

const open = () => {
  visible.value = true
  pagination.current = 1
  loadData()
}

defineExpose({ open })
</script>

<style scoped>
.history-tip { margin-bottom: 16px; }
.history-filters {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) 330px auto auto;
  gap: 10px;
  align-items: center;
  margin-bottom: 16px;
}
.device-cell { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.device-cell strong { color: var(--text-1); overflow: hidden; text-overflow: ellipsis; }
.device-cell small { color: var(--text-3); overflow: hidden; text-overflow: ellipsis; }
.history-pagination { margin-top: 16px; justify-content: flex-end; }

@media (max-width: 900px) {
  .history-filters { grid-template-columns: 1fr; }
  .history-filters :deep(.el-date-editor) { width: 100%; }
}
</style>
