<template>
  <PageFrame class="core-operation-page user-workbench">
    <PageHeader title="用户管理" description="维护运营账号、启停状态与角色权限。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'user:create'">
            <el-icon><Plus /></el-icon>新增用户
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <!-- 搜索栏 -->
    <FilterBar mobile-density="compact" apply-label="搜索" @apply="handleSearch" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索用户名/姓名"
          class="filter-keyword"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <!-- 数据表格 -->
    <DataSurface body-mode="inset" title="用户台账" label="用户管理台账">
      <TableSkeleton :loading="loading" :rows="8">
      <el-table :data="tableData" border stripe>
      <el-table-column type="index" label="#" width="60" />
      <el-table-column prop="username" label="用户名" />
      <el-table-column prop="name" label="姓名" />
      <el-table-column prop="sex" label="性别" width="80" align="center">
        <template #default="{ row }">{{ row.sex === 1 ? '男' : '女' }}</template>
      </el-table-column>
      <el-table-column prop="mobile" label="手机号" />
      <el-table-column prop="email" label="邮箱" />
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status ? 'success' : 'danger'" size="small">
            {{ row.status ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="260" align="center">
        <template #default="{ row }">
          <span class="action-cell">
            <el-button type="primary" link @click="handleEdit(row)" v-permission="{ allOf: ['user:query', 'user:update'] }">编辑</el-button>
            <el-button :type="row.status ? 'warning' : 'success'" link @click="handleToggleStatus(row)" v-permission="'user:update'">
              {{ row.status ? '禁用' : '启用' }}
            </el-button>
            <el-button type="primary" link @click="handleAssignRole(row)" v-permission="'user:assignRoles'">分配角色</el-button>
            <el-button type="danger" link @click="handleDelete(row)" v-permission="'user:delete'">删除</el-button>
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

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--standard" v-model="dialogVisible" :title="dialogTitle" width="500px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名" />
        </el-form-item>
        <!-- 密码字段：新增时必填，编辑时留空表示不修改 -->
        <el-form-item :label="form.id ? '新密码' : '密码'" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            :placeholder="form.id ? '留空则不修改' : '请输入密码'"
            show-password
          />
        </el-form-item>
        <el-form-item label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="性别" prop="sex">
          <el-radio-group v-model="form.sex">
            <el-radio :label="1">男</el-radio>
            <el-radio :label="2">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="手机号" prop="mobile">
          <el-input v-model="form.mobile" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="请输入邮箱" />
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

    <!-- 分配角色弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="roleDialogVisible" title="分配角色" width="400px" destroy-on-close>
      <el-checkbox-group v-model="checkedRoleIds">
        <div v-for="role in allRoles" :key="role.id" style="margin-bottom: 10px;">
          <el-checkbox :label="role.id" :key="role.id">{{ role.name }}</el-checkbox>
        </div>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="roleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="roleSubmitLoading" @click="handleSubmitRole">确定</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getUserPage, getUser, addUser, updateUser, deleteUser, toggleUserStatus, getUserRoles, assignUserRoles } from '@/api/user'
import TableSkeleton from '@/components/TableSkeleton.vue'
import { getRoleList } from '@/api/role'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

// ============================================================
// 响应式数据
// ============================================================
const tableData = ref([])
const loading = ref(true)
const submitLoading = ref(false)
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })

// Dialog
const dialogVisible = ref(false)
const dialogTitle = ref('新增用户')
const formRef = ref()

// 分配角色
const roleDialogVisible = ref(false)
const roleSubmitLoading = ref(false)
const checkedRoleIds = ref([])
const allRoles = ref([])
const currentRoleUserId = ref(null)
let editRequestSeq = 0
let formSubmitSeq = 0
let roleRequestSeq = 0
let roleSubmitSeq = 0

const form = reactive({
  id: null,
  username: '',
  password: '',
  name: '',
  sex: 1,
  mobile: '',
  email: '',
  status: true
})

const passwordStrong = (_rule, value, callback) => {
  if (!value && form.id) return callback()
  if (!value) return callback(new Error('请输入密码'))
  if (value.length < 8) return callback(new Error('密码至少8位'))
  if (!/[a-z]/.test(value)) return callback(new Error('需包含小写字母'))
  if (!/[A-Z]/.test(value)) return callback(new Error('需包含大写字母'))
  if (!/\d/.test(value)) return callback(new Error('需包含数字'))
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value)) return callback(new Error('需包含特殊字符'))
  callback()
}

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ validator: passwordStrong, trigger: 'blur' }],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }]
}

