<template>
  <PageFrame class="core-operation-page promoter-workbench">
    <PageHeader title="推广员管理" description="维护推广编号、佣金规则与公开查询凭证。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'promoter:create'">
            <el-icon><Plus /></el-icon>新增推广员
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar mobile-density="compact" apply-label="搜索" @apply="handleSearch" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="姓名/手机号/编号"
          clearable
          class="filter-keyword"
          @keyup.enter="handleSearch"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <DataSurface body-mode="inset" title="推广员台账" label="推广员管理台账">
      <TableSkeleton :loading="loading" :rows="8">
      <el-table :data="tableData" border stripe>
        <el-table-column prop="name" label="姓名" width="210" />
        <el-table-column prop="phone" label="手机号" width="125" />
        <el-table-column prop="code" label="推广编号" width="170" />
        <el-table-column label="涨价比例" width="105" align="center">
          <template #default="{ row }">
            {{ row.markupRate ? (Number(row.markupRate) * 100).toFixed(1) + '%' : '0%' }}
          </template>
        </el-table-column>
        <el-table-column label="佣金比例" width="105" align="center">
          <template #default="{ row }">
            {{ row.commissionRate ? (Number(row.commissionRate) * 100).toFixed(1) + '%' : '0%' }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="查询密码" width="110" align="center">
          <template #default="{ row }">
            <span style="font-family: monospace;">{{ row.queryPassword ? '••••' : '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" show-overflow-tooltip />
        <el-table-column prop="createTime" label="创建时间" width="190" />
        <el-table-column label="操作" width="130" align="center">
          <template #default="{ row }">
            <span class="action-cell">
              <el-button type="primary" link @click="handleEdit(row)" v-permission="'promoter:update'">编辑</el-button>
              <el-button type="danger" link @click="handleDelete(row)" v-permission="'promoter:delete'">删除</el-button>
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
      @size-change="loadData"
      @current-change="loadData"
    />

    <el-dialog class="workbench-sheet workbench-sheet--standard"
      v-model="dialogVisible"
      :title="isEdit ? '编辑推广员' : '新增推广员'"
      width="500px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="请输入推广员姓名" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="form.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="推广编号">
          <el-input v-model="form.code" placeholder="如 ABC123，用于生成推广链接" />
        </el-form-item>
        <el-form-item label="涨价比例">
          <el-input-number v-model="markupRatePercent" :min="0" :max="100" :precision="1" :step="1" style="width: 100%;" />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">设备租金涨价百分比，如 20 表示涨 20%</div>
        </el-form-item>
        <el-form-item label="佣金比例">
          <el-input-number v-model="commissionRatePercent" :min="0" :max="100" :precision="1" :step="0.5" style="width: 100%;" />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">推广员从总租金中抽成的百分比</div>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" />
        </el-form-item>
        <el-form-item label="查询密码">
          <el-input v-model="form.queryPassword" placeholder="推广员查询订单时需输入此密码" type="password" show-password />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">推广员在公开页面查询订单时需要输入的密码</div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="备注信息（选填）" type="textarea" :rows="3" />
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
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getPromoterPage, addPromoter, updatePromoter, deletePromoter } from '@/api/promoter'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const tableData = ref([])
const loading = ref(true)
const dialogVisible = ref(false)
const isEdit = ref(false)
const submitLoading = ref(false)
const formRef = ref()
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })

const form = reactive({
  id: null,
  name: '',
  phone: '',
  code: '',
  markupRate: null,
  commissionRate: null,
  status: 1,
  queryPassword: '',
  remark: ''
})

const markupRatePercent = computed({
  get: () => form.markupRate != null ? Number((Number(form.markupRate) * 100).toFixed(1)) : 0,
  set: (val) => { form.markupRate = val != null ? Number(val) / 100 : null }
})

const commissionRatePercent = computed({
  get: () => form.commissionRate != null ? Number((Number(form.commissionRate) * 100).toFixed(1)) : 0,
  set: (val) => { form.commissionRate = val != null ? Number(val) / 100 : null }
})

const rules = {
  name: [{ required: true, message: '请输入推广员姓名', trigger: 'blur' }]
}

const loadData = async () => {
  loading.value = true
  try {
    const params = {
      current: pagination.current,
      size: pagination.size
    }
    if (searchKeyword.value) params.keyword = searchKeyword.value
    const res = await getPromoterPage(params)
    tableData.value = res.data.records ?? []
    pagination.total = res.data.total ?? 0
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载推广员列表失败')
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pagination.current = 1
  loadData()
}

const handleReset = () => {
  searchKeyword.value = ''
  pagination.current = 1
  loadData()
}

const handleAdd = () => {
  isEdit.value = false
  Object.assign(form, { id: null, name: '', phone: '', code: '', markupRate: null, commissionRate: null, status: 1, queryPassword: '', remark: '' })
  dialogVisible.value = true
}

const handleEdit = (row) => {
  isEdit.value = true
  Object.assign(form, { ...row })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitLoading.value = true
  try {
    if (isEdit.value) {
      await updatePromoter(form)
      ElMessage.success('更新成功')
    } else {
      await addPromoter(form)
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

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除推广员「${row.name}」？`, '确认删除', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deletePromoter(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '删除失败')
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.filter-keyword { width: min(100%, 260px); }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; }
</style>
