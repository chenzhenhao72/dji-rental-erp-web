<template>
  <PageFrame class="core-operation-page category-workbench">
    <PageHeader title="设备分类" description="维护机型分类、展示图、押金价格与扫码说明。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button type="primary" @click="handleAdd" v-permission="'category:create'">
            <el-icon><Plus /></el-icon>新增分类
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <FilterBar mobile-density="compact" apply-label="搜索" @apply="handleSearch" @reset="handleReset">
      <template #primary>
        <el-input
          v-model="searchKeyword"
          placeholder="搜索分类名称/编码"
          class="filter-keyword"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleReset"
        />
      </template>
    </FilterBar>

    <DataSurface body-mode="inset" title="分类台账" label="设备分类台账">
      <TableSkeleton :loading="loading" :rows="8">
      <el-table :data="tableData" border stripe>
      <el-table-column type="index" label="#" width="60" />
      <el-table-column prop="name" label="分类名称" />
      <el-table-column prop="code" label="分类编码" />
      <el-table-column prop="description" label="描述" show-overflow-tooltip />
      <el-table-column label="图片" width="120" align="center">
        <template #default="{ row }">
          <img v-if="row.image" :src="row.image" class="table-img" @click="previewImage(row.image)" />
          <span v-else class="table-img-placeholder">暂无</span>
        </template>
      </el-table-column>
      <el-table-column prop="depositPrice" label="押金价格" width="120" align="center">
        <template #default="{ row }">
          <span v-if="row.depositPrice != null">¥{{ row.depositPrice }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column prop="exchangePrice" label="换新价格" width="120" align="center">
        <template #default="{ row }">
          <span v-if="row.exchangePrice != null">¥{{ row.exchangePrice }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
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
            <el-tag v-if="isSyncReadOnly(row)" type="info" size="small">新站同步（只读）</el-tag>
            <el-button v-if="!isSyncReadOnly(row)" type="primary" link @click="handleEdit(row)" v-permission="{ allOf: ['category:query', 'category:update'] }">编辑</el-button>
            <el-button v-if="!isSyncReadOnly(row)" :type="row.status ? 'warning' : 'success'" link @click="handleToggleStatus(row)" v-permission="'category:update'">
              {{ row.status ? '禁用' : '启用' }}
            </el-button>
            <el-button v-if="!isSyncReadOnly(row)" type="danger" link @click="handleDelete(row)" v-permission="'category:delete'">删除</el-button>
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

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="dialogVisible" :title="dialogTitle" width="92%" style="max-width: 720px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="分类编码" prop="code">
          <el-input v-model="form.code" placeholder="请输入分类编码" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入描述" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="true" :inactive-value="false" />
        </el-form-item>
        <el-form-item label="展示图">
          <el-upload
            :show-file-list="false"
            accept="image/*"
            action="/api/oss/upload"
            name="file"
            :on-success="handleUploadSuccess"
            :on-error="() => ElMessage.error('上传失败')"
          >
            <div v-if="!form.image" class="upload-box">
              <el-icon class="upload-box-icon"><Plus /></el-icon>
            </div>
            <div v-else class="upload-preview-wrap">
              <img :src="form.image" class="upload-preview" />
              <div class="upload-overlay">
                <div class="overlay-btns">
                  <el-tooltip content="预览" placement="top">
                    <el-icon class="overlay-btn" @click.stop="previewImage(form.image)"><ZoomIn /></el-icon>
                  </el-tooltip>
                  <el-tooltip content="删除" placement="top">
                    <el-icon class="overlay-btn btn-delete" @click.stop="form.image = ''"><Delete /></el-icon>
                  </el-tooltip>
                </div>
              </div>
            </div>
          </el-upload>
        </el-form-item>
        <el-form-item label="押金价格">
          <el-input-number v-model="form.depositPrice" :min="0" :precision="2" placeholder="请输入押金价格" style="width: 200px;" />
        </el-form-item>
        <el-form-item label="换新价格">
          <el-input-number v-model="form.exchangePrice" :min="0" :precision="2" placeholder="请输入换新价格" style="width: 200px;" />
        </el-form-item>
        <!-- 客户扫设备二维码后看到的内容，同机型所有设备共用 -->
        <el-form-item label="扫码说明">
          <template #label>
            <span class="guide-label">
              扫码说明
              <el-button link type="primary" size="small" class="guide-preview-btn" @click="openGuidePreview">
                <el-icon><View /></el-icon>效果预览
              </el-button>
            </span>
          </template>
          <GuideSectionsEditor
            v-model="form.guideSections"
            :categories="allCategories"
            :current-id="form.id"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 客户端效果预览：还原扫码落地页里「机型说明」部分的实际展示样式 -->
    <el-dialog v-model="guidePreviewVisible" title="客户扫码看到的效果" width="92%" class="workbench-sheet workbench-sheet--compact" style="max-width: 420px" append-to-body destroy-on-close>
      <div class="guide-phone">
        <div class="guide-phone-head">
          <div class="guide-phone-name">{{ form.name || '机型名称' }}</div>
          <div class="guide-phone-sn">机身编号 演示SN001</div>
        </div>

        <template v-if="previewSections.length">
          <template v-for="(section, si) in previewSections" :key="si">
            <div v-if="section.title" class="sec-title">{{ section.title }}</div>
            <div v-for="(block, bi) in section.blocks || []" :key="bi" class="blk">
              <div v-if="block.type === 'text'" class="rich">{{ block.content }}</div>
              <template v-else-if="block.type === 'video'">
                <video :src="block.url" class="blk-media" controls playsinline preload="metadata" />
                <div v-if="block.caption" class="blk-caption">{{ block.caption }}</div>
              </template>
              <template v-else-if="block.type === 'image'">
                <img :src="block.url" class="blk-media" @click="previewImage(block.url)" />
                <div v-if="block.caption" class="blk-caption">{{ block.caption }}</div>
              </template>
            </div>
          </template>
        </template>
        <div v-else class="guide-phone-empty">还没有内容，客户扫码后这里是空的。</div>
      </div>
    </el-dialog>

    <!-- 全屏图片遮罩 -->
    <div v-if="previewVisible" class="image-overlay" @click="closePreview">
      <img :src="previewUrl" class="overlay-img" @click.stop />
      <span class="overlay-close" @click="closePreview">✕</span>
    </div>
  </PageFrame>
</template>

<script setup>
import { isSyncReadOnly, syncReadOnlyMessage } from '@/utils/crossSiteSync'
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, ZoomIn, Delete, View } from '@element-plus/icons-vue'
import { getCategoryPage, getCategoryList, getCategory, addCategory, updateCategory, deleteCategory, toggleCategoryStatus } from '@/api/category'
import TableSkeleton from '@/components/TableSkeleton.vue'
import GuideSectionsEditor from '@/components/GuideSectionsEditor.vue'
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
// 仅供「从其他机型复制说明」使用，需要带上各分类已存的 guideSections
const allCategories = ref([])
const loading = ref(true)
const submitLoading = ref(false)
const searchKeyword = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })

