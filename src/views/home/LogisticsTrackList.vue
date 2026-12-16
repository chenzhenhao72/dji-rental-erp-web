<template>
  <PageFrame class="core-operation-page track-workbench">
    <PageHeader title="物流轨迹管理" description="轨迹详情查询与本地轨迹记录保持为两个独立工作面。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'logistics-track:create'">
            <el-icon><Plus /></el-icon>新增轨迹
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <DataSurface title="轨迹详情查询" body-mode="inset" label="按快递单号查询轨迹详情">
      <FilterBar
        mobile-density="compact"
        apply-label="查询轨迹"
        @apply="handleSearch"
        @reset="handleReset"
      >
        <template #primary>
          <el-input
            v-model="searchKeyword"
            placeholder="输入快递单号查询"
            class="filter-keyword"
            clearable
            @keyup.enter="handleSearch"
            @clear="handleReset"
          />
        </template>
      </FilterBar>

      <div v-if="trackList.length > 0" class="track-timeline">
      <div class="timeline-header">
        <span class="tracking-no">{{ queriedTrackingNo }}</span>
        <span class="track-count">{{ trackList.length }} 条记录</span>
      </div>
      <el-timeline>
        <el-timeline-item
          v-for="(item, index) in trackList"
          :key="index"
          :timestamp="item.scanTime"
          placement="top"
          :color="getStatusColor(item.statusCode)"
        >
          <div class="track-card">
            <div class="track-status" :style="{ color: getStatusColor(item.statusCode) }">
              {{ item.statusText }}
            </div>
            <div class="track-location" v-if="item.location">{{ item.location }}</div>
            <div class="track-desc" v-if="item.description">{{ item.description }}</div>
            <div class="track-source" v-if="item.localRecord">
              <el-tag size="small" type="info">本地记录</el-tag>
            </div>
          </div>
        </el-timeline-item>
      </el-timeline>
      </div>
      <el-empty v-else-if="searched" description="暂无轨迹记录" />
      <div v-else class="query-idle">输入单号后查询，结果不会改变下方本地记录分页。</div>
    </DataSurface>

    <DataSurface
      body-mode="inset"
      title="本地轨迹记录"
      label="本地轨迹记录台账"
      :data-contract-fields="localTrackFieldDescriptors.map(item => item.id).join(',')"
      :data-contract-actions="localTrackActionDescriptors.map(item => item.id).join(',')"
    >
      <TableSkeleton :loading="loading" :rows="8">
        <RecordCardList
          v-if="isMobile"
          :records="tableData"
          :fields="localTrackFieldDescriptors"
          :actions="permittedTrackActions"
          material="solid"
          label="本地轨迹记录卡片"
          @action="runTrackAction"
        >
          <template #header="{ row }">
            <div class="record-heading">
              <strong>{{ row.trackingNo }}</strong>
              <div class="record-badges">
                <StatusBadge :label="row.statusText" :tone="statusTone(row.statusCode)" />
                <StatusBadge :label="row.localRecord === false ? '官方轨迹' : '本地记录'" tone="neutral" />
              </div>
            </div>
          </template>
        </RecordCardList>

        <el-table v-else :data="tableData" border stripe size="small">
      <el-table-column prop="trackingNo" label="快递单号" width="180" />
      <el-table-column prop="companyName" label="快递公司" width="120" />
      <el-table-column prop="scanTime" label="扫描时间" width="160" />
      <el-table-column prop="statusText" label="状态" width="120" align="center">
        <template #default="{ row }">
          <span :style="{ color: getStatusColor(row.statusCode) }">{{ row.statusText }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="location" label="地点" min-width="150" show-overflow-tooltip />
      <el-table-column prop="description" label="描述" min-width="200" show-overflow-tooltip />
      <el-table-column label="来源" width="90" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.localRecord" size="small" type="info">本地</el-tag>
          <el-tag v-else size="small" type="success">官方</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" align="center">
        <template #default="{ row }">
          <el-button type="danger" link size="small" @click="handleDelete(row)" v-permission="'logistics-track:delete'">删除</el-button>
        </template>
      </el-table-column>
        </el-table>
      </TableSkeleton>
    </DataSurface>
    <PaginationBar
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[10, 20, 50]"
      desktop-layout="total, sizes, prev, pager, next"
      @size-change="loadData"
      @current-change="loadData"
    />

    <!-- 新增弹窗 -->
    <el-dialog v-model="dialogVisible" title="新增物流轨迹" width="500px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form ref="formRef" :model="form" label-width="100px">
        <el-form-item label="快递单号" prop="trackingNo" :rules="[{ required: true, message: '请输入快递单号' }]">
          <el-input v-model="form.trackingNo" placeholder="请输入快递单号" />
        </el-form-item>
        <el-form-item label="快递公司" prop="companyCode">
          <el-select v-model="form.companyCode" placeholder="选择快递公司" style="width: 100%;">
            <el-option label="顺丰速运" value="SF" />
            <el-option label="京东物流" value="JD" />
            <el-option label="中通快递" value="ZTO" />
            <el-option label="圆通速递" value="YTO" />
            <el-option label="韵达快递" value="YD" />
          </el-select>
        </el-form-item>
        <el-form-item label="扫描时间" prop="scanTime">
          <el-date-picker v-model="form.scanTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择时间" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" placeholder="选择状态" style="width: 100%;">
            <el-option label="已揽收" value="COLLECTED" />
            <el-option label="运输中" value="IN_TRANSIT" />
            <el-option label="派送中" value="DELIVERING" />
            <el-option label="已签收" value="SIGNED" />
            <el-option label="异常" value="EXCEPTION" />
          </el-select>
        </el-form-item>
        <el-form-item label="地点" prop="location">
          <el-input v-model="form.location" placeholder="请输入地点" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getLocalLogisticsTrack, listLocalLogisticsTrack, addLogisticsTrack, deleteLogisticsTrack } from '@/api/logisticsTrack'
