import request from '@/utils/request'

export function getUserPage(params) {
  return request.get('/api/user/page', { params })
}

export function getUserList() {
  return request.get('/api/user/list')
}

export function getUser(id) {
  return request.get(`/api/user/${id}`)
}

export function addUser(data) {
  return request.post('/api/user', data)
}

export function updateUser(data) {
  return request.put('/api/user', data)
}

export function deleteUser(id) {
  return request.delete(`/api/user/${id}`)
}

export function toggleUserStatus(id, status) {
  return request.put(`/api/user/status/${id}`, null, { params: { status } })
}

export function resetPassword(id, oldPassword, newPassword) {
  return request.put(`/api/user/password/${id}`, { oldPassword, newPassword })
}

export function getUserRoles(id) {
  return request.get(`/api/user/${id}/roles`)
}

export function assignUserRoles(id, roleIds) {
  return request.put(`/api/user/${id}/roles`, roleIds)
}

export function getUserSimpleList(type) {
  return request.get('/api/user/simple-list', { params: { type } })
}

export function getProfile() {
  return request.get('/api/user/profile')
}

export function updateProfile(data) {
  return request.put('/api/user/profile', data)
}

export function uploadProfileAvatar(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/api/user/profile/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
  })
}

export function updateProfilePassword(data) {
  return request.put('/api/user/profile/password', data)
}
