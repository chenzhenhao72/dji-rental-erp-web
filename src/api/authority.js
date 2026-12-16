import request from '@/utils/request'

export function getAuthorityTree() {
  return request.get('/api/authority/tree')
}

export function getAuthority(id) {
  return request.get(`/api/authority/${id}`)
}

export function addAuthority(data) {
  return request.post('/api/authority', data)
}

export function updateAuthority(data) {
  return request.put('/api/authority', data)
}

export function deleteAuthority(id) {
  return request.delete(`/api/authority/${id}`)
}

export function toggleAuthorityStatus(id, status) {
  return request.put(`/api/authority/status/${id}`, null, { params: { status } })
}
