import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'
import router, { isPublicPath } from '@/router'

/**
 * Axios 实例
 * baseURL 留空，因为 Vite proxy 会处理 /api 路径转发
 * 所有请求统一经过请求/响应拦截器
 */
const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 30000
})

let unauthorizedHandled = false
let permissionRefreshPending = false
let lastAuthToken = null

export const createRequestError = (message, code, payload) => {
  const error = new Error(message || (code === 401 ? '登录状态已失效' : '无权执行此操作'))
  error.data = payload
  error.details = payload?.data
  error.reasonCode = payload?.data?.reasonCode
  error.requestId = payload?.data?.requestId
  error.code = code
  error.isAuthError = code === 401 || code === 403
  return error
}

/**
 * 免登录页面（客户扫码页、闲鱼/微信查询页等）上的 401/403 不能走后台那一套：
 * 客户本来就没登录，把人踢到后台登录页既暴露了后台入口，也让人一头雾水。
 */
const onPublicPage = () => isPublicPath(router.currentRoute.value?.path)

const handleUnauthorized = () => {
  if (onPublicPage()) return
  if (unauthorizedHandled) return
  unauthorizedHandled = true
  useUserStore().logout()
  router.push('/login').catch(() => {})
}

const handleForbidden = () => {
  if (onPublicPage()) return
  if (permissionRefreshPending) return
  permissionRefreshPending = true
  Promise.resolve(useUserStore().refreshPermissions(true))
    .catch(() => {})
    .finally(() => {
      permissionRefreshPending = false
    })
}

const decodeJsonTransport = async (data, headers = {}) => {
  const contentType = String(headers?.['content-type'] || '').toLowerCase()
  let text = null
  if (data instanceof Blob) text = await data.text()
  else if (data instanceof ArrayBuffer) text = new TextDecoder('utf-8').decode(data)
  else if (typeof data === 'string') text = data
  else if (data && typeof data === 'object') return { payload: data, isJson: true, parseError: false }

  const looksJson = contentType.includes('json') || (text != null && /^\s*(?:\{|\[)/.test(text))
  if (!looksJson) return { payload: data, isJson: false, parseError: false }
  try {
    return { payload: JSON.parse(text || ''), isJson: true, parseError: false }
  } catch {
    return { payload: null, isJson: true, parseError: true }
  }
}

/**
 * 请求拦截器
 * - 注入 Authorization header
 * - 打印调试日志（仅开发环境）
 */
request.interceptors.request.use(config => {
  if (import.meta.env.DEV) {
    console.debug(`[Request] ${config.method?.toUpperCase()} ${config.url}`)
  }
  const token = useUserStore().token
  if (token) {
    // 仅 token 变化（重新登录）时复位，避免迟到的旧 401 再次踢登录
    if (token !== lastAuthToken) {
      unauthorizedHandled = false
      lastAuthToken = token
    }
    config.headers['Authorization'] = token
  } else {
    lastAuthToken = null
  }
  return config
})

/**
 * 响应拦截器
 * - code !== 200 视为业务错误，弹出提示并 reject
 * - code === 401 认证失效，清除登录状态并跳转登录页
 * - code === 403 权限更新，静默刷新权限列表
 * - 网络错误统一提示
 */
request.interceptors.response.use(
  async response => {
    if (import.meta.env.DEV) {
      console.debug(`[Response] ${response.status} ${response.config.url}`)
    }
    const res = response.data

    // 下载接口异常时后端仍可能返回 application/json 的 Result.fail；先解析再决定是否保存文件。
    if (response.config?.responseType === 'blob' || response.config?.responseType === 'arraybuffer') {
      const decoded = await decodeJsonTransport(res, response.headers)
      if (decoded.parseError) {
        if (!response.config?.skipErrorToast) ElMessage.error('下载接口返回了无效数据')
        return Promise.reject(new Error('下载接口返回了无效数据'))
      }
      if (decoded.isJson) {
        const payload = decoded.payload
        if (payload?.code !== 200) {
          if (payload.code === 401) handleUnauthorized()
          if (payload.code === 403) handleForbidden()
          if (![401, 403].includes(payload.code) && !response.config?.skipErrorToast) {
            ElMessage.error(payload.msg || '文件生成失败')
          }
          return Promise.reject(createRequestError(payload.msg || '文件生成失败', payload.code, payload))
        }
      }
      return res
    }

    // 业务层错误（如参数校验失败、权限不足等）
    if (res && res.code !== 200) {
      if (res.code === 403) {
        handleForbidden()
        return Promise.reject(createRequestError(res.msg, 403, res))
      }
      if (res.code === 401) {
        handleUnauthorized()
        return Promise.reject(createRequestError(res.msg, 401, res))
      }
      if (!response.config?.skipErrorToast) {
        ElMessage.error(res.msg || '请求失败')
      }
      return Promise.reject(createRequestError(res.msg, res.code, res))
    }
    return res
  },
  async error => {
    // 网络层错误（超时、连接失败、HTTP 4xx/5xx 等）
    // HTTP 状态码错误码场景（401/403/429）会落入此分支
    const status = error.response?.status
    const decoded = await decodeJsonTransport(error.response?.data, error.response?.headers)
    const payload = decoded.isJson && !decoded.parseError ? decoded.payload : error.response?.data
    const bizCode = payload?.code
    const msg = payload?.msg || error.message || '网络错误'

    const isUnauthorized = status === 401 || bizCode === 401
    const isForbidden = status === 403 || bizCode === 403
    if (isUnauthorized) handleUnauthorized()
    if (isForbidden) handleForbidden()

    // 401/403 由认证流程统一处理，不能再进入通用错误提示。
    if (!isUnauthorized && !isForbidden && !error.config?.skipErrorToast) {
      ElMessage.error(msg)
    }
    return Promise.reject(
      isUnauthorized || isForbidden
        ? createRequestError(msg, isUnauthorized ? 401 : 403, payload)
        : createRequestError(msg, bizCode, payload)
    )
  }
)

export default request
