import request from '@/utils/request'

export function login(data) {
  return request.post('/api/auth/login', data)
}

export function logout() {
  return request.post('/api/auth/logout', null, { skipErrorToast: true })
}

export function getUserPermissions() {
  // 权限会在每个工作台页面初始化时刷新；失败由用户状态层重试/降级处理。
  return request.get('/api/user/permissions', { skipErrorToast: true })
}

export function getCaptcha() {
  return request.get('/api/auth/captcha')
}

export function getLoginConfig() {
  return request.get('/api/auth/login-config')
}
