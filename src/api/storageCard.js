import request from '@/utils/request'

const base = '/api/storage-card'
export const getStorageCardOptions = () => request.get(`${base}/options`)
export const getStorageCardPage = params => request.get(`${base}/orders/page`, { params })
export const getStorageCardDetail = id => request.get(`${base}/orders/${id}`)
export const createStorageCardOrder = data => request.post(`${base}/orders`, data)
export const updateStorageCardOrder = (id, data) => request.put(`${base}/orders/${id}`, data)
export const deleteStorageCardOrder = id => request.delete(`${base}/orders/${id}`)
export const restoreStorageCardOrder = id => request.post(`${base}/orders/${id}/restore`)
export const createStorageCardAfterSale = (id, data) => request.post(`${base}/orders/${id}/after-sales`, data)
export const updateStorageCardAfterSale = (id, caseId, data) => request.put(`${base}/orders/${id}/after-sales/${caseId}`, data)
export const registerStorageCardInsuredReturn = (id, data) => request.put(`${base}/orders/${id}/insured-return`, data)
export const getStorageCardFinance = id => request.get(`${base}/orders/${id}/finance`)
export const confirmStorageCardFinance = (id, data) => request.put(`${base}/orders/${id}/finance`, data)
export const verifyStorageCardAfterSale = (id, caseId, data) => request.put(`${base}/orders/${id}/after-sales/${caseId}/verification`, data)
export const getStorageCardSummary = params => request.get(`${base}/summary`, { params })

export const getStorageCardProductOptions = () => request.get(`${base}/products/options`)
export const getStorageCardProductPage = params => request.get(`${base}/products/page`, { params })
export const createStorageCardProduct = data => request.post(`${base}/products`, data)
export const updateStorageCardProduct = (id, data) => request.put(`${base}/products/${id}`, data)
export const deleteStorageCardProduct = id => request.delete(`${base}/products/${id}`)
