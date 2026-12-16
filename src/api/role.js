import request from '@/utils/request'

export function getRolePage(params) {
  return request.get('/api/role/page', { params })
}

export function getRoleList() {
  return request.get('/api/role/list')
}

export function getRole(id) {
  return request.get(`/api/role/${id}`)
}

export function addRole(data) {
  return request.post('/api/role', data)
}

export function updateRole(data) {
  return request.put('/api/role', data)
}

export function deleteRole(id) {
  return request.delete(`/api/role/${id}`)
}

export function getRoleAuthorities(id) {
  return request.get(`/api/role/${id}/authorities`)
}

export function assignRoleAuthorities(id, authorityIds) {
  return request.put(`/api/role/${id}/authorities`, authorityIds)
}
