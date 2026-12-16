<template>
  <PageFrame class="core-operation-page logistics-workbench">
    <PageHeader title="物流公司" description="维护承运商资料、启停状态与顺丰查询尾号顺序。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button @click="openSfConfig" v-permission="'logistics-company:update'">
            <el-icon><Setting /></el-icon>顺丰尾号配置
          </el-button>
          <el-button type="primary" @click="handleAdd" v-permission="'logistics-company:create'">
            <el-icon><Plus /></el-icon>新增物流公司
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar mobile-density="compact" apply-label="搜索" @apply="handleSearch" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索名称/编码"
          class="filter-keyword"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <DataSurface
      body-mode="inset"
      title="承运商台账"
      label="物流公司台账"
      :data-contract-fields="logisticsFieldDescriptors.map(item => item.id).join(',')"
      :data-contract-actions="logisticsActionDescriptors.map(item => item.id).join(',')"
    >
      <TableSkeleton :loading="loading" :rows="8">
        <RecordCardList
          v-if="isMobile"
          :records="tableData"
          :fields="logisticsFieldDescriptors"
          :actions="permittedLogisticsActions"
          :action-label-resolver="logisticsActionLabel"
          material="solid"
          label="物流公司卡片"
          @action="runLogisticsAction"
        >
          <template #header="{ row }">
            <div class="record-heading">
              <div><strong>{{ row.name }}</strong><span class="mono">{{ row.code }}</span></div>
              <StatusBadge :label="row.status ? '启用' : '禁用'" :tone="row.status ? 'success' : 'danger'" />
            </div>
          </template>
        </RecordCardList>

        <el-table v-else :data="tableData" border stripe size="small">
      <el-table-column type="index" label="#" width="60" />
      <el-table-column prop="name" label="公司名称" show-overflow-tooltip width="130" />
      <el-table-column prop="code" label="编码" width="80" align="center" />
      <el-table-column prop="contact" label="联系人" width="100" />
      <el-table-column prop="mobile" label="联系电话" width="110" />
      <el-table-column prop="address" label="地址" show-overflow-tooltip />
      <el-table-column prop="description" label="备注" show-overflow-tooltip width="270" />
      <el-table-column prop="sort" label="排序" width="80" align="center" />
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status ? 'success' : 'danger'" size="small">
            {{ row.status ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" align="center">
        <template #default="{ row }">
          <span class="action-cell">
            <el-button type="primary" link @click="handleEdit(row)" v-permission="{ allOf: ['logistics-company:query', 'logistics-company:update'] }">编辑</el-button>
            <el-button :type="row.status ? 'warning' : 'success'" link @click="handleToggleStatus(row)" v-permission="'logistics-company:update'">
              {{ row.status ? '禁用' : '启用' }}
            </el-button>
            <el-button type="danger" link @click="handleDelete(row)" v-permission="'logistics-company:delete'">删除</el-button>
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
      @size-change="loadData"
      @current-change="loadData"
    />

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="550px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="公司名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入公司名称" />
        </el-form-item>
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" placeholder="请输入编码" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="form.contact" placeholder="请输入联系人" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="form.mobile" placeholder="请输入联系电话" />
        </el-form-item>
        <el-form-item label="地址">
          <el-input v-model="form.address" placeholder="请输入地址" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入备注" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="true" :inactive-value="false" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="sfConfigVisible" title="顺丰尾号配置" width="520px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-alert type="info" :closable="false" show-icon
        title="系统会按填写顺序逐个尝试查询顺丰物流。CUSTOMER 表示订单客户手机号后四位。" />
      <el-form ref="sfConfigFormRef" :model="sfConfigForm" :rules="sfConfigRules" label-width="90px" class="sf-config-form">
        <el-form-item label="查询尾号" prop="sfPhoneSuffixes">
          <el-input v-model="sfConfigForm.sfPhoneSuffixes" type="textarea" :rows="4"
            placeholder="CUSTOMER" />
        </el-form-item>
        <el-form-item label="执行顺序">
          <ol class="strategy-preview" aria-label="顺丰查询尾号执行顺序">
            <li v-for="(token, index) in strategyTokens" :key="`${token}-${index}`">
              <span>{{ String(index + 1).padStart(2, '0') }}</span><strong>{{ token }}</strong>
            </li>
          </ol>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="sfConfigVisible = false">取消</el-button>
        <el-button type="primary" :loading="sfConfigSaving" @click="saveSfConfig">保存配置</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Setting } from '@element-plus/icons-vue'
import {
  getLogisticsPage,
  getLogisticsList,
  getLogistics,
  addLogistics,
  updateLogistics,
  deleteLogistics,
  toggleLogisticsStatus
} from '@/api/logistics'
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
import { logisticsFieldDescriptors, logisticsActionDescriptors, hasDescriptorPermission } from '@/config/coreOperations'

const { isMobile } = useBreakpoint()
const userStore = useUserStore()
const permittedLogisticsActions = computed(() => logisticsActionDescriptors.filter(action => hasDescriptorPermission(action, userStore.permissions)))

// ============================================================
// 响应式数据
// ============================================================
const tableData = ref([])
const loading = ref(true)
const submitLoading = ref(false)
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })

