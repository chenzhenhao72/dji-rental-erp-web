<template>
  <PageFrame class="core-operation-page logistics-bills-workbench">
    <PageHeader title="物流账单" description="导入承运商账单，核对运单与租赁订单，并审计寄件成本回填。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button @click="refreshActive"><el-icon><Refresh /></el-icon>刷新</el-button>
          <el-button type="primary" @click="openImport" v-permission="'logistics-bill:import'">
            <el-icon><UploadFilled /></el-icon>导入账单
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <el-tabs v-model="activeTab" class="bill-tabs" @tab-change="handleTabChange">
      <el-tab-pane label="账单明细" name="items">
        <section class="summary-strip" aria-label="物流账单汇总">
          <div class="summary-strip__total">
            <span>账单总额</span>
            <strong>¥{{ money(summary.totalAmount) }}</strong>
          </div>
          <div class="summary-strip__metrics">
            <div><span>已回填</span><strong>{{ summary.applied || 0 }}</strong></div>
            <div><span>待绑定</span><strong>{{ summary.unmatched || 0 }}</strong></div>
            <div><span>冲突</span><strong>{{ summary.conflict || 0 }}</strong></div>
            <div><span>待核验</span><strong>{{ summary.manualReview || 0 }}</strong></div>
          </div>
        </section>

        <FilterBar
          class="bill-filter-bar bill-filter-bar--items"
          v-model:mobile-expanded="filtersExpanded"
          mobile-density="compact"
          :active-filter-count="activeFilterCount"
          :loading="loading"
          apply-label="查询"
          @apply="searchItems"
          @reset="resetFilters"
        >
          <template #primary>
            <div class="bill-filter-field bill-filter-field--waybill" data-bill-filter-field="waybill">
              <el-input v-model="filters.waybillNo" placeholder="完整运单号" clearable @keyup.enter="searchItems" />
            </div>
          </template>
          <template #advanced>
            <div class="bill-filter-field bill-filter-field--order" data-bill-filter-field="order">
              <el-input v-model="filters.orderNo" placeholder="租赁订单号" clearable @keyup.enter="searchItems" />
            </div>
            <div class="bill-filter-field bill-filter-field--carrier" data-bill-filter-field="carrier">
              <el-select v-model="filters.carrierCode" placeholder="承运商" clearable>
                <el-option label="顺丰速运" value="SF" />
              </el-select>
            </div>
            <div class="bill-filter-field bill-filter-field--source" data-bill-filter-field="source">
              <el-select v-model="filters.sourceType" placeholder="费用来源" clearable>
                <el-option label="顺丰App账单" value="SF_APP_BILL" />
                <el-option label="顺丰API查询" value="SF_API_QUERY" />
              </el-select>
            </div>
            <div class="bill-filter-field bill-filter-field--status" data-bill-filter-field="status">
              <el-select v-model="filters.status" placeholder="处理状态" clearable>
                <el-option v-for="(label, key) in statusLabels" :key="key" :label="label" :value="key" />
              </el-select>
            </div>
            <div class="bill-filter-field bill-filter-field--date" data-bill-filter-field="date">
              <el-date-picker v-model="filters.dateRange" type="daterange" value-format="YYYY-MM-DD"
                range-separator="至" start-placeholder="交易开始" end-placeholder="交易结束" />
            </div>
          </template>
        </FilterBar>

        <DataSurface class="ledger-surface" title="账单台账" label="物流账单明细台账" body-mode="inset">
          <TableSkeleton :loading="loading" :rows="8">
            <el-table class="ledger-table" :data="items" border stripe @row-click="openDetail">
              <el-table-column label="承运商 / 来源" min-width="150">
                <template #default="{ row }">
                  <div class="primary-cell">{{ row.carrierCode === 'SF' ? '顺丰速运' : row.carrierCode }}</div>
                  <small>{{ sourceLabel(row.sourceType) }}</small>
                </template>
              </el-table-column>
              <el-table-column prop="waybillNo" label="运单号" min-width="170" show-overflow-tooltip />
              <el-table-column prop="transactionTime" label="交易时间" min-width="164" />
              <el-table-column label="交易 / 支付" min-width="116">
                <template #default="{ row }">{{ row.transactionType || '-' }} · {{ row.paymentMethod || '-' }}</template>
              </el-table-column>
              <el-table-column label="金额" width="100" align="right">
                <template #default="{ row }"><strong>¥{{ money(row.totalAmount) }}</strong></template>
              </el-table-column>
              <el-table-column prop="rentalOrderNo" label="租赁订单" min-width="150">
                <template #default="{ row }">{{ row.rentalOrderNo || '—' }}</template>
              </el-table-column>
              <el-table-column label="状态" min-width="120">
                <template #default="{ row }"><el-tag class="ledger-status" :type="statusType(row.status)" effect="light">{{ statusLabel(row.status) }}</el-tag></template>
              </el-table-column>
              <el-table-column label="操作" width="150" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click.stop="openDetail(row)">查看</el-button>
                  <el-button v-if="canBind(row)" link type="primary" @click.stop="openBind(row)"
                    v-permission="'logistics-bill:bind'">绑定</el-button>
                </template>
              </el-table-column>
            </el-table>
          </TableSkeleton>
          <template #footer>
            <PaginationBar class="ledger-pagination" v-model:current-page="pagination.current" v-model:page-size="pagination.size"
              :total="pagination.total" :page-sizes="[20, 50, 100]" @current-change="loadItems" @size-change="loadItems" />
          </template>
        </DataSurface>
      </el-tab-pane>

      <el-tab-pane label="导入批次" name="batches">
        <FilterBar class="bill-filter-bar bill-filter-bar--batches" mobile-density="compact"
          :loading="batchLoading" apply-label="查询" @apply="loadBatches" @reset="resetBatchFilters">
          <template #primary>
            <div class="batch-filter-field batch-filter-field--keyword">
              <el-input v-model="batchFilters.keyword" placeholder="文件名或批次号" clearable @keyup.enter="loadBatches" />
            </div>
          </template>
          <template #advanced>
            <div class="batch-filter-field batch-filter-field--status">
              <el-select v-model="batchFilters.status" placeholder="批次状态" clearable>
                <el-option label="已预览" value="PREVIEWED" />
                <el-option label="部分回填" value="PARTIAL_APPLIED" />
                <el-option label="已回填" value="APPLIED" />
                <el-option label="已回滚" value="ROLLED_BACK" />
              </el-select>
            </div>
          </template>
        </FilterBar>
        <DataSurface class="ledger-surface" title="导入批次" label="物流账单导入批次" body-mode="inset">
          <TableSkeleton :loading="batchLoading" :rows="7">
            <el-table class="ledger-table" :data="batches" border stripe @row-click="openBatch">
              <el-table-column prop="batchNo" label="批次号" min-width="210" show-overflow-tooltip />
              <el-table-column prop="originalFileName" label="文件名" min-width="190" show-overflow-tooltip />
              <el-table-column label="账期" min-width="190">
                <template #default="{ row }">{{ row.statementStartDate || '-' }} 至 {{ row.statementEndDate || '-' }}</template>
              </el-table-column>
              <el-table-column label="明细" width="110"><template #default="{ row }">{{ row.totalCount }} 条</template></el-table-column>
              <el-table-column label="金额" width="110" align="right"><template #default="{ row }">¥{{ money(row.totalAmount) }}</template></el-table-column>
              <el-table-column label="结果" min-width="180">
                <template #default="{ row }">回填 {{ row.appliedCount || 0 }} · 待绑定 {{ row.unmatchedCount || 0 }} · 异常 {{ (row.conflictCount || 0) + (row.manualReviewCount || 0) }}</template>
              </el-table-column>
              <el-table-column prop="createTime" label="导入时间" min-width="164" />
              <el-table-column label="操作" width="140" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click.stop="openBatch(row)">查看</el-button>
                  <el-button v-if="canRollback(row)" link type="danger" @click.stop="rollbackBatch(row)"
                    v-permission="'logistics-bill:rollback'">回滚</el-button>
                </template>
              </el-table-column>
            </el-table>
          </TableSkeleton>
          <template #footer>
            <PaginationBar class="ledger-pagination" v-model:current-page="batchPagination.current" v-model:page-size="batchPagination.size"
              :total="batchPagination.total" :page-sizes="[20, 50, 100]" @current-change="loadBatches" @size-change="loadBatches" />
          </template>
        </DataSurface>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="importVisible" title="导入物流账单" width="920px" class="workbench-sheet workbench-sheet--wide" destroy-on-close>
      <el-steps :active="importStep" finish-status="success" align-center>
        <el-step title="上传解析" /><el-step title="预览分类" /><el-step title="处理匹配" /><el-step title="确认回填" />
      </el-steps>
      <section v-if="!preview.batch" class="upload-stage">
        <el-upload drag :auto-upload="false" :limit="1" accept=".xlsx,.csv" :on-change="handleFileChange" :on-remove="handleFileRemove">
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">拖入顺丰官方账单，或<em>点击选择</em></div>
          <template #tip><div class="el-upload__tip">支持 xlsx / csv，最大10MB；预览不会修改订单成本。</div></template>
        </el-upload>
      </section>
      <section v-else class="preview-stage">
        <el-alert v-if="preview.duplicateFile" title="该文件已导入，当前展示原批次，不会重复创建记录。" type="warning" show-icon :closable="false" />
        <div class="preview-summary">
          <span>共 {{ preview.batch.totalCount }} 条</span><span>可回填 {{ preview.batch.eligibleCount || 0 }}</span>
          <span>待绑定 {{ preview.batch.unmatchedCount || 0 }}</span><span>冲突 {{ preview.batch.conflictCount || 0 }}</span>
          <strong>¥{{ money(preview.batch.totalAmount) }}</strong>
        </div>
        <el-table ref="previewTable" :data="preview.items" border max-height="430" @selection-change="handlePreviewSelection">
          <el-table-column type="selection" width="46" :selectable="row => row.status === 'PENDING_CONFIRMATION'" />
          <el-table-column prop="sourceRowNo" label="行" width="58" />
          <el-table-column prop="waybillNo" label="运单号" min-width="170" />
          <el-table-column label="金额" width="90"><template #default="{ row }">¥{{ money(row.totalAmount) }}</template></el-table-column>
          <el-table-column prop="rentalOrderNo" label="关联订单" min-width="145"><template #default="{ row }">{{ row.rentalOrderNo || '-' }}</template></el-table-column>
          <el-table-column label="状态" width="120"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="说明" min-width="180"><template #default="{ row }">{{ row.reasonMessage || '-' }}</template></el-table-column>
          <el-table-column label="操作" width="90"><template #default="{ row }">
            <el-button v-if="canBind(row)" link type="primary" @click="openBind(row)" v-permission="'logistics-bill:bind'">绑定</el-button>
          </template></el-table-column>
        </el-table>
      </section>
      <template #footer>
        <el-button @click="closeImport">关闭</el-button>
        <el-button v-if="!preview.batch" type="primary" :loading="previewLoading" :disabled="!selectedFile" @click="previewFile">解析并预览</el-button>
        <el-button v-else type="primary" :loading="applyLoading" :disabled="selectedPreviewItems.length === 0"
          @click="applyPreview" v-permission="'logistics-bill:apply'">批量确认回填</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="物流账单明细" size="520px">
      <template v-if="detail">
        <h3>账单解析结果</h3>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="来源">{{ sourceLabel(detail.sourceType) }}</el-descriptions-item>
          <el-descriptions-item label="运单号">{{ detail.waybillNo }}</el-descriptions-item>
          <el-descriptions-item label="交易时间">{{ detail.transactionTime || '-' }}</el-descriptions-item>
          <el-descriptions-item label="交易 / 支付">{{ detail.transactionType || '-' }} / {{ detail.paymentMethod || '-' }}</el-descriptions-item>
          <el-descriptions-item label="金额">¥{{ money(detail.totalAmount) }}（本金 ¥{{ money(detail.principalAmount) }}，赠送金 ¥{{ money(detail.giftAmount) }}）</el-descriptions-item>
          <el-descriptions-item label="卡号尾号">{{ detail.cardSuffix || '-' }}</el-descriptions-item>
          <el-descriptions-item label="状态"><el-tag :type="statusType(detail.status)">{{ statusLabel(detail.status) }}</el-tag></el-descriptions-item>
          <el-descriptions-item label="说明">{{ detail.reasonMessage || '-' }}</el-descriptions-item>
        </el-descriptions>
        <h3>订单匹配与回填</h3>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="租赁订单">{{ detail.rentalOrderNo || '未绑定' }}</el-descriptions-item>
          <el-descriptions-item label="匹配方式">{{ detail.matchType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="原寄件成本">{{ nullableMoney(detail.beforeSendCost) }}</el-descriptions-item>
          <el-descriptions-item label="回填后成本">{{ nullableMoney(detail.afterSendCost) }}</el-descriptions-item>
          <el-descriptions-item label="处理时间">{{ detail.appliedAt || detail.modifyTime || '-' }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-drawer>

    <el-dialog v-model="bindVisible" title="绑定租赁订单" width="680px" class="workbench-sheet workbench-sheet--standard">
      <el-alert title="绑定只建立费用归属，不会修改订单寄出运单号。已有其他运单的订单会被后端阻止。" type="info" :closable="false" show-icon />
      <div class="bind-search"><el-input v-model="orderKeyword" placeholder="搜索订单号、客户或运单" clearable @keyup.enter="searchOrders" /><el-button @click="searchOrders">搜索</el-button></div>
      <el-table :data="orderOptions" border max-height="340" highlight-current-row @current-change="row => selectedOrder = row">
        <el-table-column prop="orderNo" label="订单号" min-width="170" />
        <el-table-column prop="customerName" label="客户" min-width="100" />
        <el-table-column prop="trackingNoSend" label="寄出运单" min-width="170"><template #default="{ row }">{{ row.trackingNoSend || '未填写' }}</template></el-table-column>
        <el-table-column label="寄件成本" width="100"><template #default="{ row }">{{ nullableMoney(row.sendCost) }}</template></el-table-column>
      </el-table>
      <template #footer><el-button @click="bindVisible = false">取消</el-button><el-button type="primary" :disabled="!selectedOrder" :loading="bindLoading" @click="confirmBind">确认绑定</el-button></template>
    </el-dialog>

    <el-drawer v-model="batchVisible" title="导入批次详情" size="680px">
      <template v-if="batchDetail.batch">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="批次号">{{ batchDetail.batch.batchNo }}</el-descriptions-item>
          <el-descriptions-item label="文件">{{ batchDetail.batch.originalFileName }}</el-descriptions-item>
          <el-descriptions-item label="SHA-256"><code>{{ batchDetail.batch.fileSha256 }}</code></el-descriptions-item>
          <el-descriptions-item label="账期">{{ batchDetail.batch.statementStartDate || '-' }} 至 {{ batchDetail.batch.statementEndDate || '-' }}</el-descriptions-item>
          <el-descriptions-item label="结果">共 {{ batchDetail.batch.totalCount }} 条，已回填 {{ batchDetail.batch.appliedCount || 0 }} 条</el-descriptions-item>
        </el-descriptions>
        <el-table :data="batchDetail.items" border class="batch-items" max-height="480" @row-click="openDetail">
          <el-table-column prop="waybillNo" label="运单号" min-width="170" />
          <el-table-column label="金额" width="90"><template #default="{ row }">¥{{ money(row.totalAmount) }}</template></el-table-column>
          <el-table-column prop="rentalOrderNo" label="订单" min-width="150" />
          <el-table-column label="状态" width="120"><template #default="{ row }">{{ statusLabel(row.status) }}</template></el-table-column>
        </el-table>
      </template>
    </el-drawer>
  </PageFrame>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, UploadFilled } from '@element-plus/icons-vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import { getOrderPage } from '@/api/order'
import {
  getLogisticsBillPage, getLogisticsBill, previewLogisticsBill, bindLogisticsBill,
  applyLogisticsBillBatch, getLogisticsBillBatches, getLogisticsBillBatch,
  rollbackLogisticsBillBatch
} from '@/api/logisticsBills'

const route = useRoute()

const statusLabels = Object.freeze({
  UNMATCHED: '待匹配', MATCHED: '已匹配', PENDING_CONFIRMATION: '待确认', APPLIED: '已回填',
  EXISTING_COST: '已有成本', MATCH_CONFLICT: '匹配冲突', EXCLUDED: '已排除',
  MANUAL_REVIEW: '待人工核验', ROLLED_BACK: '已回滚'
})

const activeTab = ref('items')
const loading = ref(false)
const batchLoading = ref(false)
const items = ref([])
const batches = ref([])
const summary = reactive({ totalAmount: 0, applied: 0, unmatched: 0, conflict: 0, manualReview: 0 })
const pagination = reactive({ current: 1, size: 20, total: 0 })
const batchPagination = reactive({ current: 1, size: 20, total: 0 })
const filtersExpanded = ref(false)
const filters = reactive({ carrierCode: '', sourceType: '', status: '', waybillNo: '', orderNo: '', dateRange: [] })
if (typeof route.query.orderNo === 'string') filters.orderNo = route.query.orderNo
const batchFilters = reactive({ keyword: '', status: '' })
const activeFilterCount = computed(() => ['carrierCode', 'sourceType', 'status', 'waybillNo', 'orderNo'].filter(key => filters[key]).length + (filters.dateRange?.length ? 1 : 0))

const importVisible = ref(false)
const importStep = ref(0)
const selectedFile = ref(null)
const previewLoading = ref(false)
const applyLoading = ref(false)
const previewTable = ref()
const preview = reactive({ batch: null, items: [], duplicateFile: false })
const selectedPreviewItems = ref([])

const detailVisible = ref(false)
const detail = ref(null)
const bindVisible = ref(false)
const bindLoading = ref(false)
const bindItem = ref(null)
const orderKeyword = ref('')
const orderOptions = ref([])
const selectedOrder = ref(null)
const batchVisible = ref(false)
const batchDetail = reactive({ batch: null, items: [] })

const statusLabel = status => statusLabels[status] || status || '-'
const sourceLabel = source => source === 'SF_APP_BILL' ? '顺丰App账单' : source === 'SF_API_QUERY' ? '顺丰API查询' : source || '-'
const statusType = status => ({ APPLIED: 'success', PENDING_CONFIRMATION: 'primary', UNMATCHED: 'warning', MATCH_CONFLICT: 'danger', MANUAL_REVIEW: 'danger', EXCLUDED: 'info', ROLLED_BACK: 'info', EXISTING_COST: 'warning' }[status] || 'info')
const money = value => Number(value || 0).toFixed(2)
const nullableMoney = value => value == null ? '-' : `¥${money(value)}`
const canBind = row => ['UNMATCHED', 'MANUAL_REVIEW', 'MATCH_CONFLICT'].includes(row?.status)
const canRollback = row => ['APPLIED', 'PARTIAL_APPLIED'].includes(row?.status) && Number(row?.appliedCount || 0) > 0

async function loadItems() {
  loading.value = true
  try {
    const res = await getLogisticsBillPage({
      current: pagination.current, size: pagination.size,
      carrierCode: filters.carrierCode || undefined, sourceType: filters.sourceType || undefined,
      status: filters.status || undefined, waybillNo: filters.waybillNo || undefined,
      orderNo: filters.orderNo || undefined, startDate: filters.dateRange?.[0], endDate: filters.dateRange?.[1]
    })
    items.value = res.data?.records || []
    pagination.total = Number(res.data?.total || 0)
    Object.assign(summary, res.data?.summary || { totalAmount: 0, applied: 0, unmatched: 0, conflict: 0, manualReview: 0 })
  } finally { loading.value = false }
}

async function loadBatches() {
  batchLoading.value = true
  try {
    const res = await getLogisticsBillBatches({ current: batchPagination.current, size: batchPagination.size, keyword: batchFilters.keyword || undefined, status: batchFilters.status || undefined })
    batches.value = res.data?.records || []
    batchPagination.total = Number(res.data?.total || 0)
  } finally { batchLoading.value = false }
}

function searchItems() { pagination.current = 1; loadItems() }
function resetFilters() { Object.assign(filters, { carrierCode: '', sourceType: '', status: '', waybillNo: '', orderNo: '', dateRange: [] }); searchItems() }
function resetBatchFilters() { Object.assign(batchFilters, { keyword: '', status: '' }); batchPagination.current = 1; loadBatches() }
function handleTabChange(name) { if (name === 'batches') loadBatches(); else loadItems() }
function refreshActive() { activeTab.value === 'batches' ? loadBatches() : loadItems() }

function openImport() { resetImport(); importVisible.value = true }
function closeImport() { importVisible.value = false; refreshActive() }
function handleFileChange(file) { selectedFile.value = file.raw || null }
function handleFileRemove() { selectedFile.value = null }
function resetImport() { importStep.value = 0; selectedFile.value = null; selectedPreviewItems.value = []; Object.assign(preview, { batch: null, items: [], duplicateFile: false }) }
function handlePreviewSelection(rows) { selectedPreviewItems.value = rows }

async function previewFile() {
  if (!selectedFile.value) return
  previewLoading.value = true
  try {
    const res = await previewLogisticsBill(selectedFile.value)
    Object.assign(preview, res.data || {})
    importStep.value = 2
    await nextTick()
    preview.items.filter(row => row.status === 'PENDING_CONFIRMATION').forEach(row => previewTable.value?.toggleRowSelection(row, true))
    ElMessage.success(preview.duplicateFile ? '该文件已导入，已载入原批次' : '账单解析完成，尚未修改订单成本')
  } finally { previewLoading.value = false }
}

async function applyPreview() {
  const itemIds = selectedPreviewItems.value.map(row => row.id)
  if (!itemIds.length) return
  await ElMessageBox.confirm(`确认将选中的 ${itemIds.length} 条费用回填到租赁订单？已有成本不会被覆盖。`, '批量确认回填', { type: 'warning' })
  applyLoading.value = true
  try {
    const res = await applyLogisticsBillBatch(preview.batch.id, itemIds)
    ElMessage.success(`已回填 ${res.data?.applied || 0} 条`)
    const refreshed = await getLogisticsBillBatch(preview.batch.id)
    Object.assign(preview, { batch: refreshed.data?.batch, items: refreshed.data?.items || [], duplicateFile: false })
    selectedPreviewItems.value = []
    importStep.value = 4
    loadItems()
  } finally { applyLoading.value = false }
}

async function openDetail(row) {
  const res = await getLogisticsBill(row.id)
  detail.value = res.data
  detailVisible.value = true
}

async function openBind(row) {
  bindItem.value = row
  bindVisible.value = true
  selectedOrder.value = null
  orderKeyword.value = ''
  await searchOrders()
}

async function searchOrders() {
  const res = await getOrderPage({ current: 1, size: 20, keyword: orderKeyword.value || undefined })
  orderOptions.value = res.data?.records || []
}

async function confirmBind() {
  if (!bindItem.value || !selectedOrder.value) return
  bindLoading.value = true
  try {
    const res = await bindLogisticsBill(bindItem.value.id, selectedOrder.value.id)
    ElMessage.success('订单绑定成功，等待确认回填')
    bindVisible.value = false
    const replace = list => list.map(row => String(row.id) === String(res.data.id) ? res.data : row)
    items.value = replace(items.value)
    preview.items = replace(preview.items)
    await loadItems()
  } finally { bindLoading.value = false }
}

async function openBatch(row) {
  const res = await getLogisticsBillBatch(row.id)
  Object.assign(batchDetail, res.data || { batch: null, items: [] })
  batchVisible.value = true
}

async function rollbackBatch(row) {
  await ElMessageBox.confirm(`确认回滚批次 ${row.batchNo}？仅恢复仍保持回填后镜像的订单。`, '回滚物流费用', { type: 'warning' })
  const res = await rollbackLogisticsBillBatch(row.id)
  ElMessage.success(`已恢复 ${res.data?.rolledBack || 0} 条，待人工核验 ${res.data?.manualReview || 0} 条`)
  await Promise.all([loadBatches(), loadItems()])
}

onMounted(loadItems)
</script>

<style scoped>
.logistics-bills-workbench { gap: 16px; color: var(--workbench-text); }
.bill-tabs { margin-top: 0; }
.bill-tabs :deep(.el-tabs__header) { margin-bottom: 12px; }
.bill-tabs :deep(.el-tab-pane) { display: flex; min-width: 0; flex-direction: column; gap: 12px; }
.summary-strip {
  display: flex;
  min-height: 58px;
  align-items: stretch;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent);
  border-radius: 12px;
  background: var(--workbench-surface);
}
.summary-strip span { color: var(--workbench-muted); font-size: 12px; white-space: nowrap; }
.summary-strip strong { font-variant-numeric: tabular-nums; line-height: 1; }
.summary-strip__total {
  display: flex;
  min-width: 210px;
  align-items: baseline;
  gap: 12px;
  padding: 14px 18px;
}
.summary-strip__total strong { font-size: 23px; }
.summary-strip__metrics { display: grid; flex: 1; grid-template-columns: repeat(4, minmax(90px, 1fr)); }
.summary-strip__metrics > div {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 10px 16px;
  border-left: 1px solid var(--workbench-divider);
}
.summary-strip__metrics strong { font-size: 18px; }
.bill-filter-field,
.batch-filter-field { min-width: 0; }
.bill-filter-field :deep(.el-input),
.bill-filter-field :deep(.el-select),
.bill-filter-field :deep(.el-date-editor),
.batch-filter-field :deep(.el-input),
.batch-filter-field :deep(.el-select) { width: 100% !important; }
.ledger-surface { box-shadow: none; }
.ledger-surface :deep(.workbench-data-surface__header) { padding: 12px 18px; }
.ledger-surface :deep(.workbench-data-surface__header::after) { left: 18px; right: 18px; }
.ledger-surface :deep(.workbench-data-surface__body) { padding-inline: 18px; padding-bottom: 12px; }
.ledger-surface :deep(.workbench-data-surface__footer) { padding: 10px 18px; }
.ledger-surface :deep(.workbench-data-surface__footer::before) { left: 18px; right: 18px; }
.ledger-table :deep(.el-table__cell) { padding-block: 7px; }
.ledger-table :deep(.el-table__header .el-table__cell) { padding-block: 8px; }
.ledger-status { min-width: 68px; justify-content: center; }
.ledger-pagination { padding: 0; border: 0; border-radius: 0; background: transparent; }
.primary-cell { font-weight: 600; }
small { color: var(--workbench-muted); }
.upload-stage { padding: 28px 0 10px; }
.preview-stage { padding-top: 18px; }
.preview-summary { display: flex; gap: 18px; align-items: center; padding: 14px 16px; margin: 12px 0; border-radius: 12px; background: var(--workbench-inset); }
.preview-summary strong { margin-left: auto; font-size: 20px; }
.bind-search { display: flex; gap: 10px; margin: 14px 0; }
.batch-items { margin-top: 18px; }
h3 { margin: 22px 0 12px; font-size: 15px; }
code { overflow-wrap: anywhere; font-size: 12px; }

@media (min-width: 1100px) {
  .bill-filter-bar--items {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    grid-template-rows: repeat(2, 40px);
    align-items: center;
    gap: 8px 10px;
    padding: 10px 12px;
  }
  .bill-filter-bar--items :deep(.workbench-filter-bar__primary),
  .bill-filter-bar--items :deep(.workbench-filter-bar__advanced) { display: contents !important; }
  .bill-filter-bar--items :deep(.workbench-filter-bar__actions) {
    grid-column: 10 / 13;
    grid-row: 1;
    justify-self: end;
    margin-left: 0;
  }
  .bill-filter-field--waybill { grid-column: 1 / 4; grid-row: 1; }
  .bill-filter-field--order { grid-column: 4 / 7; grid-row: 1; }
  .bill-filter-field--status { grid-column: 7 / 10; grid-row: 1; }
  .bill-filter-field--carrier { grid-column: 1 / 3; grid-row: 2; }
  .bill-filter-field--source { grid-column: 3 / 5; grid-row: 2; }
  .bill-filter-field--date { grid-column: 5 / 10; grid-row: 2; width: 100% !important; }

  .bill-filter-bar--batches {
    display: grid;
    grid-template-columns: minmax(260px, 2fr) minmax(180px, 1fr) auto;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
  }
  .bill-filter-bar--batches :deep(.workbench-filter-bar__primary),
  .bill-filter-bar--batches :deep(.workbench-filter-bar__advanced) { display: contents !important; }
  .bill-filter-bar--batches :deep(.workbench-filter-bar__actions) { margin-left: 0; }
  .batch-filter-field--keyword { grid-column: 1; }
  .batch-filter-field--status { grid-column: 2; }
}

@media (min-width: 768px) and (max-width: 1099px) {
  .bill-filter-bar--items {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: 8px 10px;
    padding: 10px 12px;
  }
  .bill-filter-bar--items :deep(.workbench-filter-bar__primary),
  .bill-filter-bar--items :deep(.workbench-filter-bar__advanced) { display: contents !important; }
  .bill-filter-bar--items :deep(.workbench-filter-bar__actions) {
    grid-column: 1 / -1;
    justify-self: end;
    margin-left: 0;
  }
  .bill-filter-field--date { width: 100% !important; }
  .bill-filter-bar--batches :deep(.batch-filter-field) { width: min(280px, 100%); }
}

@media (max-width: 767px) {
  .logistics-bills-workbench { gap: 12px; }
  .bill-tabs :deep(.el-tabs__header) { margin-bottom: 10px; }
  .summary-strip { min-height: 0; flex-direction: column; }
  .summary-strip__total { min-width: 0; justify-content: space-between; padding: 12px 14px; }
  .summary-strip__total strong { font-size: 21px; }
  .summary-strip__metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary-strip__metrics > div { justify-content: space-between; padding: 11px 14px; border-top: 1px solid var(--workbench-divider); }
  .summary-strip__metrics > div:nth-child(odd) { border-left: 0; }
  .ledger-surface :deep(.workbench-data-surface__body) { padding: 0; }
  .ledger-surface :deep(.workbench-data-surface__footer) { padding: 8px; }
  .ledger-pagination { padding: 0; }
  .preview-summary { align-items: flex-start; flex-wrap: wrap; }
  .preview-summary strong { margin-left: 0; width: 100%; }
}
</style>
