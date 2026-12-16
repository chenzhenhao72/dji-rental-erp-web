<template>
  <PageFrame class="core-operation-page accessory-workbench">
    <PageHeader title="配件档案" description="维护随机配件库存、适配机型与单件租金。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'accessory:create'">
            <el-icon><Plus /></el-icon>新增配件
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar
      v-model:mobile-expanded="filtersExpanded"
      mobile-density="compact"
      :active-filter-count="filters.categoryId ? 1 : 0"
      @apply="loadData"
      @reset="handleReset"
    >
      <template #primary>
        <el-input
          v-model="filters.keyword"
          placeholder="搜索配件名称 / 编号"
          class="filter-keyword"
          clearable
          @keyup.enter="loadData"
          @clear="loadData"
        />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filters.categoryId" placeholder="适配机型" clearable class="filter-category" @change="loadData">
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </div>
      </template>
    </FilterBar>

    <DataSurface
      body-mode="inset"
      title="库存台账"
      label="配件库存台账"
      :data-contract-fields="accessoryFieldDescriptors.map(item => item.id).join(',')"
      :data-contract-actions="accessoryActionDescriptors.map(item => item.id).join(',')"
    >
      <TableSkeleton :loading="loading" :rows="6">
        <RecordCardList
          v-if="isMobile"
          :records="tableData"
          :fields="accessoryFieldDescriptors"
          :actions="permittedAccessoryActions"
          :context="{ fitText }"
          material="solid"
          label="配件卡片"
          @action="runAccessoryAction"
        >
          <template #header="{ row }">
            <div class="record-heading">
              <strong>{{ row.name }}</strong>
              <StatusBadge :label="row.status ? '启用' : '停用'" :tone="row.status ? 'success' : 'neutral'" />
            </div>
          </template>
          <template #field-availableQty="{ row }">
            <span :class="row.availableQty === 0 ? 'no-stock' : 'has-stock'">
              {{ row.availableQty }}<template v-if="row.availableQty === 0"> · 无可用库存</template>
            </span>
          </template>
        </RecordCardList>

        <el-table v-else :data="tableData" border stripe size="small">
        <el-table-column type="index" label="#" width="60" />
        <el-table-column prop="name" label="配件名称" min-width="140" />
        <el-table-column prop="sku" label="编号" min-width="120">
          <template #default="{ row }">{{ row.sku || '-' }}</template>
        </el-table-column>
        <el-table-column label="单价" width="100" align="center">
          <template #default="{ row }">¥{{ row.unitPrice }}</template>
        </el-table-column>
        <el-table-column label="库存" width="200" align="center">
          <template #default="{ row }">
            <div class="stock-row">
              <span>总 {{ row.totalQty }}</span>
              <span class="sep">/</span>
              <span>占用 {{ row.occupiedQty }}</span>
              <span class="sep">/</span>
              <!-- 可用为 0 时标红：这是接单时最需要一眼看到的信号 -->
              <span :class="row.availableQty === 0 ? 'no-stock' : 'has-stock'">可用 {{ row.availableQty }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="适配机型" min-width="200">
          <template #default="{ row }">{{ fitText(row) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.status ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
        <!-- 全局 .el-table .cell 是 nowrap + ellipsis，宽度不够时按钮会被省略号吃掉。
             两个文字按钮参照设备分类页留 180px -->
        <el-table-column label="操作" width="180" align="center" class-name="col-actions" label-class-name="col-actions">
          <template #default="{ row }">
            <el-button v-if="!isSyncReadOnly(row)" link type="primary" v-permission="'accessory:update'" @click="handleEdit(row)">编辑</el-button>
            <el-button v-if="!isSyncReadOnly(row)" link type="danger" v-permission="'accessory:delete'" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无配件" /></template>
        </el-table>
      </TableSkeleton>
    </DataSurface>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑配件' : '新增配件'" width="560px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="配件名称" prop="name">
          <el-input v-model="form.name" maxlength="64" placeholder="如：备用电池、ND 滤镜套装" />
        </el-form-item>
        <el-form-item label="配件编号">
          <el-input v-model="form.sku" maxlength="64" placeholder="选填，方便仓库对物" />
        </el-form-item>
        <el-form-item label="单件租金" prop="unitPrice">
          <el-input-number v-model="form.unitPrice" :min="0" :precision="2" :step="10" style="width: 100%;" />
          <div class="form-tip">会计入订单金额，并参与平台费、免押费和推广佣金的计算</div>
        </el-form-item>
        <el-form-item label="库存总数" prop="totalQty">
          <el-input-number v-model="form.totalQty" :min="0" :step="1" style="width: 100%;" />
          <div class="form-tip">
            填手上实际有多少件。可用量由系统按进行中的订单实时算，不需要手工扣减
          </div>
        </el-form-item>
        <el-form-item label="适配机型">
          <el-radio-group v-model="form.fitAll">
            <el-radio :value="true">全部机型通用</el-radio>
            <el-radio :value="false">仅指定机型</el-radio>
          </el-radio-group>
          <el-select
            v-if="!form.fitAll"
            v-model="form.categoryIds"
            multiple
            filterable
            placeholder="选择适配的机型"
            style="width: 100%; margin-top: 8px;"
          >
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" active-text="启用" inactive-text="停用" />
          <div class="form-tip">停用后新订单不能再选它，已有订单不受影响</div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="500" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { isSyncReadOnly, syncReadOnlyMessage } from '@/utils/crossSiteSync'
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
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
import { accessoryFieldDescriptors, accessoryActionDescriptors, hasDescriptorPermission } from '@/config/coreOperations'
import { getAccessoryList, addAccessory, updateAccessory, deleteAccessory } from '@/api/accessory'
import { getCategoryList } from '@/api/category'

const { isMobile } = useBreakpoint()
const userStore = useUserStore()
const permittedAccessoryActions = computed(() => accessoryActionDescriptors.filter(action => hasDescriptorPermission(action, userStore.permissions)))

const loading = ref(false)
const submitting = ref(false)
const tableData = ref([])
const categories = ref([])
const filters = reactive({ keyword: '', categoryId: null })
const filtersExpanded = ref(false)
let dataRequestSeq = 0
let categoryRequestSeq = 0

const dialogVisible = ref(false)
const formRef = ref()
const emptyForm = () => ({
  id: null, name: '', sku: '', unitPrice: 0, totalQty: 0,
  fitAll: true, categoryIds: [], status: true, remark: ''
})
const form = ref(emptyForm())

const rules = {
  name: [{ required: true, message: '请输入配件名称', trigger: 'blur' }],
  unitPrice: [{ required: true, message: '请输入单件租金', trigger: 'blur' }],
  totalQty: [{ required: true, message: '请输入库存总数', trigger: 'blur' }]
}

const fitText = (row) => {
  if (row.fitAll) return '全部机型通用'
  const names = row.categoryNames || []
  return names.length ? names.join('、') : '未指定机型'
}

const runAccessoryAction = (action, row) => {
  if (action.id === 'edit') handleEdit(row)
  if (action.id === 'delete') handleDelete(row)
}

const loadData = async () => {
  const requestSeq = ++dataRequestSeq
  const params = {
    keyword: filters.keyword || undefined,
    categoryId: filters.categoryId || undefined
  }
  loading.value = true
  try {
    const res = await getAccessoryList(params)
    if (requestSeq !== dataRequestSeq) return
    tableData.value = Array.isArray(res.data) ? res.data : []
  } catch {
    if (requestSeq !== dataRequestSeq) return
    tableData.value = []
  } finally {
    if (requestSeq === dataRequestSeq) loading.value = false
  }
}

const loadCategories = async () => {
  const requestSeq = ++categoryRequestSeq
  try {
    const res = await getCategoryList()
    if (requestSeq !== categoryRequestSeq) return
    categories.value = Array.isArray(res.data) ? res.data : []
  } catch {
    if (requestSeq !== categoryRequestSeq) return
    categories.value = []
  }
}

const handleReset = () => {
  filters.keyword = ''
  filters.categoryId = null
  loadData()
}

const handleAdd = () => {
  form.value = emptyForm()
  dialogVisible.value = true
}

const handleEdit = (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  form.value = {
    id: row.id,
    name: row.name,
    sku: row.sku || '',
    unitPrice: Number(row.unitPrice ?? 0),
    totalQty: Number(row.totalQty ?? 0),
    fitAll: !!row.fitAll,
    // 拷贝一份，免得在弹窗里改多选把表格行的数据也改了
    categoryIds: [...(row.categoryIds || [])],
    status: !!row.status,
    remark: row.remark || ''
  }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  if (!form.value.fitAll && !form.value.categoryIds.length) {
    ElMessage.warning('选择了「仅指定机型」，请至少勾选一个机型')
    return
  }
  submitting.value = true
  try {
    const payload = { ...form.value }
    // 通用件不需要提交机型，避免后端存下一批用不上的关联
    if (payload.fitAll) payload.categoryIds = []
    if (payload.id) {
      await updateAccessory(payload)
    } else {
      await addAccessory(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    await ElMessageBox.confirm(`确定删除配件「${row.name}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  await deleteAccessory(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(() => {
  loadCategories()
  loadData()
})
</script>

<style scoped>
.accessory-workbench { color: var(--workbench-text); }
.filter-keyword { width: min(100%, 260px); }
.filter-category { width: min(100%, 220px); }
.record-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
.record-heading strong { min-width: 0; overflow-wrap: anywhere; }
.form-tip {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
  margin-top: 4px;
}
.stock-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.stock-row .sep { color: var(--text-3); }
.has-stock { color: var(--success); font-weight: 600; }
.no-stock { color: var(--danger); font-weight: 600; }

</style>
