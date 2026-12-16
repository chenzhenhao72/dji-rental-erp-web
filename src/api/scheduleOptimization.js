import request from '@/utils/request'

const base = '/api/equipment/schedule-optimizations'

export const getScheduleOptimizations = params => request.get(base, { params })
export const getScheduleOptimizationSummary = () => request.get(`${base}/unread-summary`)
export const markScheduleOptimizationsNotified = ids => request.post(`${base}/notified`, { ids })
export const previewScheduleOptimization = (id, equipmentId) => request.get(`${base}/${id}/preview`, { params: { equipmentId } })
export const applyScheduleOptimization = (id, data) => request.post(`${base}/${id}/apply`, data)
export const ignoreScheduleOptimization = id => request.post(`${base}/${id}/ignore`)
export const rescanScheduleOptimizations = () => request.post(`${base}/rescan`)
