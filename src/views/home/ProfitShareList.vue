<template>
  <PageFrame class="core-operation-page profit-share-workbench">
    <PageHeader title="分账管理" description="维护分账组、成员与成本和利润分配比例。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button plain @click="$router.push('/profit-share/calculate')" v-permission="'profit-share:calculate'">查看分账记录</el-button>
          <el-button type="primary" @click="handleAddGroup" v-permission="'profit-share:create'">
            <el-icon><Plus /></el-icon>新增分账组
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <!-- 搜索栏 -->
    <FilterBar mobile-density="compact" apply-label="搜索" @apply="loadGroups" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索组名称"
          clearable
          style="width: 200px;"
          @keyup.enter="loadGroups"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <!-- 分账组列表 -->
    <DataSurface body-mode="inset" title="分账组台账" label="分账组台账">
      <TableSkeleton :loading="loading" :rows="8">
      <div v-if="isMobile" class="profit-share-mobile-list" aria-label="分账组卡片">
        <article v-for="row in groupList" :key="row.id" class="profit-share-mobile-card" data-profit-share-mobile-card data-mobile-record-card>
          <header>
            <strong>{{ row.name }}</strong>
            <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">{{ row.status === 1 ? '启用' : '禁用' }}</el-tag>
          </header>
          <dl data-mobile-card-facts>
            <div data-mobile-card-field data-mobile-span="full"><dt>备注</dt><dd>{{ row.remark || '-' }}</dd></div>
            <div data-mobile-card-field data-mobile-span="full"><dt>创建时间</dt><dd>{{ row.createTime || '-' }}</dd></div>
          </dl>
          <div class="profit-share-mobile-card__actions" data-mobile-record-actions>
            <el-button type="primary" @click="handleViewMembers(row)" v-permission="'profit-share:saveMembers'">成员管理</el-button>
            <el-button type="primary" @click="handleEditGroup(row)" v-permission="'profit-share:update'">编辑</el-button>
            <el-button type="danger" @click="handleDeleteGroup(row)" v-permission="'profit-share:delete'">删除</el-button>
          </div>
        </article>
      </div>
      <el-table v-else :data="groupList" border stripe style="margin-top: 12px;">
      <el-table-column prop="name" label="组名称" min-width="150" />
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
      <el-table-column prop="createTime" label="创建时间" width="190" align="center" />
      <el-table-column label="操作" width="270" align="center" fixed="right">
        <template #default="{ row }">
          <span style="display: flex; justify-content: center; gap: 1px;">
            <el-button type="primary" link style="font-size: 12px; min-height: 20px; padding: 0 4px;" @click="handleViewMembers(row)" v-permission="'profit-share:saveMembers'">成员管理</el-button>
            <el-button type="primary" link style="font-size: 12px; min-height: 20px; padding: 0 4px;" @click="handleEditGroup(row)" v-permission="'profit-share:update'">编辑</el-button>
            <el-button type="danger" link style="font-size: 12px; min-height: 20px; padding: 0 4px;" @click="handleDeleteGroup(row)" v-permission="'profit-share:delete'">删除</el-button>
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
      @size-change="loadGroups"
      @current-change="loadGroups"
    />

    <!-- 分账组编辑弹窗 -->
    <el-dialog v-model="groupDialogVisible" :title="groupDialogTitle" width="500px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form :model="groupForm" label-width="80px">
        <el-form-item label="组名称">
          <el-input v-model="groupForm.name" placeholder="如：A和B分账组" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="groupForm.status">
            <el-radio :label="1">启用</el-radio>
            <el-radio :label="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="groupForm.remark" type="textarea" :rows="2" placeholder="备注信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="groupDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveGroup">保存</el-button>
      </template>
    </el-dialog>

    <!-- 成员管理弹窗 -->
    <el-dialog v-model="memberDialogVisible" title="成员管理" width="750px" class="workbench-sheet profit-member-sheet workbench-sheet--wide" destroy-on-close>
      <div class="member-add-row">
        <el-select v-model="selectedUserId" placeholder="选择成员" size="default" style="width: 200px; margin-right: 8px;">
          <el-option v-for="u in availableUsers" :key="u.id" :label="u.name" :value="u.id" />
        </el-select>
        <el-button type="primary" size="default" @click="handleAddMember" :disabled="!selectedUserId">添加</el-button>
        <span style="margin-left: 16px; color: #888; font-size: 13px;">
          成本比例之和：<strong :style="{ color: costRatioSum === 1 ? '#67c23a' : '#f56c6c' }">{{ costRatioSum }}</strong>
          <span v-if="costRatioSum !== 1" style="color: #f56c6c;">（必须=1）</span>
          &nbsp;&nbsp;|&nbsp;&nbsp;
          利润比例之和：<strong :style="{ color: profitRatioSum === 1 ? '#67c23a' : '#f56c6c' }">{{ profitRatioSum }}</strong>
          <span v-if="profitRatioSum !== 1" style="color: #f56c6c;">（必须=1）</span>
        </span>
      </div>

      <el-table :data="memberList" border stripe>
        <el-table-column prop="userName" label="成员" width="120" />
        <el-table-column label="成本比例" width="190" align="center">
          <template #default="{ row, $index }">
            <el-input-number v-model="row.costRatio" :min="0" :max="1" :step="0.1" :precision="2" size="default" style="width: 160px;" @change="memberList[$index].costRatio = Number(row.costRatio.toFixed(2))" />
          </template>
        </el-table-column>
        <el-table-column label="利润比例" width="190" align="center">
          <template #default="{ row, $index }">
            <el-input-number v-model="row.profitRatio" :min="0" :max="1" :step="0.1" :precision="2" size="default" style="width: 160px;" @change="memberList[$index].profitRatio = Number(row.profitRatio.toFixed(2))" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center">
          <template #default="{ $index }">
            <el-button type="danger" link @click="memberList.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <el-button @click="memberDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="memberSaving" :disabled="memberSaving || costRatioSum !== 1 || profitRatioSum !== 1" @click="handleSaveMembers" v-permission="'profit-share:saveMembers'">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getProfitShareGroupList, addProfitShareGroup, updateProfitShareGroup, deleteProfitShareGroup, getProfitShareMemberList, saveProfitShareMembers } from '@/api/profitShare'
