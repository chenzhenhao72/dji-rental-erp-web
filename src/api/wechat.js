import request from '@/utils/request'

export function getAvailableEquipment(params) {
  return request.get('/api/public/equipment/available', { params })
}

export function queryDelivery(data) {
  return request.post('/api/public/delivery-query', data)
}

export function getProvinces(params) {
  return request.get('/api/public/provinces', { params })
}

export function getCities(params) {
  return request.get('/api/public/cities', { params })
}

export function createPublicOrder(data) {
  return request.post('/api/public/order/create', data)
}

export function getCategoryPrices() {
  return request.get('/api/public/category-price')
}

export function calcPrice(categoryId, days, promoterCode) {
  const params = { categoryId, days }
  if (promoterCode) params.promoterCode = promoterCode
  return request.get('/api/public/calc-price', { params })
}

export function getPublicDepositPlatforms() {
  return request.get('/api/public/deposit-platforms')
}

export function queryPromoterOrders(data) {
  return request.post('/api/public/promoter/orders', data)
}

export function queryPromoterMonthlyCommission(data) {
  return request.post('/api/public/promoter/commission/monthly', data)
}

export function validatePromoterCode(code) {
  return request.get('/api/public/promoter/validate', { params: { code } })
}
