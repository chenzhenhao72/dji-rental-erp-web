import request from '@/utils/request'
export const getPayrollPage = params => request.get('/api/payroll/page',{params})
export const getPayrollMonth = month => request.get('/api/payroll/month',{params:{month}})
export const savePayrollMonth = data => request.put('/api/payroll/month',data)
export const previewPayroll = id => request.get(`/api/payroll/${id}/preview`)
export const confirmPayroll = (id,data) => request.post(`/api/payroll/${id}/confirm`,data)
export const withdrawPayroll = (id,data) => request.post(`/api/payroll/${id}/withdraw`,data)
export const payPayroll = (id,data) => request.post(`/api/payroll/${id}/payments`,data)

export const getPayrollUsers = () => request.get('/api/payroll/users')

export const getPayrollDefaults = (month,userId) => request.get('/api/payroll/commission/defaults',{params:{month,userId}})
export const getPayrollCommission = params => request.get('/api/payroll/commission',{params})
export const getPayrollHistory = month => request.get('/api/payroll/commission/history',{params:{month}})
export const reviewPayrollHistory = (orderId,data) => request.post(`/api/payroll/commission/history/${orderId}`,data)
export const reconcilePayrollHistory = data => request.post('/api/payroll/commission/reconcile',data)
export const getPayrollEvidence = orderId => request.get(`/api/payroll/commission/history/${orderId}/evidence`)
export const getPayrollSettlementSnapshots = id => request.get(`/api/payroll/${id}/snapshots`)
export const getPayrollSettlementSnapshot = (id,snapshotId) => request.get(`/api/payroll/${id}/snapshots/${snapshotId}`)