import { getUserList } from '@/api/user'
import TableSkeleton from '@/components/TableSkeleton.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const loading = ref(true)
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })
const groupList = ref([])
const groupDialogVisible = ref(false)
const groupDialogTitle = ref('')
const groupForm = ref({ id: null, name: '', status: 1, remark: '' })
const memberDialogVisible = ref(false)
const memberList = ref([])
const currentGroupId = ref(null)
const allUsers = ref([])
const selectedUserId = ref(null)
const memberSaving = ref(false)
const { isMobile } = useBreakpoint()
let groupRequestSeq = 0
let memberRequestSeq = 0
let memberSaveSeq = 0
let memberSaveQueue = Promise.resolve()

const costRatioSum = computed(() => {
  const sum = memberList.value.reduce((acc, m) => acc + Number(m.costRatio || 0), 0)
  return Number(sum.toFixed(2))
})

const profitRatioSum = computed(() => {
  const sum = memberList.value.reduce((acc, m) => acc + Number(m.profitRatio || 0), 0)
  return Number(sum.toFixed(2))
})

// 排除已添加的成员
const availableUsers = computed(() => {
  const addedIds = memberList.value.map(m => m.userId)
  return allUsers.value.filter(u => !addedIds.includes(u.id))
})

async function loadGroups() {
  const requestSeq = ++groupRequestSeq
  const params = { current: pagination.current, size: pagination.size, keyword: searchKeyword.value }
  loading.value = true
  try {
    const res = await getProfitShareGroupList(params)
    if (requestSeq !== groupRequestSeq) return
    const data = res.data || {}
    groupList.value = Array.isArray(data.records) ? data.records : []
    pagination.total = Number(data.total) || 0
  } catch {
    if (requestSeq !== groupRequestSeq) return
    groupList.value = []
    pagination.total = 0
  } finally {
    if (requestSeq === groupRequestSeq) loading.value = false
  }
}

function handleReset() {
  searchKeyword.value = ''
  loadGroups()
}

function handleAddGroup() {
  groupForm.value = { id: null, name: '', status: 1, remark: '' }
  groupDialogTitle.value = '新增分账组'
  groupDialogVisible.value = true
}

