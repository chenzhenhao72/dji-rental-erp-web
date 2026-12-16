import request from '@/utils/request'
export const benefitOptions = params => request.get('/api/order/benefit-options', { params })
export const benefitDetail = id => request.get(`/api/order-benefits/${id}`)
export const reconcileBenefit = (id, data) => request.post(`/api/order-benefits/${id}/reconcile`, data)
export const benefitSummary = () => request.get('/api/order-benefits/summary')
export const configureBenefitProducts = (id, productIds) => request.put(`/api/xianyu/seller/account/${id}/benefit-products`, { productIds })
