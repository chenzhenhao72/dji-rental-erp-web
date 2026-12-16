<template>
  <PageFrame class="core-operation-page cash-flow-workbench">
    <PageHeader title="资金流动" description="登记收支流水并核对当前筛选范围内的资金净额。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'cash-flow:create'">
            <el-icon><Plus /></el-icon>新增记录
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <p v-if="reportOnly" class="report-scope">经营报表口径：不含已关联的工资付款流水。
      <router-link to="/cash-flow/list">查看完整台账</router-link>
    </p>
    <p v-if="loadError" role="alert">{{ loadError }} <el-button size="small" @click="loadData">重试</el-button></p>
    <!-- 汇总栏：显示当前筛选条件下的收支合计 -->
    <div class="summary-bar" v-if="summary" data-cashflow-summary>
      <span class="summary-item income" data-cashflow-summary-item>
        <span class="sum-label">入账</span>
        <strong data-cashflow-summary-value>¥{{ formatMoney(summary.totalIncome) }}</strong>
      </span>
      <span class="summary-item expense" data-cashflow-summary-item>
        <span class="sum-label">出账</span>
        <strong data-cashflow-summary-value>¥{{ formatMoney(summary.totalExpense) }}</strong>
      </span>
      <span class="summary-item" :class="summary.net >= 0 ? 'income' : 'expense'" data-cashflow-summary-item>
        <span class="sum-label">净额</span>
        <strong data-cashflow-summary-value>{{ summary.net >= 0 ? '+' : '' }}¥{{ formatMoney(summary.net) }}</strong>
      </span>
    </div>

    <!-- 搜索栏 -->
    <FilterBar
      class="cash-flow-filter-bar"
      v-model:mobile-expanded="filtersExpanded"
      mobile-density="compact"
      :active-filter-count="cashFlowActiveFilterCount"
      :loading="loading"
      apply-label="搜索"
      @apply="handleSearch"
      @reset="handleReset"
    >
      <template #primary>
        <el-input
          v-model="searchKeyword"
          class="cash-flow-filter-keyword"
          placeholder="搜索用途/来源"
          clearable
          style="width: 200px;"
          @keyup.enter="handleSearch"
        />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filterHistorySource" placeholder="记录来源" clearable style="width: 140px" @change="handleSearch">
            <el-option label="全部来源" value="ALL" />
            <el-option label="旧站历史" value="LEGACY" />
            <el-option label="本系统" value="LOCAL" />
          </el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filterType" class="cash-flow-filter-type" placeholder="资金类型" clearable style="width: 120px;" @change="handleSearch">
            <el-option label="入账" :value="1" />
            <el-option label="出账" :value="2" />
          </el-select>
        </div>
        <div data-filter-span="full">
          <el-date-picker
            v-model="filterDateRange"
            class="cash-flow-filter-date"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            style="width: 260px;"
            @change="handleSearch"
          />
        </div>
      </template>
    </FilterBar>

    <!-- 数据表格 -->
    <DataSurface body-mode="inset" title="资金台账" label="资金流水台账">
      <TableSkeleton :loading="loading" :rows="8">
      <el-table :data="tableData" border stripe>
      <el-table-column prop="type" label="类型" width="100" align="center">
        <template #default="{ row }">
          <span class="action-cell"><el-tag :type="row.type === 1 ? 'success' : 'danger'" size="small">
            {{ row.type === 1 ? '入账' : '出账' }}
          </el-tag><el-tag v-if="row.legacyHistoryReadOnly" type="warning" size="small">旧站历史 · 只读</el-tag></span>
        </template>
      </el-table-column>
      <el-table-column prop="amount" label="金额" width="130">
        <template #default="{ row }">
          <span :class="row.type === 1 ? 'text-income' : 'text-expense'">
            {{ row.type === 1 ? '+' : '-' }}¥{{ formatMoney(row.amount) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="收支方式" width="110" align="center">
        <template #default="{ row }">
          <span>{{ PAY_METHOD_MAP[row.payMethod] || row.payMethod || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="billNo" label="账单号" width="140" show-overflow-tooltip />
      <el-table-column prop="occurTime" label="流水日期" width="200" />
      <el-table-column prop="description" label="用途/来源" show-overflow-tooltip />
      <el-table-column prop="createUserName" label="创建人" width="100" align="center" />
      <el-table-column prop="createTime" label="创建时间" width="200" />
      <el-table-column label="操作" width="130" align="center">
        <template #default="{ row }">
          <span class="action-cell">
            <el-tag v-if="isLedgerReadOnly(row)" :type="row.legacyHistoryReadOnly ? 'warning' : 'info'" size="small">{{ row.legacyHistoryReadOnly ? '旧站历史 · 只读' : '新站同步（只读）' }}</el-tag>
            <el-button v-if="!isLedgerReadOnly(row)" type="primary" link @click="handleEdit(row)" v-permission="'cash-flow:update'">编辑</el-button>
            <el-button v-if="!isLedgerReadOnly(row)" type="danger" link @click="handleDelete(row)" v-permission="'cash-flow:delete'">删除</el-button>
          </span>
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

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--compact"
      v-model="dialogVisible"
      :title="isEdit ? '编辑记录' : '新增记录'"
      width="450px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="资金类型" prop="type">
          <el-radio-group v-model="form.type">
            <el-radio :value="1">入账</el-radio>
            <el-radio :value="2">出账</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="金额" prop="amount">
          <el-input-number
            v-model="form.amount"
            :min="0"
            :precision="2"
            :step="100"
            style="width: 100%;"
            placeholder="请输入金额"
          />
        </el-form-item>
        <el-form-item label="方式" prop="payMethod">
          <el-select v-model="form.payMethod" placeholder="选择支付方式" style="width: 100%;">
            <el-option v-for="(label, val) in PAY_METHOD_MAP" :key="val" :label="label" :value="val" />
          </el-select>
        </el-form-item>
        <el-form-item label="账单号" prop="billNo">
          <el-input v-model="form.billNo" placeholder="请输入账单号（选填）" />
        </el-form-item>
        <el-form-item v-if="form.payMethod === 'BANK'" label="银行信息" prop="bankInfo">
          <el-input v-model="form.bankInfo" placeholder="请输入银行名称及卡号" />
        </el-form-item>
        <el-form-item label="流水日期" prop="occurTime">
          <el-date-picker
            v-model="form.occurTime"
            type="datetime"
            placeholder="选择日期时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%;"
          />
        </el-form-item>
        <el-form-item label="用途/来源" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="2"
            placeholder="如：设备维修、办公采购、租金收入等"
          />
        </el-form-item>
        <el-form-item v-if="isEdit" label="创建人" prop="createUser">
          <el-select v-model="form.createUser" placeholder="选择创建人" style="width: 100%;" clearable>
            <el-option v-for="user in userList" :key="user.id" :label="user.name" :value="user.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { isSyncReadOnly, syncReadOnlyMessage } from '@/utils/crossSiteSync'
import { useRoute } from 'vue-router'
import { computed, ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getCashFlowPage, addCashFlow, updateCashFlow, deleteCashFlow, getCashFlowSummary } from '@/api/cashflow'
import { getUserList } from '@/api/user'
import { formatMoney } from '@/utils/format'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const PAY_METHOD_MAP = {
  WECHAT: '微信',
  ALIPAY: '支付宝',
  CASH: '现金',
  BANK: '银行卡'
}

// ============================================================
// 响应式数据
// ============================================================
const tableData = ref([])
const loading = ref(true)
const dialogVisible = ref(false)
const isEdit = ref(false)          // true = 编辑，false = 新增
const submitLoading = ref(false)
const formRef = ref()

// 搜索条件
const route = useRoute()
const reportOnly = computed(() => route.query.reportOnly === 'true')
const searchKeyword = ref('')
const filterType = ref(null)
const filterDateRange = ref([])
const filterHistorySource = ref('ALL')
const filtersExpanded = ref(false)
const cashFlowActiveFilterCount = computed(() => (filterType.value ? 1 : 0) + (filterDateRange.value?.length ? 1 : 0) + (filterHistorySource.value !== 'ALL' ? 1 : 0))
const isLedgerReadOnly = row => Boolean(row?.legacyHistoryReadOnly) || isSyncReadOnly(row)

// 分页
const pagination = reactive({ current: 1, size: 10, total: 0 })

// 汇总数据（入账 / 出账 / 净额）
const summary = ref(null)
const loadError = ref('')
let requestSeq = 0

// 用户列表（用于创建人选择）
const userList = ref([])

// 表单
const form = reactive({
  id: null,
  type: 1,
  amount: null,
  occurTime: '',
  description: '',
  payMethod: 'ALIPAY',
  billNo: '',
  bankInfo: '',
  createUser: null
})

const rules = {
  type: [{ required: true, message: '请选择资金类型', trigger: 'change' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  occurTime: [{ required: true, message: '请选择流水日期', trigger: 'change' }],
  description: [{ required: true, message: '请输入用途/来源', trigger: 'blur' }]
}

// ============================================================
// 数据加载
// ============================================================
/**
 * 加载表格数据
 * 搜索条件和分页变化时调用
 */
const loadData = async () => {
  const seq = ++requestSeq
  const filters = {
    keyword: searchKeyword.value || undefined,
    type: filterType.value || undefined,
    startDate: filterDateRange.value?.[0] || undefined,
    endDate: filterDateRange.value?.[1] || undefined,
    historySource: filterHistorySource.value || 'ALL',
    reportOnly: reportOnly.value || undefined
  }
  loading.value = true
  loadError.value = ''
  summary.value = null
  const [page, totals] = await Promise.allSettled([
    getCashFlowPage({ current: pagination.current, size: pagination.size, ...filters }),
    getCashFlowSummary(filters)
  ])
  if (seq !== requestSeq) return
  const errors = []
  if (page.status === 'fulfilled' && Array.isArray(page.value.data?.records)) {
    tableData.value = page.value.data.records
    pagination.total = Number(page.value.data.total) || 0
  } else {
    tableData.value = []
    pagination.total = 0
    errors.push('流水列表加载失败。')
  }
  if (totals.status === 'fulfilled' && ['totalIncome', 'totalExpense', 'net'].every(key => totals.value.data?.[key] != null)) {
    summary.value = totals.value.data
  } else {
    errors.push('资金汇总加载失败。')
  }
  loadError.value = errors.join(' ')
  loading.value = false
}

/** 加载用户列表 */
const loadUserList = async () => {
  try {
    const res = await getUserList()
    userList.value = res.data ?? []
  } catch (e) {
    console.error('加载用户列表失败', e)
  }
}

// ============================================================
// 搜索 & 重置
// ============================================================
const handleSearch = () => {
  pagination.current = 1
  loadData()
}

const handleReset = () => {
  searchKeyword.value = ''
  filterType.value = null
  filterDateRange.value = []
  filterHistorySource.value = 'ALL'
  pagination.current = 1
  loadData()
}

// ============================================================
// 新增 / 编辑
// ============================================================
const handleAdd = () => {
  isEdit.value = false
  Object.assign(form, { id: null, type: 1, amount: null, occurTime: '', description: '', payMethod: 'ALIPAY', billNo: '', bankInfo: '', createUser: null })
  dialogVisible.value = true
}

const handleEdit = (row) => {
  if (isLedgerReadOnly(row)) { ElMessage.warning(row?.legacyHistoryReadOnly ? '旧站历史流水仅供查看' : syncReadOnlyMessage()); return }
  isEdit.value = true
  // 复制行数据到表单，avoid 直接修改表格数据
  Object.assign(form, { ...row })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitLoading.value = true
  try {
    if (isEdit.value) {
      await updateCashFlow(form)
      ElMessage.success('更新成功')
    } else {
      await addCashFlow(form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '操作失败')
  } finally {
    submitLoading.value = false
  }
}

// ============================================================
// 删除
// ============================================================
const handleDelete = async (row) => {
  if (isLedgerReadOnly(row)) { ElMessage.warning(row?.legacyHistoryReadOnly ? '旧站历史流水仅供查看' : syncReadOnlyMessage()); return }
  try {
    await ElMessageBox.confirm(`确定删除该条记录？`, '确认删除', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteCashFlow(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '删除失败')
  }
}

// ============================================================
// 初始化
// ============================================================
watch(() => [route.query.reportOnly, route.query.startDate, route.query.endDate], ([, start, end]) => {
  // 同一台账路由切换时重置上下文，避免报表筛选污染普通台账。
  filterDateRange.value = start && end ? [start, end] : []
  filterType.value = null
  filterHistorySource.value = 'ALL'
  searchKeyword.value = ''
  pagination.current = 1
  loadData()
}, { immediate: true })
onMounted(loadUserList)
</script>

<style scoped>
.summary-bar {
  display: flex;
  gap: 24px;
  margin-bottom: 20px;
  padding: 16px 24px;
  background: var(--workbench-surface-raised);
  border-radius: 12px;
  border: 1px solid #e4e7ed;
}
.summary-item { display: flex; align-items: center; gap: 10px; }
.summary-item.income strong { color: #10b981; font-size: 18px; font-weight: 700; }
.summary-item.expense strong { color: #ef4444; font-size: 18px; font-weight: 700; }
.sum-label {
  font-size: 12px;
  font-weight: 500;
  color: #9ca3af;
  background: #fff;
  padding: 3px 8px;
  border-radius: 20px;
  border: 1px solid #e4e7ed;
}

.text-income { color: #10b981; font-weight: 700; }
.text-expense { color: #ef4444; font-weight: 700; }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }

@media (max-width: 767px) {
  .summary-bar {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 14px;
    padding: 10px;
  }
  .summary-item {
    min-width: 0;
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
  .summary-item strong,
  .summary-item.income strong,
  .summary-item.expense strong {
    display: block;
    max-width: 100%;
    font-size: clamp(10px, 3.25vw, 14px) !important;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.06em;
    line-height: 1.25;
    white-space: nowrap;
  }
  .sum-label { padding: 1px 5px; }

}
</style>