// Dialog 状态
const dialogVisible = ref(false)
const dialogTitle = ref('新增分类')
const formRef = ref()

// 图片预览
const previewVisible = ref(false)
const previewUrl = ref('')

function previewImage(url) {
  previewUrl.value = url
  previewVisible.value = true
  document.body.style.overflow = 'hidden'
}

function closePreview() {
  previewVisible.value = false
  document.body.style.overflow = ''
}

// ============================================================
// 扫码说明 —— 客户端效果预览
// ============================================================
const guidePreviewVisible = ref(false)

const openGuidePreview = () => {
  guidePreviewVisible.value = true
}

/** 与客户扫码页（EquipmentScan.vue）同一套渲染规则：只认 text/image/video 三种块，
 *  空章节（无标题且无内容块）不展示，跟后端 buildGuideSections 的口径保持一致。 */
const previewSections = computed(() => {
  if (!form.guideSections) return []
  try {
    const arr = JSON.parse(form.guideSections)
    if (!Array.isArray(arr)) return []
    return arr
      .map(s => ({
        title: (s?.title || '').trim(),
        blocks: Array.isArray(s?.blocks) ? s.blocks.filter(b => b && b.type) : []
      }))
      .filter(s => s.title || s.blocks.length)
  } catch {
    return []
  }
})

async function handleUploadSuccess(res) {
  form.image = res.data?.url || ''
}

// 表单数据
const form = reactive({
  id: null,
  name: '',
  code: '',
  description: '',
  sort: 0,
  status: true,
  image: '',
  depositPrice: null,
  exchangePrice: null,
  usageGuide: '',
  paramTips: '',
  guideSections: ''
})

const rules = {
  name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入分类编码', trigger: 'blur' }]
}

