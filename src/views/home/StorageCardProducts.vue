<template>
  <PageFrame class="core-operation-page storage-card-products-workbench">
    <PageHeader title="商品明细" description="维护存储卡预设商品名称、规格型号及建议售价。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button :loading="loading" @click="loadData"><el-icon><Refresh /></el-icon>刷新</el-button>
          <el-button type="primary" v-permission="'storage-card:product:update'" @click="handleAdd">
            <el-icon><Plus /></el-icon>新增商品规格
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar
      v-model:mobile-expanded="filtersExpanded"
      mobile-density="compact"
      :active-filter-count="activeFilterCount"
      apply-label="查询"
      :loading="loading"
      @apply="handleSearch"
      @reset="handleReset"
    >
      <template #primary>
        <el-input
          v-model="filters.keyword"
          placeholder="搜索商品名称 / 规格型号"
          class="filter-keyword"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filters.status" placeholder="启用状态" clearable @change="handleSearch">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </div>
      </template>
    </FilterBar>

    <DataSurface title="规格列表" label="存储卡商品规格列表" body-mode="inset">
      <TableSkeleton :loading="loading" :rows="6">
        <div v-if="isMobile" class="sc-product-mobile-list">
          <article v-for="row in tableData" :key="row.id" class="sc-product-card" :class="{ 'is-disabled': !row.status }">
            <header class="sc-product-card__head">
              <div>
                <strong>{{ row.productName }}</strong>
                <small>{{ row.specification }}</small>
              </div>
              <el-tag :type="row.status ? 'success' : 'info'" effect="light">{{ row.status ? '启用' : '停用' }}</el-tag>
            </header>
            <dl class="sc-product-card__facts">
              <div><dt>建议售价</dt><dd>¥{{ money(row.suggestedPrice) }}</dd></div>
              <div v-if="canFinance"><dt>参考成本</dt><dd>{{ row.defaultCost == null ? '未填' : `¥${money(row.defaultCost)}` }}</dd></div>
              <div><dt>显示排序</dt><dd>{{ row.sort ?? 0 }}</dd></div>
              <div v-if="row.remark"><dt>备注说明</dt><dd class="breakable">{{ row.remark }}</dd></div>
            </dl>
            <div class="sc-product-card__actions"><el-button v-permission="'storage-card:product:update'" @click="openBindings(row)">闲鱼绑定</el-button>
              <el-button v-permission="'storage-card:product:update'" @click="handleEdit(row)">编辑</el-button>
              <el-button v-permission="'storage-card:product:update'" type="danger" plain @click="handleDelete(row)">删除</el-button>
            </div>
          </article>
          <el-empty v-if="!tableData.length" description="暂无存储卡商品规格记录" />
        </div>

        <el-table v-else :data="tableData" border stripe row-key="id" class="sc-product-table">
          <el-table-column label="商品名称" prop="productName" min-width="180">
            <template #default="{ row }"><strong>{{ row.productName }}</strong></template>
          </el-table-column>
          <el-table-column label="规格型号" prop="specification" min-width="140">
            <template #default="{ row }"><el-tag effect="plain">{{ row.specification }}</el-tag></template>
          </el-table-column>
          <el-table-column label="建议单价" width="130" align="right">
            <template #default="{ row }">¥{{ money(row.suggestedPrice) }}</template>
          </el-table-column>
          <el-table-column v-if="canFinance" label="参考成本" width="130" align="right">
            <template #default="{ row }">{{ row.defaultCost == null ? '—' : `¥${money(row.defaultCost)}` }}</template>
          </el-table-column>
          <el-table-column label="排序" prop="sort" width="90" align="center" />
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status ? 'success' : 'info'">{{ row.status ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="备注说明" prop="remark" min-width="160">
            <template #default="{ row }">{{ row.remark || '—' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }">
              <div class="sc-product-table-actions">
                <el-button link type="primary" v-permission="'storage-card:product:update'" @click="openBindings(row)">闲鱼绑定</el-button>
                <el-button link type="primary" v-permission="'storage-card:product:update'" @click="handleEdit(row)">编辑</el-button>
                <el-button link type="danger" v-permission="'storage-card:product:update'" @click="handleDelete(row)">删除</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </TableSkeleton>
    </DataSurface>

    <el-dialog v-model="bindingOpen" title="闲鱼成交规格绑定" width="min(620px, 96vw)" class="workbench-sheet workbench-sheet--standard">
      <p>{{ targetProduct.productName }} · {{ targetProduct.specification }}</p>
      <el-input v-model.trim="binding.accountId" placeholder="已授权的店铺账号 ID"/>
      <el-input v-model.trim="binding.item" placeholder="闲鱼商品链接或商品编号"/>
      <el-input v-model.trim="binding.spec" placeholder="成交规格原文，例如 256GB；不要填商品标题"/>
      <el-button @click="addBinding" type="primary">保存绑定</el-button>
      <div v-for="b in bindings" :key="JSON.stringify(b)">{{ b.accountId }} · {{ b.itemId }} · {{ b.spec }} <el-button link @click="removeBinding(b)">解除</el-button></div>
      <el-divider>最近待核对记录（两店）</el-divider>
      <div v-for="r in reviews" :key="r.accountId+r.orderNo+r.reason">{{ r.orderNo }} · {{ r.reason }}</div>
    </el-dialog>

    <PaginationBar
      v-if="pagination.total > 0"
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[20, 50, 100]"
      @current-change=loadData
      @size-change=loadData
    />

    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑商品规格' : '新增商品规格'"
      width="min(560px, 94vw)"
      class="workbench-sheet workbench-sheet--standard"
      destroy-on-close
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="商品名称" prop="productName" required>
          <el-input v-model="form.productName" placeholder="例如：闪迪高速卡 / 大疆专用TF卡" maxlength="200" />
        </el-form-item>
        <el-form-item label="规格型号" prop="specification" required>
          <el-input v-model="form.specification" placeholder="例如：128GB V30 A2" maxlength="100" />
        </el-form-item>
        <div class="sc-product-form-row">
          <el-form-item label="建议销售单价" prop="suggestedPrice">
            <el-input-number v-model="form.suggestedPrice" :min="0" :precision="3" :step="1" controls-position="right" style="width:100%" />
          </el-form-item>
          <el-form-item v-if="canFinance" label="参考成本(管理员可见)" prop="defaultCost">
            <el-input-number v-model="form.defaultCost" :min="0" :precision="3" :step="1" controls-position="right" style="width:100%" />
          </el-form-item>
        </div>
        <div class="sc-product-form-row">
          <el-form-item label="显示排序" prop="sort">
            <el-input-number v-model="form.sort" :min="0" :precision="0" controls-position="right" style="width:100%" />
          </el-form-item>
          <el-form-item label="启用状态">
            <el-switch v-model="form.status" active-text="启用" inactive-text="停用" />
          </el-form-item>
        </div>
        <el-form-item label="备注说明">
          <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="500" placeholder="可选填其他描述信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import { useBreakpoint } from '@/composables/useBreakpoint'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import TableSkeleton from '@/components/TableSkeleton.vue'
