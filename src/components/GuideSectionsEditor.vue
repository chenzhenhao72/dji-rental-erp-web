<template>
  <div class="gse">
    <div v-if="!sections.length" class="gse-empty">
      还没有内容。点下面的按钮加一个章节，比如「使用教程」「参数建议」「常见问题」。
    </div>

    <div v-for="(section, si) in sections" :key="si" class="gse-section">
      <div class="gse-sec-head">
        <el-input
          v-model="section.title"
          placeholder="章节标题，例如：使用教程"
          size="default"
          class="gse-title"
        />
        <div class="gse-sec-ops">
          <el-button link :disabled="si === 0" @click="moveSection(si, -1)">上移</el-button>
          <el-button link :disabled="si === sections.length - 1" @click="moveSection(si, 1)">下移</el-button>
          <el-button link type="danger" @click="removeSection(si)">删除章节</el-button>
        </div>
      </div>

      <div v-for="(block, bi) in section.blocks" :key="bi" class="gse-block">
        <div class="gse-blk-head">
          <span class="gse-blk-type">{{ blockTypeText(block.type) }}</span>
          <div class="gse-blk-ops">
            <el-button link :disabled="bi === 0" @click="moveBlock(section, bi, -1)">上移</el-button>
            <el-button link :disabled="bi === section.blocks.length - 1" @click="moveBlock(section, bi, 1)">下移</el-button>
            <el-button link type="danger" @click="section.blocks.splice(bi, 1)">删除</el-button>
          </div>
        </div>

        <el-input
          v-if="block.type === 'text'"
          v-model="block.content"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="一段说明文字，换行会原样显示给客户"
        />

        <div v-else class="gse-media">
          <div v-if="block.url" class="gse-media-preview">
            <video v-if="block.type === 'video'" :src="block.url" controls preload="metadata" />
            <img v-else :src="block.url" />
          </div>
          <div class="gse-media-ops">
            <el-upload
              :show-file-list="false"
              :accept="block.type === 'video' ? 'video/*' : 'image/*'"
              :http-request="(opt) => uploadMedia(opt, block)"
            >
              <el-button size="small" :loading="block._uploading">
                {{ block._uploading
                  ? (block._stage || '处理中')
                  : (block.url ? '重新上传' : (block.type === 'video' ? '上传视频' : '上传图片')) }}
              </el-button>
            </el-upload>
            <el-progress
              v-if="block._uploading"
              :percentage="block._progress || 0"
              :stroke-width="4"
              class="gse-progress"
            />
          </div>
          <el-input
            v-model="block.caption"
            size="small"
            maxlength="80"
            placeholder="图注（选填）"
            class="gse-caption"
          />
        </div>
      </div>

      <div class="gse-add-block">
        <el-button size="small" @click="addBlock(section, 'text')">+ 文字</el-button>
        <el-button size="small" @click="addBlock(section, 'image')">+ 图片</el-button>
        <el-button size="small" @click="addBlock(section, 'video')">+ 视频</el-button>
      </div>
    </div>

    <div class="gse-footer">
      <el-button type="primary" plain @click="addSection()">+ 添加章节</el-button>
      <el-dropdown v-if="presets.length" @command="addSection">
        <el-button plain>常用章节<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="p in presets" :key="p" :command="p">{{ p }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <el-button v-if="copyableCategories.length" plain @click="copyVisible = true">从其他机型复制</el-button>
    </div>

    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="copyVisible" title="从其他机型复制说明" width="360px" append-to-body>
      <el-select v-model="copyFromId" placeholder="选择要复制的机型" style="width: 100%">
        <el-option v-for="c in copyableCategories" :key="c.id" :label="c.name" :value="c.id" />
      </el-select>
      <div class="gse-copy-tip">复制会追加到当前内容后面，不会覆盖已有章节。</div>
      <template #footer>
        <el-button @click="copyVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!copyFromId" @click="doCopy">复制</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { ArrowDown } from '@element-plus/icons-vue'
import { uploadFile } from '@/api/oss'
import { compressForUpload } from '@/utils/mediaCompress'

const props = defineProps({
  /** 存库的 JSON 字符串 */
  modelValue: { type: String, default: '' },
  /** 供「从其他机型复制」使用的分类列表，元素需含 id / name / guideSections */
  categories: { type: Array, default: () => [] },
  currentId: { type: [String, Number], default: null }
})
const emit = defineEmits(['update:modelValue'])

const presets = ['使用教程', '参数建议', '常见问题 / 注意事项', '归还流程', '客服联系方式']

const copyVisible = ref(false)
const copyFromId = ref(null)

/** 解析成功才用，脏数据按空处理，避免编辑器直接白屏 */
const parse = (raw) => {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.map(s => ({
      title: s?.title || '',
      blocks: Array.isArray(s?.blocks)
        ? s.blocks.filter(b => b && b.type).map(b => ({ ...b }))
        : []
    }))
  } catch {
    return []
  }
}

const sections = ref(parse(props.modelValue))

/**
 * 记住最后一次发出去的值，用来识别「回流」。
 * <p>不能用布尔标记：上传时会改 _uploading 这类临时字段，触发 sync 但序列化结果不变，
 * 父组件的值没变化 → 回流的 watch 不触发 → 标记一直挂着 true，
 * 之后真正的外部变更（比如切到另一个分类）就会被误当成回流吞掉。</p>
 */