// ============================================================
// 数据加载
// ============================================================
let loadRequestSeq = 0
const loadData = async () => {
  const requestSeq = ++loadRequestSeq
  loading.value = true
  try {
    const res = await getUserPage({
      current: pagination.current,
      size: pagination.size,
      keyword: searchKeyword.value
    })
    if (requestSeq !== loadRequestSeq) return
    const data = res.data || {}
    tableData.value = Array.isArray(data.records) ? data.records : []
    pagination.total = Number(data.total) || 0
  } catch (e) {
    // 错误已由 request 拦截器统一处理
    if (requestSeq === loadRequestSeq) {
      tableData.value = []
      pagination.total = 0
    }
  } finally {
    if (requestSeq === loadRequestSeq) loading.value = false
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
  editRequestSeq++
  formSubmitSeq++
  submitLoading.value = false
  // 新增：清空 id 和密码（密码由后端设置默认值），其他字段置默认值
  Object.assign(form, { id: null, username: '', password: '', name: '', sex: 1, mobile: '', email: '', status: true })
  dialogTitle.value = '新增用户'
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  const requestSeq = ++editRequestSeq
  const requestedUserId = row.id
  formSubmitSeq++
  submitLoading.value = false
  try {
    const res = await getUser(requestedUserId)
    if (requestSeq !== editRequestSeq) return
    // 编辑时密码字段置空，表示不修改
    Object.assign(form, { ...res.data, password: '' })
    dialogTitle.value = '编辑用户'
    dialogVisible.value = true
  } catch (e) {
    if (requestSeq !== editRequestSeq) return
    ElMessage.error('加载数据失败')
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  const requestSeq = ++formSubmitSeq
  const requestedUserId = form.id
  const data = { ...form }
  submitLoading.value = true
  try {
    if (requestedUserId) {
      // 编辑时：若密码为空则从请求中移除
      if (!data.password) delete data.password
      await updateUser(data)
      if (requestSeq !== formSubmitSeq || form.id !== requestedUserId) {
        loadData()
        return
      }
      ElMessage.success('修改成功')
    } else {
      await addUser(data)
      if (requestSeq !== formSubmitSeq || form.id !== requestedUserId) {
        loadData()
        return
      }
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    // 错误已由 request 拦截器处理
  } finally {
    if (requestSeq === formSubmitSeq) submitLoading.value = false
  }
}

// ============================================================
// 删除
// ============================================================
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除用户 "${row.name}"？`, '确认删除', { type: 'warning' })
    await deleteUser(String(row.id))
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
    await toggleUserStatus(String(row.id), newStatus)
    row.status = newStatus
    ElMessage.success(newStatus ? '已启用' : '已禁用')
  } catch (e) {}
}

// ============================================================
// 分配角色
// ============================================================
const handleAssignRole = async (row) => {
  const requestSeq = ++roleRequestSeq
  const requestedUserId = row.id
  roleSubmitSeq++
  roleSubmitLoading.value = false
  currentRoleUserId.value = null
  checkedRoleIds.value = []
  allRoles.value = []
  try {
    const [roleRes, userRoleRes] = await Promise.all([
      getRoleList(),
      getUserRoles(requestedUserId)
    ])
    if (requestSeq !== roleRequestSeq) return
    currentRoleUserId.value = requestedUserId
    allRoles.value = Array.isArray(roleRes.data) ? roleRes.data : []
    checkedRoleIds.value = Array.isArray(userRoleRes.data) ? userRoleRes.data : []
    roleDialogVisible.value = true
  } catch (e) {
    if (requestSeq !== roleRequestSeq) return
    currentRoleUserId.value = null
    checkedRoleIds.value = []
    allRoles.value = []
    ElMessage.error('加载角色数据失败')
  }
}

const handleSubmitRole = async () => {
  const requestSeq = ++roleSubmitSeq
  const requestedUserId = currentRoleUserId.value
  const requestedRoleIds = [...checkedRoleIds.value]
  if (!requestedUserId) return
  roleSubmitLoading.value = true
  try {
    await assignUserRoles(requestedUserId, requestedRoleIds)
    if (requestSeq !== roleSubmitSeq || requestedUserId !== currentRoleUserId.value) return
    ElMessage.success('分配角色成功')
    roleDialogVisible.value = false
  } catch (e) {
  } finally {
    if (requestSeq === roleSubmitSeq) roleSubmitLoading.value = false
  }
}

// ============================================================
// 初始化
// ============================================================
onMounted(() => {
  loadData()
})
</script>

<style scoped>
.filter-keyword { width: min(100%, 260px); }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
</style>
