/**
 * 上传前的图片 / 视频压缩。
 *
 * <p>凭证类素材只要看清机身状况就够，原图原片直传会很快吃掉 OSS 空间。
 * 这里全部在浏览器端完成；视频通过 Dedicated Worker 中的 WebCodecs 转码，
 * 避免旧版 MediaRecorder 实时播放重录导致的后台暂停和长时间卡住。</p>
 *
 * <p>设计原则：<b>压缩失败一律回退原文件</b>。凭证是纠纷时的证据，
 * 宁可占空间也不能因为压缩出错把文件弄丢或弄坏。</p>
 */

/** 图片：最长边上限与质量。手机直出 3~5MB，压完通常 200~400KB */
const IMAGE_MAX_EDGE = 1600
const IMAGE_QUALITY = 0.8
/** 小于这个尺寸的图片没必要再压 */
const IMAGE_SKIP_BELOW = 300 * 1024

/** 视频：高度上限与码率。画质够看清划痕、包装即可 */
const VIDEO_MAX_HEIGHT = 720
const VIDEO_BITRATE = 1_200_000
const VIDEO_FRAME_RATE = 25
const VIDEO_SKIP_BELOW = 2 * 1024 * 1024
const VIDEO_COMPRESS_TIMEOUT = 8 * 60 * 1000

export const isImageFile = (file) => /^image\//i.test(file?.type || '')
export const isVideoFile = (file) => /^video\//i.test(file?.type || '')

/** 压缩后若反而更大（例如本来就是高压缩率的图），保留原文件 */
const pickSmaller = (original, compressed) =>
  compressed && compressed.size > 0 && compressed.size < original.size ? compressed : original

const renameExt = (name, ext) => `${String(name || 'file').replace(/\.[^.]+$/, '')}.${ext}`

/**
 * 压缩图片。
 * @returns {Promise<File>} 压缩后的文件；任何环节失败都返回原文件
 */
export async function compressImage(file, {
  maxEdge = IMAGE_MAX_EDGE, quality = IMAGE_QUALITY
} = {}) {
  if (!isImageFile(file) || file.size <= IMAGE_SKIP_BELOW) return file
  // GIF 压了会丢动画，SVG 是矢量，都跳过
  if (/gif|svg/i.test(file.type)) return file

  try {
    // imageOrientation 必须显式指定：手机竖拍的照片方向记在 EXIF 里，
    // 各浏览器的默认行为不一致，而 canvas 导出的 JPEG 不带 EXIF——
    // 一旦这里没转正，方向信息就永久丢了，凭证会横躺着显示。
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()

    const blob = await new Promise(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) return file
    return pickSmaller(file, new File([blob], renameExt(file.name, 'jpg'), {
      type: 'image/jpeg', lastModified: Date.now()
    }))
  } catch {
    return file
  }
}

/** 浏览器能否启动模块 Worker；具体编解码器支持由 Worker 内部继续检测。 */
export const canCompressVideo = () =>
  typeof Worker !== 'undefined' && globalThis.isSecureContext !== false

let compressionQueue = Promise.resolve()
let workerTaskId = 0

const runVideoWorker = (file, {
  maxHeight, bitrate, frameRate, timeoutMs, onProgress
}) => new Promise((resolve, reject) => {
  const id = ++workerTaskId
  const worker = new Worker(
    new URL('../workers/videoCompress.worker.js', import.meta.url),
    { type: 'module' }
  )
  let settled = false

  const finish = (callback, value) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    worker.terminate()
    callback(value)
  }

  const timer = setTimeout(() => {
    finish(reject, new Error('WebCodecs 压缩超时'))
  }, timeoutMs)

  worker.onmessage = ({ data }) => {
    if (data?.id !== id) return
    if (data.type === 'progress') {
      onProgress?.(data.progress)
      return
    }
    if (data.type === 'result') {
      finish(resolve, data.buffer)
      return
    }
    if (data.type === 'unsupported') {
      finish(reject, new Error(data.reason || '当前浏览器不支持 WebCodecs'))
      return
    }
    if (data.type === 'error') {
      finish(reject, new Error(data.error?.message || 'WebCodecs 压缩失败'))
    }
  }
  worker.onerror = (event) => {
    finish(reject, new Error(event.message || '视频压缩 Worker 运行失败'))
  }
  worker.postMessage({ id, file, maxHeight, bitrate, frameRate })
})

/**
 * 使用 WebCodecs 压缩视频，并由 Mediabunny 完成解封装、缩放和 MP4 封装。
 * 转码放在 Dedicated Worker 中，不阻塞 Vue 主线程；多个视频串行压缩，压缩完成后
 * 上传仍可与下一段压缩形成流水线。浏览器或编码器不支持时回退原文件。
 *
 * @param {File} file
 * @param {{maxHeight?:number, bitrate?:number, frameRate?:number,
 *   timeoutMs?:number, onProgress?:(pct:number)=>void}} options
 * @returns {Promise<File>} 压缩后的文件；不支持或失败时返回原文件
 */
export async function compressVideo(file, {
  maxHeight = VIDEO_MAX_HEIGHT,
  bitrate = VIDEO_BITRATE,
  frameRate = VIDEO_FRAME_RATE,
  timeoutMs = VIDEO_COMPRESS_TIMEOUT,
  onProgress
} = {}) {
  if (!isVideoFile(file) || file.size <= VIDEO_SKIP_BELOW) return file
  if (!canCompressVideo()) return file

  try {
    const run = () => runVideoWorker(file, {
      maxHeight, bitrate, frameRate, timeoutMs, onProgress
    })
    const buffer = await (compressionQueue = compressionQueue.then(run, run))
    onProgress?.(100)
    const compressed = new File([buffer], renameExt(file.name, 'mp4'), {
      type: 'video/mp4', lastModified: Date.now()
    })
    return pickSmaller(file, compressed)
  } catch (error) {
    console.warn('[video-compress] WebCodecs 压缩回退原文件:', error)
    onProgress?.(100)
    return file
  }
}

/**
 * 按文件类型自动选择压缩方式，非图片/视频原样返回。
 * @param {File} file
 * @param {{onProgress?:(pct:number)=>void}} options
 */
export async function compressForUpload(file, options = {}) {
  if (isImageFile(file)) return compressImage(file, options)
  if (isVideoFile(file)) return compressVideo(file, options)
  return file
}
