<template>
  <el-dialog v-model="visible" title="设备二维码标签" width="92%" style="max-width: 380px" class="workbench-sheet workbench-sheet--focused workbench-sheet--label workbench-sheet--compact"
             destroy-on-close append-to-body>
    <div v-loading="loading" class="qr-label">
      <img v-if="imgUrl" :src="imgUrl" class="qr-img" alt="设备二维码" />
      <div class="qr-name">{{ data.name }}</div>
      <div class="qr-sn">{{ data.sn }}</div>
      <div class="qr-hint">微信扫码查看使用教程与归还时间</div>
    </div>
    <div class="qr-url">{{ url }}</div>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="downloading" @click="download">下载标签</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { getEquipmentQr, equipmentQrImageUrl } from '@/api/equipment'

const visible = ref(false)
const loading = ref(false)
const downloading = ref(false)
const url = ref('')
const imgUrl = ref('')
const data = reactive({ equipmentId: null, name: '', sn: '' })

/**
 * @param {{equipmentId:(number|string), name?:string, sn?:string}} payload
 */
const open = async (payload) => {
  if (!payload?.equipmentId) return
  Object.assign(data, {
    equipmentId: payload.equipmentId,
    name: payload.name || '',
    sn: payload.sn || ''
  })
  url.value = ''
  imgUrl.value = ''
  visible.value = true
  loading.value = true
  try {
    // 后端顺带给没有 token 的老设备补发，所以必须等接口返回再取图
    const res = await getEquipmentQr(data.equipmentId)
    url.value = res.data?.url || ''
    imgUrl.value = equipmentQrImageUrl(data.equipmentId, 320)
  } catch (e) {
    // 拦截器已弹过普通错误，这里只补鉴权类
    if (e?.isAuthError) ElMessage.error(e.message || '没有查看设备的权限')
    visible.value = false
  } finally {
    loading.value = false
  }
}

defineExpose({ open })

/**
 * 把二维码和文字合成一张 PNG 下载下来，直接丢给标签机或打印店即可。
 * <p>二维码与本站同源，画到 canvas 上不会污染，可以正常导出。</p>
 */
const download = async () => {
  if (!data.equipmentId) return
  downloading.value = true
  try {
    const W = 720
    const PAD = 40
    const QR = W - PAD * 2
    // 预览用的是 320px 小图，直接放大到 640 打印会发虚、影响扫码成功率，
    // 所以下载时按实际尺寸单独向后端要一张大图
    const qr = await loadImage(
      new URL(equipmentQrImageUrl(data.equipmentId, QR), window.location.origin).href
    )

    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = PAD + QR + 150
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // 二维码是硬边黑白块，关掉插值才不会糊
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(qr, PAD, PAD, QR, QR)
    ctx.imageSmoothingEnabled = true

    ctx.textAlign = 'center'
    const font = '"PingFang SC", "Microsoft YaHei", -apple-system, sans-serif'
    let y = PAD + QR + 46

    ctx.fillStyle = '#111827'
    ctx.font = `600 34px ${font}`
    ctx.fillText(fitText(ctx, data.name, W - PAD * 2), W / 2, y)

    y += 42
    ctx.fillStyle = '#374151'
    ctx.font = `28px ${font}`
    ctx.fillText(fitText(ctx, data.sn, W - PAD * 2), W / 2, y)

    y += 38
    ctx.fillStyle = '#9ca3af'
    ctx.font = `22px ${font}`
    ctx.fillText('微信扫码查看使用教程与归还时间', W / 2, y)

    const link = document.createElement('a')
    // 文件名带上 SN，批量下载后一眼能对上是哪台机器
    link.download = `${safeFileName(data.sn || 'label')}_${safeFileName(data.name)}.png`
      .replace(/_+\.png$/, '.png')
    link.href = canvas.toDataURL('image/png')
    link.click()
  } catch {
    ElMessage.error('标签生成失败，请重试')
  } finally {
    downloading.value = false
  }
}

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => reject(new Error('二维码加载失败'))
  img.src = src
})

/** 名称过长时截断加省略号，避免画到标签外面 */
const fitText = (ctx, text, maxWidth) => {
  let value = String(text || '')
  if (ctx.measureText(value).width <= maxWidth) return value
  while (value.length > 1 && ctx.measureText(value + '…').width > maxWidth) {
    value = value.slice(0, -1)
  }
  return value + '…'
}

const safeFileName = (s) => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_')
</script>

<style scoped>
.qr-label { text-align: center; padding: 8px 0 4px; }
.qr-img { width: 200px; height: 200px; display: block; margin: 0 auto 10px; }
.qr-name { font-size: 15px; font-weight: 600; color: var(--text-1); }
.qr-sn { font-size: 13px; color: var(--text-2); margin-top: 2px; }
.qr-hint { font-size: 11px; color: var(--text-3); margin-top: 6px; }
.qr-url {
  margin-top: 12px;
  padding: 8px 10px;
  background: var(--bg-page);
  border-radius: 6px;
  font-size: 11px;
  color: var(--text-3);
  word-break: break-all;
  text-align: center;
}
</style>
