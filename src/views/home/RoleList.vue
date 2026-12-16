<template>
  <PageFrame class="core-operation-page role-workbench">
    <PageHeader title="角色管理" description="维护角色定义、状态与权限分配。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'role:create'">
            <el-icon><Plus /></el-icon>新增角色
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar mobile-density="compact" apply-label="搜索" @apply="handleSearch" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索角色名称"
          class="filter-keyword"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <DataSurface body-mode="inset" title="角色台账" label="角色管理台账">
      <TableSkeleton :loading="loading" :rows="8">
      <el-table :data="tableData" border stripe class="role-card-table">
      <el-table-column type="index" label="#" width="60" />
      <el-table-column prop="name" label="角色名称" />
      <el-table-column prop="code" label="角色编码" />
      <el-table-column prop="description" label="描述" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="70" align="center" />
      <el-table-column prop="status" label="状态" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status ? 'success' : 'danger'" size="small">
            {{ row.status ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="280" align="center">
        <template #default="{ row }">
          <span class="action-cell">
            <el-button type="primary" link @click="handleEdit(row)" v-permission="{ allOf: ['role:query', 'role:update'] }">编辑</el-button>
            <el-button type="success" link @click="handlePermission(row)" v-permission="'role:assignAuthorities'">分配权限</el-button>
            <el-button type="danger" link @click="handleDelete(row)" v-permission="'role:delete'">删除</el-button>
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

    <el-dialog class="workbench-sheet workbench-sheet--standard" v-model="dialogVisible" :title="dialogTitle" width="500px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入角色名称" />
        </el-form-item>
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" placeholder="请输入角色编码" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入描述" />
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

    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="permDialogVisible" title="分配权限" width="400px" destroy-on-close>
      <el-tree
        ref="permTreeRef"
        :data="permTreeData"
        :props="permTreeProps"
        show-checkbox
        node-key="id"
        default-expand-all
        :check-strictly="false"
      />
      <template #footer>
        <el-button @click="permDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="permLoading" @click="handleAssignPerm">确定</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getRolePage, addRole, updateRole, getRole, deleteRole, getRoleAuthorities, assignRoleAuthorities } from '@/api/role'
import { getAuthorityTree } from '@/api/authority'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const tableData = ref([])
const loading = ref(true)
const submitLoading = ref(false)
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })

const dialogVisible = ref(false)
const dialogTitle = ref('新增角色')
const formRef = ref()

const form = reactive({
  id: null,
  name: '',
  code: '',
  description: '',
  sort: 1,
  status: true
})

const rules = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入角色编码', trigger: 'blur' }]
}

const permDialogVisible = ref(false)
const permTreeRef = ref()
const permTreeData = ref([])
const permLoading = ref(false)
const currentRoleId = ref(null)
const permTreeProps = { children: 'children', label: 'name' }

const loadData = async () => {
  loading.value = true
  try {
    const res = await getRolePage({
      current: pagination.current,
      size: pagination.size,
      keyword: searchKeyword.value
    })
    tableData.value = res.data.records
    pagination.total = Number(res.data.total) || 0
  } catch (e) {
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
  Object.assign(form, { id: null, name: '', code: '', description: '', sort: 1, status: true })
  dialogTitle.value = '新增角色'
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  try {
    const res = await getRole(row.id)
    Object.assign(form, { ...res.data })
    dialogTitle.value = '编辑角色'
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
      await updateRole(form)
      ElMessage.success('修改成功')
    } else {
      await addRole(form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
  } finally {
    submitLoading.value = false
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除角色 "${row.name}"？`, '确认删除', { type: 'warning' })
    await deleteRole(String(row.id))
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {}
}

const handlePermission = async (row) => {
  currentRoleId.value = row.id
  try {
    const [treeRes, authRes] = await Promise.all([
      getAuthorityTree(),
      getRoleAuthorities(row.id)
    ])
    permTreeData.value = treeRes.data || []
    permDialogVisible.value = true
    await nextTick()
    permTreeRef.value.setCheckedKeys(authRes.data || [])
  } catch (e) {
    ElMessage.error('加载权限数据失败')
  }
}

const handleAssignPerm = async () => {
  const checkedKeys = permTreeRef.value.getCheckedKeys()
  permLoading.value = true
  try {
    await assignRoleAuthorities(currentRoleId.value, checkedKeys)
    ElMessage.success('权限分配成功')
    permDialogVisible.value = false
  } catch (e) {
  } finally {
    permLoading.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.filter-keyword { width: min(100%, 260px); }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
</style>