let lastEmitted = props.modelValue || ''

/**
 * 回写给父组件。
 * <p>注意：这里不能把「标题为空且还没加内容块」的章节过滤掉——刚点「添加章节」时
 * 它正是这个状态，一过滤就等于刚加完就被删，界面上表现为点了没反应。
 * 空章节由后端解析时忽略，不会存成脏数据。</p>
 */
const sync = () => {
  const payload = sections.value.map(s => ({
    title: (s.title || '').trim(),
    blocks: (s.blocks || [])
      .map(b => {
        if (b.type === 'text') {
          return { type: 'text', content: b.content || '' }
        }
        return {
          type: b.type,
          url: b.url || '',
          ...((b.caption || '').trim() ? { caption: b.caption.trim() } : {})
        }
      })
  }))
  const json = payload.length ? JSON.stringify(payload) : ''
  lastEmitted = json
  emit('update:modelValue', json)
}

// 编辑器内容变化频繁，统一在这里回写，避免每个输入框都挂 watch
watch(sections, sync, { deep: true })

watch(() => props.modelValue, (val) => {
  // 自己刚发出去的那一份不用理，否则会把正在编辑的内容覆盖回去
  if ((val || '') === lastEmitted) return
  // 外部换了一条分类记录（打开另一个编辑弹窗）时重新载入
  lastEmitted = val || ''
  sections.value = parse(val)
})

const copyableCategories = computed(() =>
  (props.categories || []).filter(c =>
    String(c.id) !== String(props.currentId) && c.guideSections
  )
)

const blockTypeText = (t) => ({ text: '文字', image: '图片', video: '视频' }[t] || t)

const addSection = (title = '') => {
  sections.value.push({ title: typeof title === 'string' ? title : '', blocks: [] })
}
const removeSection = (i) => sections.value.splice(i, 1)
const moveSection = (i, delta) => {
  const target = i + delta
  const [item] = sections.value.splice(i, 1)
  sections.value.splice(target, 0, item)
}
const addBlock = (section, type) => {
  section.blocks.push(type === 'text' ? { type, content: '' } : { type, url: '', caption: '' })
}
const moveBlock = (section, i, delta) => {
  const target = i + delta
  const [item] = section.blocks.splice(i, 1)
  section.blocks.splice(target, 0, item)
}

/**
 * 走 OSS 直传：视频文件普遍几十上百 MB，经服务器中转容易超时也占带宽。
 * uploadFile 内部会先取预签名地址再 PUT 到 OSS。
 */
const uploadMedia = async ({ file }, block) => {
  block._uploading = true
  block._progress = 0
  block._stage = '压缩中'
  try {
    // 教程素材同样先压缩，减少 OSS 占用；压缩失败会原样返回，不影响上传
    const source = await compressForUpload(file, {
      onProgress: (pct) => { block._progress = Math.round(pct / 2) }
    })
    block._stage = '上传中'
    const res = await uploadFile(source, (e) => {
      // axios 给的是原始进度事件，这里换算成百分比
      if (e?.total) block._progress = 50 + Math.round((e.loaded * 50) / e.total)
    })
    block.url = res?.data?.url || ''
    if (!block.url) ElMessage.error('上传成功但没有拿到文件地址，请重试')
  } catch (e) {
    ElMessage.error(e?.message || '上传失败，请重试')
  } finally {
    block._uploading = false
    block._stage = ''
  }
}

const doCopy = () => {
  const from = (props.categories || []).find(c => String(c.id) === String(copyFromId.value))
  const copied = parse(from?.guideSections)
  if (!copied.length) {
    ElMessage.warning('该机型没有可复制的内容')
    return
  }
  // 追加而不是覆盖，避免手滑清掉已经写好的章节
  sections.value = sections.value.concat(copied)
  copyVisible.value = false
  copyFromId.value = null
  ElMessage.success(`已复制 ${copied.length} 个章节`)
}
</script>

<style scoped>
.gse-empty {
  font-size: 13px;
  color: var(--text-3);
  padding: 10px 12px;
  background: var(--bg-page);
  border-radius: 6px;
}
.gse-section {
  border: 1px solid var(--border-light);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;
}
.gse-sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.gse-title {
  flex: 1;
  min-width: 160px;
}
.gse-sec-ops {
  display: flex;
  gap: 2px;
}
.gse-block {
  margin-top: 10px;
  padding: 8px 10px;
  background: var(--bg-page);
  border-radius: 6px;
}
.gse-blk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.gse-blk-type {
  font-size: 12px;
  color: var(--text-3);
}
.gse-blk-ops {
  display: flex;
  gap: 2px;
}
.gse-media-preview img,
.gse-media-preview video {
  max-width: 100%;
  max-height: 180px;
  border-radius: 6px;
  display: block;
  margin-bottom: 8px;
  background: #000;
}
.gse-media-ops {
  display: flex;
  align-items: center;
  gap: 10px;
}
.gse-progress {
  flex: 1;
}
.gse-caption {
  margin-top: 8px;
}
.gse-add-block {
  margin-top: 10px;
  display: flex;
  gap: 6px;
}
.gse-footer {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.gse-copy-tip {
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
