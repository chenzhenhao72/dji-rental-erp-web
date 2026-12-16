import request from '@/utils/request'
import axios from 'axios'

/**
 * 直传 OSS 这段绕开了 request 实例（拿预签名 URL 才走 request），axios 原生调用
 * 默认 timeout=0，即永不超时——网络一卡就是无限转圈，界面上完全看不出是慢还是死了。
 * 按弱网/跨境场景估算一个「大概率够用又不会等太久」的超时：150KB/s 打底，30s 起步，
 * 封顶 10 分钟（视频压完一般不会超过几十 MB）。
 */
const MIN_UPLOAD_TIMEOUT = 30_000
const MAX_UPLOAD_TIMEOUT = 10 * 60_000
const ASSUMED_BYTES_PER_SEC = 150 * 1024
// Nginx/Spring 的中转上限是 100 MiB，留一点 multipart/header 余量，避免
// 直传失败后再把必然会被 413 拒绝的大文件送进中转接口。
const SERVER_FALLBACK_MAX_SIZE = 95 * 1024 * 1024
const uploadTimeoutFor = (size) => {
  const estimated = Math.ceil((size || 0) / ASSUMED_BYTES_PER_SEC) * 1000 + 15_000
  return Math.min(MAX_UPLOAD_TIMEOUT, Math.max(MIN_UPLOAD_TIMEOUT, estimated))
}

const isDirectUploadNetworkFailure = (err) =>
  !err?.response || ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(err?.code)

const uploadViaServer = async (file, filename, onProgress) => {
  const formData = new FormData()
  formData.append('file', file, filename)
  return request.post('/api/oss/upload', formData, {
    timeout: uploadTimeoutFor(file.size),
    onUploadProgress: onProgress,
    skipErrorToast: true
  })
}

export async function uploadFile(file, onProgress, onStage) {
  const filename = file.name
  const contentType = file.type || 'application/octet-stream'

  const presignRes = await request.post('/api/oss/presigned-url', null, {
    params: { filename, contentType }
  })
  const { uploadUrl, publicUrl } = presignRes.data

  try {
    await axios.put(uploadUrl, file, {
      headers: { 'Content-Type': contentType },
      onUploadProgress: onProgress,
      timeout: uploadTimeoutFor(file.size)
    })
  } catch (err) {
    // 浏览器到 OSS 的 PUT 如果被网络/CORS/代理链路拦截，浏览器拿不到 HTTP
    // 响应，axios 只会给 ERR_NETWORK。此时用同一登录态走后端已有的 multipart
    // 中转接口，绕开客户端到 OSS 的跨域链路；HTTP 403/413 等有明确响应的错误
    // 保留原始状态，避免把签名或大小配置问题伪装成网络波动。
    if (isDirectUploadNetworkFailure(err) && file.size <= SERVER_FALLBACK_MAX_SIZE) {
      onStage?.('server-relay-start')
      try {
        console.warn('[OSS] direct PUT failed, falling back to server relay', {
          filename, code: err.code, size: file.size
        })
        return await uploadViaServer(file, filename, onProgress)
      } catch (fallbackErr) {
        err.fallbackError = fallbackErr
      } finally {
        onStage?.('server-relay-complete')
      }
    }
    // 这次 PUT 不走 request 实例，拿到的是原始 axios 错误，调用方直接吃到
    // "Network Error"/undefined 看不懂——这里统一转成人话，并标记一下方便
    // 调用方判断"这是需要自己弹提示的错误"（跟已经被 request 拦截器弹过一次的错误区分开）。
    const reason = err.code === 'ECONNABORTED'
      ? '上传超时，请检查网络后重试'
      : (err.response ? `上传失败（HTTP ${err.response.status}）` : '上传失败，请检查网络后重试')
    const uploadError = new Error(`${filename} ${reason}`)
    uploadError.uploadFailure = true
    uploadError.cause = err
    throw uploadError
  }

  return { data: { url: publicUrl, name: filename } }
}

export function deleteOssFile(url) {
  return request.post('/api/oss/delete', { url })
}
