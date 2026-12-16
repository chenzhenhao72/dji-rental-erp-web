import request from '@/utils/request'
import { isDefinitivePlacementStale } from '@/utils/jointPlacement'

/** Read-only search: no reservation and no existing order mutations. */
export function previewPlacementPlan(draft) {
  return request.post('/api/equipment/placement-plan/preview', draft)
}

/** Atomically creates the new order and applies the explicitly confirmed plan. */
export async function createOrderWithPlacementPlan(data) {
  let definitivelyObsolete = false
  try {
    return await request.post('/api/order/with-placement-plan', data, {
      // Preserve the narrow outcome before the shared interceptor removes status/code.
      // Keep Axios' normal JSON parsing and all shared auth/error handling unchanged.
      transformResponse: [...[].concat(request.defaults?.transformResponse || []), (payload, _headers, status) => {
        definitivelyObsolete = isDefinitivePlacementStale(status, payload)
        return payload
      }]
    })
  } catch (error) {
    if (definitivelyObsolete) error.placementPlanObsolete = true
    throw error
  }
}
