<template>
  <PageFrame class="core-operation-page platform-workbench merchant-ledger">
    <PageHeader :title="copy.title" :description="copy.description" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="openPlatform()" v-permission="permissions.create">
            <el-icon><Plus /></el-icon>新增{{ copy.parent }}
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <DataSurface body-mode="inset" :title="`${copy.title}台账`" :label="`${copy.title}台账`">
      <TableSkeleton :loading="loading" :rows="8">
        <div v-if="isMobile" ref="mobileSortList" class="merchant-mobile-list" data-platform-sort-list>
          <section v-for="platform in tree" :key="String(platform.id)" class="merchant-platform-card" :data-platform-id="String(platform.id)">
            <header>
              <div class="platform-title-block">
                <button type="button" class="platform-drag-handle" aria-label="拖动调整平台顺序" title="拖动调整顺序" v-permission="permissions.update"><el-icon><Rank /></el-icon></button>
                <div><strong>{{ platform.name }}</strong><small>{{ platform.code || '-' }}</small><small v-if="isDeposit" class="platform-fixed-fee">每单固定免押费用：¥{{ fixedFeeText(platform.fixedFee) }}</small></div>
              </div>
              <div class="platform-actions">
                <el-button link type="primary" @click="openPlatform(platform)" v-permission="permissions.update">编辑</el-button>
                <el-button link type="danger" @click="removePlatform(platform)" v-permission="permissions.delete">删除</el-button>
              </div>
            </header>
            <div v-if="platform.merchants?.length" class="merchant-card-list">
              <article v-for="merchant in platform.merchants" :key="String(merchant.id)" class="merchant-card">
                <div class="merchant-card-title">
                  <strong>{{ merchant.name }}</strong>
                  <el-tag v-if="merchant.isDefault" type="success" size="small">默认</el-tag>
                  <el-tag v-else type="info" size="small">非默认</el-tag>
                </div>
                <dl>
                  <div><dt>归属用户</dt><dd>{{ merchant.ownerUserName || '-' }}</dd></div>
                  <div><dt>手续费率</dt><dd>{{ rateText(merchant.feeRate) }}</dd></div>
                  <div class="full"><dt>备注</dt><dd>{{ merchant.remark || '-' }}</dd></div>
                </dl>
                <footer data-mobile-record-actions>
                  <el-button @click="openMerchant(platform, merchant)" v-permission="permissions.update">编辑</el-button>
                  <el-button v-if="!merchant.isDefault" type="success" plain @click="makeDefault(merchant)" v-permission="permissions.update">设为默认</el-button>
                  <el-button v-if="!merchant.isDefault" type="danger" plain @click="removeMerchant(merchant)" v-permission="permissions.delete">删除</el-button>
                </footer>
              </article>
            </div>
            <el-empty v-else description="暂无商户" :image-size="48" />
            <el-button class="add-merchant-button" plain @click="openMerchant(platform)" v-permission="permissions.create">+ 新增商户</el-button>
          </section>
        </div>

        <el-table v-else :key="desktopTableRenderKey" ref="desktopPlatformTable" :data="tree" row-key="id" :expand-row-keys="expandedPlatformIds" border class="merchant-parent-table" @expand-change="handlePlatformExpand">
          <el-table-column type="expand">
            <template #default="{ row: platform }">
              <section class="merchant-subtable" :data-merchant-platform-id="String(platform.id)">
                <div class="merchant-subtable-head">
                  <div class="merchant-subtable-title">
                    <span class="merchant-subtable-kicker">商户档案</span>
                    <strong>{{ platform.name }}</strong>
                    <span class="merchant-subtable-count">{{ platform.merchants?.length || 0 }} 家</span>
                  </div>
                  <el-button class="merchant-subtable-add" type="primary" plain size="small" @click="openMerchant(platform)" v-permission="permissions.create">
                    <el-icon><Plus /></el-icon>新增商户
                  </el-button>
                </div>
                <div class="merchant-subtable-body">
                <el-table :data="platform.merchants || []" class="merchant-detail-table" border empty-text="暂无商户">
                  <el-table-column prop="name" label="商户名称" min-width="150" />
                  <el-table-column prop="ownerUserName" label="归属用户" min-width="120" />
                  <el-table-column label="手续费率" width="110"><template #default="{ row }">{{ rateText(row.feeRate) }}</template></el-table-column>
                  <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
                  <el-table-column label="默认" width="124" align="center"><template #default="{ row }"><span class="merchant-default-cell"><el-tag v-if="row.isDefault" class="merchant-default-tag" type="success" effect="light" size="small">默认商户</el-tag><span v-else class="merchant-normal-state">—</span></span></template></el-table-column>
                  <el-table-column label="操作" width="220" fixed="right"><template #default="{ row }">
                    <el-button link type="primary" @click="openMerchant(platform, row)" v-permission="permissions.update">编辑</el-button>
                    <el-button v-if="!row.isDefault" link type="success" @click="makeDefault(row)" v-permission="permissions.update">设为默认</el-button>
                    <el-button v-if="!row.isDefault" link type="danger" @click="removeMerchant(row)" v-permission="permissions.delete">删除</el-button>
                  </template></el-table-column>
                </el-table>
                </div>
              </section>
            </template>
          </el-table-column>
          <el-table-column :label="`${copy.parent}名称`" min-width="180">
            <template #default="{ row: platform }">
              <div class="platform-name-cell">
                <button type="button" class="platform-drag-handle" aria-label="拖动调整平台顺序" title="拖动调整顺序" v-permission="permissions.update"><el-icon><Rank /></el-icon></button>
                <span>{{ platform.name }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="code" label="平台代码" min-width="140" />
          <el-table-column v-if="isDeposit" label="每单固定费" width="150" align="right"><template #default="{ row }">¥{{ fixedFeeText(row.fixedFee) }}</template></el-table-column>
          <el-table-column label="商户数" width="100" align="center"><template #default="{ row }">{{ row.merchants?.length || 0 }}</template></el-table-column>
          <el-table-column label="操作" width="150" align="center"><template #default="{ row }">
            <el-button link type="primary" @click="openPlatform(row)" v-permission="permissions.update">编辑</el-button>
            <el-button link type="danger" @click="removePlatform(row)" v-permission="permissions.delete">删除</el-button>
          </template></el-table-column>
        </el-table>
      </TableSkeleton>
    </DataSurface>

    <el-dialog v-model="platformVisible" :title="platformForm.id ? `编辑${copy.parent}` : `新增${copy.parent}`" width="450px" class="workbench-sheet workbench-sheet--compact" destroy-on-close>
      <el-form ref="platformFormRef" :model="platformForm" :rules="platformRules" label-width="90px">
        <el-form-item :label="`${copy.parent}名称`" prop="name"><el-input v-model="platformForm.name" /></el-form-item>
        <el-form-item label="平台代码"><el-input v-model="platformForm.code" placeholder="留空则根据名称生成" /></el-form-item>
        <el-form-item v-if="isDeposit" label="每单免押固定费用（元）" prop="fixedFee">
          <el-input-number v-model="platformForm.fixedFee" :min="0" :max="999999999.999" :precision="3" :step="0.1" controls-position="right" style="width:100%" />
          <div class="field-help">每张新订单计一次；修改仅影响新订单。</div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="platformVisible=false">取消</el-button><el-button type="primary" :loading="saving" @click="savePlatform">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="merchantVisible" :title="merchantForm.id ? '编辑商户' : '新增商户'" width="520px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form ref="merchantFormRef" :model="merchantForm" :rules="merchantRules" label-width="100px">
        <el-form-item :label="copy.parent"><el-input :model-value="activePlatform?.name" disabled /></el-form-item>
        <el-form-item label="商户名称" prop="name"><el-input v-model="merchantForm.name" /></el-form-item>
        <el-form-item label="归属用户" prop="ownerUserId"><el-select v-model="merchantForm.ownerUserId" filterable style="width:100%"><el-option v-for="u in users" :key="String(u.id)" :label="u.name || u.username" :value="String(u.id)" /></el-select></el-form-item>
        <el-form-item label="手续费率" prop="feeRatePercent"><el-input-number v-model="merchantForm.feeRatePercent" :min="0" :max="100" :precision="2" :step="0.1" style="width:100%" /><div class="field-help">输入百分比，如 1.6 表示 1.6%</div></el-form-item>
        <el-form-item label="备注"><el-input v-model="merchantForm.remark" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="全局默认"><el-switch v-model="merchantForm.isDefault" :disabled="!!merchantForm.id && merchantForm.isDefault" active-text="新订单默认选择此商户" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="merchantVisible=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveMerchant">保存</el-button></template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Rank } from '@element-plus/icons-vue'