import { getStorageCardProductPage, createStorageCardProduct, updateStorageCardProduct, deleteStorageCardProduct } from '@/api/storageCard'
import { formatStorageCardAmount, isStorageCardAdmin } from '@/utils/storageCard'

import request from '@/utils/request'
const bindingOpen=ref(false),targetProduct=ref({}),bindings=ref([]),reviews=ref([])
const binding=reactive({accountId:'',item:'',spec:''})
const bindingApi='/api/storage-card/seller-bindings'
async function reloadBindings(){bindings.value=(await request.get(bindingApi,{params:{productId:targetProduct.value.id}})).data||[]}
async function openBindings(row){targetProduct.value=row;binding.item='';binding.spec='';bindings.value=[];reviews.value=[];await reloadBindings();reviews.value=(await request.get(bindingApi+'/reviews')).data||[];bindingOpen.value=true}
async function addBinding(){
 let id=binding.item
 if(!/^\d+$/.test(id)){try{let u=new URL(id);if(!['www.goofish.com','goofish.com','2.taobao.com'].includes(u.hostname))throw Error();id=u.searchParams.get('id')||''}catch{return ElMessage.warning('请填写商品编号或完整闲鱼商品链接')}}
 if(!/^\d+$/.test(id)||!binding.spec)return ElMessage.warning('请核对商品编号和成交规格')
 await request.post(bindingApi,{accountId:binding.accountId,itemId:id,spec:binding.spec,productId:targetProduct.value.id});await reloadBindings()
}
async function removeBinding(b){await ElMessageBox.confirm('解除后此规格将不再自动入账，已有台账不变。');await request.delete(bindingApi,{params:{...b,productId:targetProduct.value.id}});await reloadBindings()}
const userStore = useUserStore()
const { isMobile } = useBreakpoint()
const canFinance = computed(() => isStorageCardAdmin(userStore.userInfo, userStore.permissions))
const loading = ref(false), saving = ref(false), filtersExpanded = ref(false)
const tableData = ref([])
const pagination = reactive({ current: 1, size: 20, total: 0 })
const filters = reactive({ keyword: '', status: '' })
const activeFilterCount = computed(() => (filters.status !== '' && filters.status !== null ? 1 : 0))