function handleEditGroup(row) {
  groupForm.value = { ...row }
  groupDialogTitle.value = '编辑分账组'
  groupDialogVisible.value = true
}

async function handleSaveGroup() {
  const action = groupForm.value.id ? updateProfitShareGroup : addProfitShareGroup
  await action(groupForm.value)
  ElMessage.success('保存成功')
  groupDialogVisible.value = false
  loadGroups()
}

async function handleDeleteGroup(row) {
  try {
    await ElMessageBox.confirm(`确定删除分账组"${row.name}"吗？`, '提示', { type: 'warning' })
    await deleteProfitShareGroup(row.id)
    ElMessage.success('删除成功')
    loadGroups()
  } catch (e) {}
}

async function handleViewMembers(row) {
  const requestSeq = ++memberRequestSeq
  const requestedGroupId = row.id
  memberSaveSeq++
  memberSaving.value = false
  currentGroupId.value = requestedGroupId
  memberList.value = []
  allUsers.value = []
  selectedUserId.value = null
  try {
    const [memberRes, userRes] = await Promise.all([
      getProfitShareMemberList(requestedGroupId),
      getUserList()
    ])
    if (requestSeq !== memberRequestSeq || requestedGroupId !== currentGroupId.value) return
    memberList.value = Array.isArray(memberRes.data) ? memberRes.data : []
    allUsers.value = Array.isArray(userRes.data) ? userRes.data : []
    memberDialogVisible.value = true
  } catch {
    if (requestSeq !== memberRequestSeq || requestedGroupId !== currentGroupId.value) return
    memberList.value = []
    allUsers.value = []
    currentGroupId.value = null
  }
}

function handleAddMember() {
  if (!selectedUserId.value) {
    ElMessage.warning('请先选择成员')
    return
  }
  const user = allUsers.value.find(u => u.id === selectedUserId.value)
  if (!user) return
  if (memberList.value.some(m => m.userId === user.id)) {
    ElMessage.warning('该成员已添加')
    return
  }
  memberList.value.push({ userId: user.id, userName: user.name, costRatio: 0, profitRatio: 0 })
  selectedUserId.value = null
}

async function handleSaveMembers() {
  if (memberSaving.value) return
  if (costRatioSum.value !== 1) {
    ElMessage.warning('成本比例之和必须等于1')
    return
  }
  if (profitRatioSum.value !== 1) {
    ElMessage.warning('利润比例之和必须等于1')
    return
  }
  const requestSeq = ++memberSaveSeq
  const requestedGroupId = currentGroupId.value
  const requestedMembers = memberList.value.map(member => ({ ...member }))
  if (!requestedGroupId) return
  memberSaving.value = true
  const saveOperation = memberSaveQueue
    .catch(() => undefined)
    .then(() => saveProfitShareMembers(requestedGroupId, requestedMembers))
  memberSaveQueue = saveOperation.catch(() => undefined)
  try {
    await saveOperation
    if (requestSeq !== memberSaveSeq || requestedGroupId !== currentGroupId.value) return
    ElMessage.success('保存成功')
    memberDialogVisible.value = false
  } finally {
    if (requestSeq === memberSaveSeq) memberSaving.value = false
  }
}

onMounted(() => { loadGroups() })
</script>

<style scoped>
.profit-share-mobile-list { display: grid; gap: 12px; margin-top: 12px; }
.profit-share-mobile-card { padding: 14px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background-color: var(--workbench-surface); background-image: none; box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent); }
.profit-share-mobile-card header { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.profit-share-mobile-card dl { margin: 10px 0 0; }
.profit-share-mobile-card dl > div { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; padding: 9px 0; border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 62%, transparent); }
.profit-share-mobile-card dt { color: var(--workbench-text-muted); font-size: 11px; }
.profit-share-mobile-card dd { min-width: 0; margin: 0; color: var(--workbench-text); font-size: 13px; overflow-wrap: anywhere; }
.profit-share-mobile-card__actions { margin-top: 12px; }
.member-add-row { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
@media (max-width: 767px) {
  .member-add-row { align-items: stretch; flex-direction: column; }
  .member-add-row :deep(.el-select), .member-add-row :deep(.el-button) { width: 100% !important; margin: 0 !important; min-height: 44px; }
  .profit-member-sheet :deep(.el-input-number) { width: 100% !important; }
}
</style>