import Sortable from 'sortablejs'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { getUserSimpleList } from '@/api/user'
import * as operationApi from '@/api/platform'
import * as depositApi from '@/api/depositPlatform'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import TableSkeleton from '@/components/TableSkeleton.vue'

const props = defineProps({ mode: { type: String, required: true } })
const { isMobile } = useBreakpoint()
const isDeposit = computed(() => props.mode === 'deposit')
const copy = computed(() => isDeposit.value
  ? { title: '免押平台', parent: '免押平台', description: '按平台分类维护免押商户、每单固定费用、手续费率与全局默认商户。' }
  : { title: '运营平台', parent: '运营平台', description: '按平台分类维护运营商户、归属用户、手续费率与全局默认商户。' })
const permissions = computed(() => ({
  create: isDeposit.value ? 'deposit-platform:create' : 'platform:create',
  update: isDeposit.value ? 'deposit-platform:update' : 'platform:update',
  delete: isDeposit.value ? 'deposit-platform:delete' : 'platform:delete'
}))
const api = computed(() => isDeposit.value ? {
  tree: depositApi.getDepositPlatformTree, add: depositApi.addDepositPlatform, update: depositApi.updateDepositPlatform, remove: depositApi.deleteDepositPlatform,
  addMerchant: depositApi.addDepositPlatformMerchant, updateMerchant: depositApi.updateDepositPlatformMerchant,
  setDefault: depositApi.setDefaultDepositPlatformMerchant, removeMerchant: depositApi.deleteDepositPlatformMerchant, reorder: depositApi.reorderDepositPlatforms
} : {
  tree: operationApi.getPlatformTree, add: operationApi.addPlatform, update: operationApi.updatePlatform, remove: operationApi.deletePlatform,
  addMerchant: operationApi.addPlatformMerchant, updateMerchant: operationApi.updatePlatformMerchant,
  setDefault: operationApi.setDefaultPlatformMerchant, removeMerchant: operationApi.deletePlatformMerchant, reorder: operationApi.reorderPlatforms
})