const dialogVisible = ref(false), isEdit = ref(false), editId = ref(null)
const formRef = ref(null)
const form = reactive({ productName: '', specification: '', suggestedPrice: 0, defaultCost: null, sort: 0, status: true, remark: '' })
const rules = {
  productName: [{ required: true, message: '请输入商品名称', trigger: 'blur' }],
  specification: [{ required: true, message: '请输入规格型号', trigger: 'blur' }]
}

const money = val => formatStorageCardAmount(val)

async function loadData() {
  loading.value = true
  try {
    const params = { current: pagination.current, size: pagination.size }
    if (filters.keyword.trim()) params.keyword = filters.keyword.trim()
    if (filters.status !== '' && filters.status !== null) params.status = filters.status
    const res = await getStorageCardProductPage(params)
    tableData.value = res.data?.records || []
    pagination.total = Number(res.data?.total || 0)
  } catch (err) {
    ElMessage.error(err?.message || '加载商品规格列表失败')
  } finally {
    loading.value = false
  }
}

function handleSearch() { pagination.current = 1; loadData() }
function handleReset() { filters.keyword = ''; filters.status = ''; handleSearch() }

function handleAdd() {
  isEdit.value = false; editId.value = null
  Object.assign(form, { productName: '', specification: '', suggestedPrice: 0, defaultCost: null, sort: 0, status: true, remark: '' })
  dialogVisible.value = true
}

function handleEdit(row) {
  isEdit.value = true; editId.value = row.id
  Object.assign(form, {
    productName: row.productName,
    specification: row.specification,
    suggestedPrice: Number(row.suggestedPrice || 0),
    defaultCost: row.defaultCost == null ? null : Number(row.defaultCost),
    sort: row.sort || 0,
    status: Boolean(row.status),
    remark: row.remark || ''
  })
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    saving.value = true
    try {
      const payload = { ...form }
      if (isEdit.value) {
        await updateStorageCardProduct(editId.value, payload)
        ElMessage.success('商品规格已更新')
      } else {
        await createStorageCardProduct(payload)
        ElMessage.success('商品规格已创建')
      }
      dialogVisible.value = false
      loadData()
    } catch (err) {
      ElMessage.error(err?.message || '保存失败')
    } finally {
      saving.value = false
    }
  })
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除商品规格 "${row.productName} ${row.specification}" 吗？`, '删除确认', { type: 'warning' })
    await deleteStorageCardProduct(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) { /* ignore cancel */ }
}

onMounted(() => { loadData() })
</script>

<style scoped>
.storage-card-products-workbench { min-width: 0; }
.sc-product-table-actions { display: flex; gap: 8px; align-items: center; }
.sc-product-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.sc-product-mobile-list { display: grid; gap: 12px; }
.sc-product-card { padding: 14px; border: 1px solid var(--workbench-border, #dbe3ed); border-radius: 12px; background: var(--workbench-surface, #fff); }
.sc-product-card.is-disabled { opacity: 0.7; }
.sc-product-card__head { display: flex; justify-content: space-between; align-items: flex-start; }
.sc-product-card__head strong { display: block; font-size: 15px; }
.sc-product-card__head small { color: var(--workbench-text-muted, #718096); font-size: 12px; }
.sc-product-card__facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 12px 0; font-size: 13px; }
.sc-product-card__facts dt { color: var(--workbench-text-muted, #718096); font-size: 11px; }
.sc-product-card__facts dd { margin: 2px 0 0; }
.sc-product-card__actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }
.sc-product-card__actions :deep(.el-button) { min-height: 40px; }
@media (max-width: 767px) {
  .sc-product-form-row { grid-template-columns: 1fr; gap: 0; }
}
</style>