import TableSkeleton from '@/components/TableSkeleton.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useUserStore } from '@/store/user'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import RecordCardList from '@/components/ui/RecordCardList.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import { localTrackFieldDescriptors, localTrackActionDescriptors, hasDescriptorPermission } from '@/config/coreOperations'

const { isMobile } = useBreakpoint()
const userStore = useUserStore()
const permittedTrackActions = computed(() => localTrackActionDescriptors.filter(action => hasDescriptorPermission(action, userStore.permissions)))

const searchKeyword = ref('')
const queriedTrackingNo = ref('')
const searched = ref(false)
const trackList = ref([])
const tableData = ref([])
let trackQuerySeq = 0
let listRequestSeq = 0
const loading = ref(true)
const dialogVisible = ref(false)
const formRef = ref(null)

const pagination = reactive({ current: 1, size: 10, total: 0 })

const form = reactive({
  trackingNo: '',
  companyCode: '',
  scanTime: '',
  status: '',
  location: '',
  description: ''
})

const companyMap = { SF: '顺丰速运', JD: '京东物流', ZTO: '中通快递', YTO: '圆通速递', YD: '韵达快递' }
const statusMap = {
  COLLECTED: '已揽收', IN_TRANSIT: '运输中',
  DELIVERING: '派送中', SIGNED: '已签收', EXCEPTION: '异常'
}

const getStatusColor = (code) => {
  const colors = { COLLECTED: 'var(--workbench-primary)', IN_TRANSIT: 'var(--workbench-warning)', DELIVERING: 'var(--workbench-warning)', SIGNED: 'var(--workbench-success)', EXCEPTION: 'var(--workbench-danger)' }
  return colors[code] || 'var(--workbench-text-muted)'
}
const statusTone = code => code === 'SIGNED' ? 'success' : code === 'EXCEPTION' ? 'danger' : ['IN_TRANSIT', 'DELIVERING'].includes(code) ? 'warning' : 'neutral'
const runTrackAction = (action, row) => {
  if (action.id === 'delete') handleDelete(row)
}