const tree = ref([])
const mobileSortList = ref()
const desktopPlatformTable = ref()
const sorting = ref(false)
const expandedPlatformIds = ref([])
const desktopTableRenderKey = ref(0)
let platformSorter = null
const users = ref([])
const loading = ref(false)
const saving = ref(false)
const platformVisible = ref(false)
const merchantVisible = ref(false)
const platformFormRef = ref()
const merchantFormRef = ref()
const activePlatform = ref(null)
const platformForm = reactive({ id: null, name: '', code: '', fixedFee: 0 })
const merchantForm = reactive({ id: null, name: '', ownerUserId: null, feeRatePercent: null, remark: '', isDefault: false })
const platformRules = { name: [{ required: true, message: '请输入平台名称', trigger: 'blur' }] }
const merchantRules = {
  name: [{ required: true, message: '请输入商户名称', trigger: 'blur' }],
  ownerUserId: [{ required: true, message: '请选择归属用户', trigger: 'change' }],
  feeRatePercent: [{ required: true, message: '请输入手续费率', trigger: 'change' }]
}
const rateText = (rate) => `${(Number(rate || 0) * 100).toFixed(2)}%`
const fixedFeeText = (fee) => Number(fee || 0).toFixed(3)
const errorText = (e, fallback) => e?.data?.msg || e?.message || fallback

