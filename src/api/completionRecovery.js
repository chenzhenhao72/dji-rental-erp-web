import request from '@/utils/request'
export const getCompletionPending = id => request.get(`/api/order/${id}/completion-recovery/pending`, { skipErrorToast: true })
export const checkCompletionRecovery = (id, requestId) => request.post(`/api/order/${id}/completion-recovery/check`, { requestId }, { skipErrorToast: true })
export const continueCompletionRecovery = (id, data) => request.post(`/api/order/${id}/completion-recovery/continue`, data, { skipErrorToast: true })
export const getCompletionRecoveryOrder = id => request.get(`/api/order/${id}`, { skipErrorToast: true })