// ============================================================
// 数据加载
// ============================================================
const loadData = async () => {
  loading.value = true
  try {
    const res = await getCategoryPage({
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
  // 重置表单为默认值
  Object.assign(form, { id: null, name: '', code: '', description: '', sort: 0, status: true, image: '', depositPrice: null, exchangePrice: null, usageGuide: '', paramTips: '', guideSections: '' })
  dialogTitle.value = '新增分类'
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    // 调详情接口，确保获取最新完整数据
    const res = await getCategory(row.id)
    Object.assign(form, res.data)
    dialogTitle.value = '编辑分类'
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
      await updateCategory(form)
      ElMessage.success('修改成功')
    } else {
      await addCategory(form)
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
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    await ElMessageBox.confirm(`确定删除分类 "${row.name}"？`, '确认删除', { type: 'warning' })
    await deleteCategory(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {}
}

// ============================================================
// 状态切换
// ============================================================
const handleToggleStatus = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  const newStatus = !row.status
  try {
    await toggleCategoryStatus(row.id, newStatus)
    row.status = newStatus
    ElMessage.success(newStatus ? '已启用' : '已禁用')
  } catch (e) {}
}

// ============================================================
// 初始化
// ============================================================
/** 复制功能要能读到别的机型已存的说明，所以单独拉一份全量分类 */
const loadAllCategories = async () => {
  try {
    const res = await getCategoryList()
    allCategories.value = res.data || []
  } catch {
    allCategories.value = []
  }
}

onMounted(() => {
  loadData()
  loadAllCategories()
})
</script>

<style scoped>
.filter-keyword { width: min(100%, 260px); }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
.upload-box {
  width: 100px;
  height: 100px;
  border: 2px dashed #d9d9d9;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color .2s, background .2s;
  background: #fafafa;
}
.upload-box:hover {
  border-color: #409eff;
  background: #ecf5ff;
}
.upload-box-icon {
  font-size: 28px;
  color: #c0c4cc;
}
.upload-box:hover .upload-box-icon {
  color: #409eff;
}
.upload-preview-wrap {
  position: relative;
  width: 100px;
  height: 100px;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}
.upload-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.upload-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,.45);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity .2s;
}
.upload-preview-wrap:hover .upload-overlay {
  opacity: 1;
}
.overlay-btns {
  display: flex;
  gap: 16px;
  align-items: center;
}
.overlay-btn {
  font-size: 22px;
  color: #fff;
  cursor: pointer;
  transition: transform .15s;
}
.overlay-btn:hover {
  transform: scale(1.2);
}
.overlay-btn.btn-delete:hover {
  color: #f56c6c;
}

.table-img {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
  transition: transform .15s;
  border: 1px solid #e8eaf0;
  display: inline-block;
  vertical-align: middle;
}
.table-img:hover {
  transform: scale(1.08);
}
.table-img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 6px;
  background: #f5f7fa;
  border: 1px dashed #dcdfe6;
  color: #c0c4cc;
  font-size: 12px;
  margin: 0 auto;
}

.image-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0,0,0,.8);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: zoom-out;
}
.overlay-img {
  max-width: 90vw;
  max-height: 90vh;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgba(0,0,0,.4);
  cursor: default;
}
.overlay-close {
  position: fixed;
  top: 24px;
  right: 32px;
  font-size: 28px;
  color: #fff;
  cursor: pointer;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255,255,255,.15);
  transition: background .2s;
}
.overlay-close:hover {
  background: rgba(255,255,255,.3);
}

.guide-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.guide-preview-btn {
  margin-left: 4px;
}

/* 还原 EquipmentScan.vue 客户视图里「机型说明」部分的实际样式，让预览所见即所得 */
.guide-phone {
  max-width: 360px;
  margin: 0 auto;
  background: #f4f7fb;
  border-radius: 14px;
  padding: 16px 14px 20px;
}
.guide-phone-head {
  padding-bottom: 12px;
  border-bottom: 1px solid #edf1f6;
}
.guide-phone-name {
  font-size: 17px;
  font-weight: 600;
  color: #172235;
}
.guide-phone-sn {
  margin-top: 3px;
  font-size: 12px;
  color: #8491a4;
}
.guide-phone-empty {
  margin-top: 16px;
  font-size: 13px;
  color: #8491a4;
  text-align: center;
}
.guide-phone .sec-title {
  margin: 18px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #526176;
}
.guide-phone .blk + .blk {
  margin-top: 10px;
}
.guide-phone .blk-media {
  width: 100%;
  border-radius: 8px;
  display: block;
  background: #000;
}
.guide-phone img.blk-media {
  cursor: zoom-in;
}
.guide-phone .blk-caption {
  margin-top: 5px;
  font-size: 12px;
  color: #8491a4;
  text-align: center;
}
.guide-phone .rich {
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.75;
  color: #172235;
  background: #fff;
  border-radius: 8px;
  padding: 12px 14px;
}
</style>