const handleSearch = async () => {
  const trackingNo = searchKeyword.value.trim()
  if (!trackingNo) {
    ElMessage.warning('请输入快递单号')
    return
  }
  const requestSeq = ++trackQuerySeq
  try {
    const res = await getLocalLogisticsTrack(trackingNo)
    if (requestSeq !== trackQuerySeq) return
    const records = Array.isArray(res.data) ? res.data : []
    trackList.value = records.map(item => ({
      ...item,
      statusText: item.statusText || statusMap[item.statusCode] || item.statusCode,
      localRecord: item.localRecord !== false
    }))
    queriedTrackingNo.value = trackingNo
    searched.value = true
  } catch (e) {
    if (requestSeq !== trackQuerySeq) return
    trackList.value = []
    queriedTrackingNo.value = trackingNo
    searched.value = true
  }
}

const handleReset = () => {
  trackQuerySeq++
  searchKeyword.value = ''
  queriedTrackingNo.value = ''
  trackList.value = []
  searched.value = false
}

const loadData = async () => {
  const requestSeq = ++listRequestSeq
  const current = pagination.current
  const size = pagination.size
  loading.value = true
  try {
    const res = await listLocalLogisticsTrack(current, size)
    if (requestSeq !== listRequestSeq) return
    const data = res.data || {}
    const records = Array.isArray(data.records) ? data.records : []
    tableData.value = records.map(item => ({
      ...item,
      statusText: item.statusText || statusMap[item.statusCode] || item.statusCode,
      companyName: item.companyName || companyMap[item.companyCode] || item.companyCode
    }))
    pagination.total = Number(data.total) || 0
  } catch {
    if (requestSeq !== listRequestSeq) return
    tableData.value = []
    pagination.total = 0
  } finally {
    if (requestSeq === listRequestSeq) loading.value = false
  }
}

const handleAdd = () => {
  Object.assign(form, { trackingNo: searchKeyword.value || '', companyCode: '', scanTime: '', status: '', location: '', description: '' })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  try {
    await formRef.value.validate()
    const payload = { ...form }
    if (payload.scanTime) {
      payload.scanTime = payload.scanTime.replace('T', ' ').slice(0, 19)
    }
    await addLogisticsTrack(payload)
    ElMessage.success('添加成功')
    dialogVisible.value = false
    loadData()
    if (searchKeyword.value) handleSearch()
  } catch (e) {
    if (e !== false) ElMessage.error('添加失败')
  }
}

const handleDelete = (row) => {
  ElMessageBox.confirm('确认删除该轨迹记录？', '提示', { type: 'warning' })
    .then(async () => {
      await deleteLogisticsTrack(row.id)
      ElMessage.success('删除成功')
      loadData()
      if (searchKeyword.value) handleSearch()
    })
    .catch(() => {})
}

onMounted(() => { loadData() })
</script>

<style scoped>
.track-workbench { color: var(--workbench-text); }
.filter-keyword { width: min(100%, 320px); }
.track-timeline { padding: 18px; }
.timeline-header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
.tracking-no { min-width: 0; overflow-wrap: anywhere; font-weight: 700; font-size: 15px; color: var(--workbench-text); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.track-count { font-size: 12px; color: var(--workbench-text-muted); }
.track-card { padding: 10px 0 14px; border-bottom: 1px solid var(--workbench-divider); font-size: 13px; }
.track-status { font-weight: 700; font-size: 14px; margin-bottom: 4px; }
.track-location { color: var(--workbench-text); margin-bottom: 2px; }
.track-desc { color: var(--workbench-text-muted); font-size: 12px; overflow-wrap: anywhere; }
.track-source { margin-top: 6px; }
.query-idle { padding: 28px 18px; color: var(--workbench-text-muted); text-align: center; }
.record-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.record-heading strong { min-width: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.record-badges { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
@media (max-width: 767px) { .track-timeline { padding: 14px; } }
</style>
