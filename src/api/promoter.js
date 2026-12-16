import request from '@/utils/request'

export function getPromoterPage(params) {
  return request.get('/api/promoter/page', { params })
}

export function getPromoter(id) {
  return request.get(`/api/promoter/${id}`)
}

export function addPromoter(data) {
  return request.post('/api/promoter', data)
}

export function updatePromoter(data) {
  return request.put('/api/promoter', data)
}

export function deletePromoter(id) {
  return request.delete(`/api/promoter/${id}`)
}

export function getAllPromoters() {
  return request.get('/api/promoter/list')
}