const load = async () => {
  loading.value = true
  try {
    const [treeRes, userRes] = await Promise.all([api.value.tree(), getUserSimpleList('active')])
    tree.value = treeRes?.data || []
    users.value = userRes?.data || []
  } catch (e) { ElMessage.error(errorText(e, '加载失败')) }
  finally { loading.value = false }
}
const destroyPlatformSorter = () => {
  if (platformSorter) { platformSorter.destroy(); platformSorter = null }
}
const platformSortRoot = () => isMobile.value
  ? mobileSortList.value
  : desktopPlatformTable.value?.$el?.querySelector('.el-table__body-wrapper tbody')
const handlePlatformExpand = (_platform, expandedRows) => {
  // Element Plus expands by row identity. Keep ids externally so a Sortable DOM
  // move cannot leave an expanded merchant row paired with a different platform.
  expandedPlatformIds.value = expandedRows.map(platform => String(platform.id))
}
const restoreDesktopPlatformTable = async () => {
  if (isMobile.value) return
  // Sortable moves DOM nodes directly. Even a drag that returns to the original
  // index has changed the table DOM outside Vue; recreate the table from tree so
  // an expanded row is always rendered directly below its own platform row.
  expandedPlatformIds.value = expandedPlatformIds.value.filter(id => tree.value.some(platform => String(platform.id) === id))
  desktopTableRenderKey.value += 1
  await nextTick()
  desktopPlatformTable.value?.doLayout?.()
}
const persistPlatformOrder = async (oldIndex, newIndex) => {
  if (sorting.value || oldIndex < 0 || newIndex < 0) {
    await restoreDesktopPlatformTable()
    return
  }
  if (oldIndex === newIndex) {
    await restoreDesktopPlatformTable()
    await nextTick()
    initPlatformSorter()
    return
  }
  const previous = tree.value.slice()
  const next = previous.slice()
  const [moved] = next.splice(oldIndex, 1)
  next.splice(newIndex, 0, moved)
  sorting.value = true
  tree.value = next
  try {
    await api.value.reorder({ ids: next.map(platform => String(platform.id)) })
    ElMessage.success('平台顺序已保存')
  } catch (e) {
    tree.value = previous
    ElMessage.error(errorText(e, '平台顺序保存失败，已恢复原顺序'))
  } finally {
    sorting.value = false
    await restoreDesktopPlatformTable()
    await nextTick()
    initPlatformSorter()
  }
}
const initPlatformSorter = () => {
  destroyPlatformSorter()
  const root = platformSortRoot()
  if (!root) return
  platformSorter = Sortable.create(root, {
    animation: 150,
    handle: '.platform-drag-handle',
    draggable: isMobile.value ? '[data-platform-id]' : '.el-table__row',
    filter: '.el-table__expanded-cell',
    onEnd: ({ oldDraggableIndex, newDraggableIndex }) => {
      persistPlatformOrder(oldDraggableIndex, newDraggableIndex)
    }
  })
}
const openPlatform = (row = null) => {
  Object.assign(platformForm, { id: row?.id ? String(row.id) : null, name: row?.name || '', code: row?.code || '', fixedFee: Number(row?.fixedFee ?? 0) })
  platformVisible.value = true
}
const savePlatform = async () => {
  await platformFormRef.value.validate()
  if (isDeposit.value && (!Number.isFinite(Number(platformForm.fixedFee)) || Number(platformForm.fixedFee) < 0 || Number(platformForm.fixedFee) * 1000 % 1 !== 0)) {
    ElMessage.error('每单固定免押费用须为非负金额，最多三位小数')
    return
  }
  saving.value = true
  const payload = { id: platformForm.id, name: platformForm.name, code: platformForm.code }
  if (isDeposit.value) payload.fixedFee = Number(platformForm.fixedFee || 0)
  try { await (platformForm.id ? api.value.update(payload) : api.value.add(payload)); platformVisible.value=false; ElMessage.success('保存成功'); await load() }
  catch (e) { ElMessage.error(errorText(e, '保存失败')) } finally { saving.value=false }
}
const removePlatform = async (row) => {
  try { await ElMessageBox.confirm(`确定删除${copy.value.parent}「${row.name}」？`, '确认删除', { type:'warning' }); await api.value.remove(row.id); ElMessage.success('删除成功'); await load() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(errorText(e, '删除失败')) }
}
const openMerchant = (platform, row = null) => {
  activePlatform.value = platform
  Object.assign(merchantForm, { id: row?.id ? String(row.id) : null, name: row?.name || '', ownerUserId: row?.ownerUserId ? String(row.ownerUserId) : null, feeRatePercent: row?.feeRate != null ? Number(row.feeRate)*100 : null, remark: row?.remark || '', isDefault: !!row?.isDefault })
  merchantVisible.value = true
}
const merchantPayload = () => ({ id: merchantForm.id, name: merchantForm.name, ownerUserId: merchantForm.ownerUserId, feeRate: Number(merchantForm.feeRatePercent)/100, remark: merchantForm.remark, isDefault: merchantForm.isDefault })
const saveMerchant = async () => {
  await merchantFormRef.value.validate(); saving.value=true
  try { await (merchantForm.id ? api.value.updateMerchant(merchantPayload()) : api.value.addMerchant(activePlatform.value.id, merchantPayload())); merchantVisible.value=false; ElMessage.success('商户保存成功'); await load() }
  catch (e) { ElMessage.error(errorText(e, '商户保存失败')) } finally { saving.value=false }
}
const makeDefault = async (row) => {
  try { await ElMessageBox.confirm(`将「${row.name}」设为全局默认商户？`, '设置默认', { type:'warning' }); await api.value.setDefault(row.id); ElMessage.success('默认商户已更新'); await load() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(errorText(e, '设置失败')) }
}
const removeMerchant = async (row) => {
  try { await ElMessageBox.confirm(`确定删除商户「${row.name}」？历史订单快照不受影响。`, '确认删除', { type:'warning' }); await api.value.removeMerchant(row.id); ElMessage.success('商户已删除'); await load() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(errorText(e, '删除失败')) }
}
watch([tree, isMobile], async () => {
  await nextTick()
  initPlatformSorter()
}, { flush: 'post' })
onMounted(load)
onBeforeUnmount(destroyPlatformSorter)
</script>

