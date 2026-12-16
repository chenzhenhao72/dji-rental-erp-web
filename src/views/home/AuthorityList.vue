<template>
  <PageFrame class="core-operation-page authority-workbench">
    <PageHeader title="权限管理" description="维护菜单与按钮权限的树形层级。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'authority:create'">
            <el-icon><Plus /></el-icon>新增权限
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <DataSurface title="权限树" label="权限树形表格" body-mode="inset" mobile-inset>
      <TableSkeleton v-if="loading" :rows="8" />
      <template v-else>
    <el-table
      data-mobile-card-opt-out
      :data="tableData"
      border stripe
      row-key="id"
      default-expand-all
      :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
    >
      <el-table-column prop="name" label="名称" min-width="160" />
      <el-table-column prop="permission" label="权限标识" width="180" />
      <el-table-column prop="path" label="路由路径" width="160" />
      <el-table-column prop="type" label="类型" width="90" align="center">
        <template #default="{ row }">
          <el-tag :type="row.type === 1 ? 'primary' : 'warning'" size="small">
            {{ row.type === 1 ? '菜单' : '按钮' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="icon" label="图标" width="90" align="center" />
      <el-table-column prop="sort" label="排序" width="80" align="center" />
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status ? 'success' : 'danger'" size="small">
            {{ row.status ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" align="center">
        <template #default="{ row }">
          <span class="action-cell" v-if="!isProtected(row)">
            <el-button :type="row.status ? 'warning' : 'success'" link @click="handleToggleStatus(row)" v-permission="'authority:update'">
              {{ row.status ? '禁用' : '启用' }}
            </el-button>
          </span>
          <span v-else class="action-cell" style="color:#999;font-size:12px">核心模块</span>
        </template>
      </el-table-column>
    </el-table>
      </template>
    </DataSurface>

    <el-dialog class="workbench-sheet workbench-sheet--standard" v-model="dialogVisible" :title="dialogTitle" width="500px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入名称" />
        </el-form-item>
        <el-form-item label="权限标识" prop="permission">
          <el-input v-model="form.permission" placeholder="如 user:list" />
        </el-form-item>
        <el-form-item label="路由路径">
          <el-input v-model="form.path" placeholder="如 /user/list" />
        </el-form-item>
        <el-form-item label="图标">
          <el-input v-model="form.icon" placeholder="Element Plus 图标名" />
        </el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="form.type">
            <el-radio :label="1">菜单</el-radio>
            <el-radio :label="2">按钮</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="父级">
          <el-tree-select
            v-model="form.parentId"
            :data="treeData"
            :props="{ children: 'children', label: 'name', value: 'id' }"
            placeholder="选择父级（留空为根菜单）"
            clearable
            check-strictly
            filterable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="1" :max="999" />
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
  </PageFrame>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getAuthorityTree, getAuthority, addAuthority, updateAuthority, deleteAuthority, toggleAuthorityStatus } from '@/api/authority'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import DataSurface from '@/components/ui/DataSurface.vue'

const tableData = ref([])
const treeData = ref([])
const loading = ref(true)
const submitLoading = ref(false)

const dialogVisible = ref(false)
const dialogTitle = ref('新增权限')
const formRef = ref()

const form = reactive({
  id: null,
  name: '',
  permission: '',
  path: '',
  icon: '',
  type: 1,
  parentId: null,
  sort: 1,
  status: true
})

const rules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  permission: [{ required: true, message: '请输入权限标识', trigger: 'blur' }]
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await getAuthorityTree()
    tableData.value = res.data || []
    treeData.value = res.data || []
  } catch (e) {
  } finally {
    loading.value = false
  }
}

const protectedModules = ['authority', 'role']
const isProtected = (row) => {
  return protectedModules.some(m => row.permission === m + ':*' || row.permission?.startsWith(m + ':'))
}

const handleAdd = () => {
  Object.assign(form, { id: null, name: '', permission: '', path: '', icon: '', type: 1, parentId: null, sort: 1, status: true })
  dialogTitle.value = '新增权限'
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  try {
    const res = await getAuthority(row.id)
    Object.assign(form, { ...res.data })
    dialogTitle.value = '编辑权限'
    dialogVisible.value = true
  } catch (e) {
    ElMessage.error('加载数据失败')
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitLoading.value = true
  try {
    if (form.id) {
      await updateAuthority(form)
      ElMessage.success('修改成功')
    } else {
      await addAuthority(form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
  } finally {
    submitLoading.value = false
  }
}

const handleToggleStatus = async (row) => {
  const newStatus = !row.status
  try {
    await toggleAuthorityStatus(row.id, newStatus)
    ElMessage.success(newStatus ? '已启用' : '已禁用')
    loadData()
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除 "${row.name}"？`, '确认删除', { type: 'warning' })
    await deleteAuthority(String(row.id))
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {}
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
</style>
