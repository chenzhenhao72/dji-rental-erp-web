import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  Quality
} from 'mediabunny'

const serializeError = (error) => ({
  name: error?.name || 'Error',
  message: error?.message || String(error || '视频压缩失败')
})

const compress = async ({ id, file, maxHeight, bitrate, frameRate }) => {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') {
    self.postMessage({ id, type: 'unsupported', reason: '当前浏览器未开放 WebCodecs 编解码器' })
    return
  }

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  })

  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) throw new Error('文件中没有可处理的视频轨道')

    const sourceHeight = await videoTrack.getDisplayHeight()
    const targetHeight = Math.max(2, Math.min(maxHeight, sourceHeight))
    const target = new BufferTarget()
    const output = new Output({
      format: new Mp4OutputFormat(),
      target
    })
    const conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      showWarnings: false,
      video: {
        codec: 'avc',
        height: targetHeight,
        frameRate,
        quality: new Quality({ bitrate }),
        keyFrameInterval: 2,
        // 让浏览器在硬件和软件编码器之间自行选择，覆盖面比强制硬件更广。
        hardwareAcceleration: 'no-preference',
        forceTranscode: true
      }
    })

    if (!conversion.isValid || !conversion.utilizedTracks.includes(videoTrack)) {
      const reason = conversion.discardedTracks
        .map(item => item.reason)
        .filter(Boolean)
        .join(', ')
      throw new Error(`当前编码器不支持该视频${reason ? `（${reason}）` : ''}`)
    }

    conversion.onProgress = (progress) => {
      self.postMessage({
        id,
        type: 'progress',
        progress: Math.max(0, Math.min(99, Math.round(progress * 100)))
      })
    }

    await conversion.execute()
    const buffer = target.buffer
    if (!buffer?.byteLength) throw new Error('压缩完成但输出文件为空')

    self.postMessage({ id, type: 'result', buffer }, [buffer])
  } catch (error) {
    self.postMessage({ id, type: 'error', error: serializeError(error) })
  } finally {
    input.dispose()
  }
}

// 单 Worker 串行执行，避免同时解码多个大视频把移动端内存顶满。
let queue = Promise.resolve()
self.addEventListener('message', (event) => {
  const task = () => compress(event.data)
  queue = queue.then(task, task)
})