<style scoped>
.merchant-subtable { position:relative; margin:6px 10px 12px; padding:16px; overflow:hidden; border:1px solid color-mix(in srgb, var(--workbench-primary) 16%, var(--workbench-divider)); border-radius:16px; background:linear-gradient(135deg, color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-surface)) 0%, var(--workbench-surface) 54%); box-shadow:0 8px 20px color-mix(in srgb, var(--workbench-text) 5%, transparent), inset 0 1px 0 color-mix(in srgb, #fff 60%, transparent); }
.merchant-subtable::before { content:''; position:absolute; top:16px; bottom:16px; left:0; width:3px; border-radius:0 3px 3px 0; background:var(--workbench-primary); opacity:.82; }
.merchant-subtable-head { display:flex; align-items:center; justify-content:space-between; gap:16px; margin:0 0 13px 4px; }
.merchant-subtable-title { display:flex; align-items:center; min-width:0; gap:8px; }
.merchant-subtable-title strong { overflow:hidden; color:var(--workbench-text); font-size:14px; font-weight:750; text-overflow:ellipsis; white-space:nowrap; }
.merchant-subtable-kicker { display:inline-flex; flex:0 0 auto; align-items:center; height:22px; padding:0 8px; border:1px solid color-mix(in srgb, var(--workbench-primary) 20%, transparent); border-radius:7px; background:color-mix(in srgb, var(--workbench-primary) 9%, transparent); color:var(--workbench-primary); font-size:11px; font-weight:700; letter-spacing:.02em; }
.merchant-subtable-count { flex:0 0 auto; color:var(--text-3); font-size:12px; font-variant-numeric:tabular-nums; }
.merchant-subtable-add { min-height:30px; border-radius:8px; box-shadow:none; }
.merchant-subtable-add :deep(.el-icon) { margin-right:3px; font-size:14px; }
.merchant-subtable-body { overflow:hidden; border:1px solid color-mix(in srgb, var(--workbench-divider) 82%, transparent); border-radius:12px; background:var(--workbench-surface); }
.merchant-default-cell { display:flex; min-width:82px; align-items:center; justify-content:center; white-space:nowrap; }
.merchant-normal-state { color:var(--text-3); }
:deep(.merchant-parent-table .el-table__expanded-cell) { padding:0 !important; background:color-mix(in srgb, var(--workbench-surface-soft) 72%, transparent); }
:deep(.merchant-parent-table .el-table__expand-icon) { display:grid; width:28px; height:28px; place-items:center; border:1px solid color-mix(in srgb, var(--workbench-divider) 88%, transparent); border-radius:9px; background:var(--workbench-surface-raised); color:var(--text-3); transition-property:background-color,border-color,color,box-shadow; transition-duration:150ms; transition-timing-function:cubic-bezier(.2,0,0,1); }
:deep(.merchant-parent-table .el-table__expand-icon:hover) { border-color:color-mix(in srgb, var(--workbench-primary) 32%, var(--workbench-divider)); color:var(--workbench-primary); box-shadow:0 3px 8px color-mix(in srgb, var(--workbench-primary) 13%, transparent); }
:deep(.merchant-parent-table .el-table__expand-icon--expanded) { border-color:color-mix(in srgb, var(--workbench-primary) 26%, transparent); background:color-mix(in srgb, var(--workbench-primary) 10%, var(--workbench-surface)); color:var(--workbench-primary); }
:deep(.merchant-detail-table) { --el-table-border-color:color-mix(in srgb, var(--workbench-divider) 82%, transparent); --el-table-header-bg-color:color-mix(in srgb, var(--workbench-surface-soft) 86%, var(--workbench-surface)); --el-table-row-hover-bg-color:color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-surface)); }
:deep(.merchant-detail-table::before), :deep(.merchant-detail-table .el-table__inner-wrapper::before) { height:0; }
:deep(.merchant-detail-table th.el-table__cell) { height:42px; color:var(--text-3); font-size:12px; font-weight:650; }
:deep(.merchant-detail-table td.el-table__cell) { height:50px; color:var(--workbench-text); }
:deep(.merchant-detail-table .cell) { line-height:1.35; }
:deep(.merchant-default-tag) { border-radius:7px; font-weight:650; }
.merchant-mobile-list { display:grid; gap:12px; }
.merchant-platform-card { border:1px solid var(--workbench-divider); border-radius:14px; padding:12px; background:var(--workbench-surface); }
.merchant-platform-card > header { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; }
.platform-fixed-fee { color:var(--workbench-text-muted); font-variant-numeric:tabular-nums; }
.merchant-platform-card header small { display:block; color:var(--text-3); margin-top:3px; }
.platform-actions { display:flex; gap:4px; }
.platform-title-block, .platform-name-cell { display:flex; align-items:center; gap:8px; min-width:0; }
.platform-title-block > div { min-width:0; }
.platform-drag-handle { display:inline-grid; place-items:center; flex:0 0 32px; width:32px; height:32px; padding:0; border:1px solid var(--workbench-divider); border-radius:8px; color:var(--text-3); background:var(--workbench-surface-raised); cursor:grab; touch-action:none; }
.platform-drag-handle:active { cursor:grabbing; }
.platform-drag-handle:hover { color:var(--el-color-primary); border-color:var(--el-color-primary-light-5); }
:global(.sortable-ghost) { opacity:.45; }
:global(.sortable-chosen) { background:var(--workbench-surface-soft); }
.merchant-card-list { display:grid; gap:8px; }
.merchant-card { border:1px solid var(--workbench-divider); border-radius:12px; padding:11px; background:var(--workbench-surface-raised); }
.merchant-card-title { display:flex; justify-content:space-between; gap:8px; align-items:center; }
dl { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0; }
dl div { min-width:0; } dl .full { grid-column:1/-1; }
dt { font-size:11px; color:var(--text-3); } dd { margin:2px 0 0; font-size:13px; overflow-wrap:anywhere; }
.merchant-card footer { display:grid; grid-template-columns:repeat(auto-fit,minmax(72px,1fr)); gap:var(--mobile-record-action-gap); border-top:1px solid var(--workbench-divider); padding-top:10px; }
.add-merchant-button { width:100%; margin-top:10px; }
.field-help, .binding-note { color:var(--text-3); font-size:12px; }
@media (max-width:339px) { dl { grid-template-columns:1fr; } dl .full { grid-column:auto; } }
</style>