const dialogVisible = ref(false)
const dialogTitle = ref('新增物流公司')
const formRef = ref()
const sfConfigVisible = ref(false)
const sfConfigSaving = ref(false)
const sfConfigFormRef = ref()
const sfCompany = ref(null)
const sfConfigForm = reactive({ sfPhoneSuffixes: '' })

const form = reactive({
  id: null,
  name: '',
  code: '',
  contact: '',
  mobile: '',
  address: '',
  description: '',
  sfPhoneSuffixes: '',
  sort: 0,
  status: true
})

const rules = {
  name: [{ required: true, message: '请输入公司名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
}

const validateSfStrategy = (_rule, value, callback) => {
  const tokens = String(value || '').split(/[,，;；\s]+/).filter(Boolean)
  if (!tokens.length) return callback(new Error('请配置顺丰查询尾号'))
  if (tokens.some(token => !/^\d{4}$/.test(token) && token.toUpperCase() !== 'CUSTOMER')) {
    return callback(new Error('每项只能是4位数字或 CUSTOMER'))
  }
  callback()
}

const sfConfigRules = {
  sfPhoneSuffixes: [{
    validator: validateSfStrategy,
    trigger: 'blur'
  }]
}

const strategyPreview = computed(() => String(sfConfigForm.sfPhoneSuffixes || '')
  .split(/[,，;；\s]+/)
  .filter(Boolean)
  .map(token => token.toUpperCase() === 'CUSTOMER' ? '客户手机号后四位' : token)
  .join(' → ') || '请填写查询尾号')
const strategyTokens = computed(() => strategyPreview.value === '请填写查询尾号' ? [] : strategyPreview.value.split(' → '))
const logisticsActionLabel = (action, row) => action.id === 'toggle' ? (row.status ? '禁用' : '启用') : action.label
const runLogisticsAction = (action, row) => {
  if (action.id === 'edit') handleEdit(row)
  if (action.id === 'toggle') handleToggleStatus(row)
  if (action.id === 'delete') handleDelete(row)
}

// ============================================================
// 数据加载
// ============================================================
const loadData = async () => {
  loading.value = true
  try {
    const res = await getLogisticsPage({
      current: pagination.current,
      size: pagination.size,
      keyword: searchKeyword.value
    })
    tableData.value = res.data.records
    pagination.total = Number(res.data.total) || 0
  } catch (e) {
    // 错误已由 request 拦截器统一处理
  } finally {
    loading.value = false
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
  pagination.current = 1
  loadData()
}

// ============================================================
// 新增 / 编辑
// ============================================================
const handleAdd = () => {
  Object.assign(form, { id: null, name: '', code: '', contact: '', mobile: '', address: '', description: '', sfPhoneSuffixes: '', sort: 0, status: true })
  dialogTitle.value = '新增物流公司'
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  try {
    const res = await getLogistics(row.id)
    Object.assign(form, res.data)
    dialogTitle.value = '编辑物流公司'
    dialogVisible.value = true
  } catch (e) {
    ElMessage.error('加载数据失败')
  }
}

const openSfConfig = async () => {
  try {
    const res = await getLogisticsList()
    const company = (res.data || []).find(item => String(item.code || '').toUpperCase() === 'SF')
    if (!company) {
      ElMessage.error('请先新增编码为 SF 的顺丰物流公司')
      return
    }
    sfCompany.value = company
    sfConfigForm.sfPhoneSuffixes = company.sfPhoneSuffixes || 'CUSTOMER'
    sfConfigVisible.value = true
  } catch (e) {
    // 错误已由 request 拦截器处理
  }
}

const saveSfConfig = async () => {
  await sfConfigFormRef.value.validate()
  sfConfigSaving.value = true
  try {
    await updateLogistics({ ...sfCompany.value, sfPhoneSuffixes: sfConfigForm.sfPhoneSuffixes })
    sfConfigVisible.value = false
    ElMessage.success('顺丰尾号配置已保存')
  } finally {
    sfConfigSaving.value = false
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitLoading.value = true
  try {
    if (form.id) {
      await updateLogistics(form)
      ElMessage.success('修改成功')
    } else {
      await addLogistics(form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    // 错误已由 request 拦截器处理
  } finally {
    submitLoading.value = false
  }
}

// ============================================================
// 删除
// ============================================================
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除物流公司 "${row.name}"？`, '确认删除', { type: 'warning' })
    await deleteLogistics(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {}
}

// ============================================================
// 状态切换
// ============================================================
const handleToggleStatus = async (row) => {
  const newStatus = !row.status
  try {
    await toggleLogisticsStatus(row.id, newStatus)
    row.status = newStatus
    ElMessage.success(newStatus ? '已启用' : '已禁用')
  } catch (e) {}
}

// ============================================================
// 初始化
// ============================================================
onMounted(() => {
  loadData()
})
</script>

<style scoped>
.logistics-workbench { color: var(--workbench-text); }
.filter-keyword { width: min(100%, 260px); }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
.sf-config-form { margin-top: 20px; }
.strategy-preview { width: 100%; margin: 0; padding: 0; list-style: none; color: var(--workbench-text); }
.strategy-preview li { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 8px; padding: 7px 0; border-bottom: 1px solid var(--workbench-divider); }
.strategy-preview li span { color: var(--workbench-text-muted); font-variant-numeric: tabular-nums; }
.record-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.record-heading > div { display: flex; min-width: 0; flex-direction: column; }
.mono { color: var(--workbench-text-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
</style>
