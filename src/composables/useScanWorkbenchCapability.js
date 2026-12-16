import { computed, onScopeDispose, ref, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { canUseScanWorkbench, scanWorkbenchPermissions } from './useScanWorkbench'

/** Closed until both current permissions and the server feature switch are confirmed. */
export function useScanWorkbenchCapability() {
  const user = useUserStore()
  const capability = ref(null)
  const loading = ref(false)
  let generation = 0
  const permitted = computed(() => scanWorkbenchPermissions.every(permission => user.hasPermission(permission)))
  const enabled = computed(() => canUseScanWorkbench(capability.value, permission => user.hasPermission(permission)))
  const refresh = async () => {
    const current = ++generation
    capability.value = null
    if (!permitted.value) { loading.value = false; return }
    loading.value = true
    try {
      const { getScanCapabilities } = await import('@/api/scanWorkbench')
      if (current !== generation) return
      const response = await getScanCapabilities()
      if (current === generation) capability.value = response.data
    } catch { /* Feature is opt-in: failures keep every entry closed. */ }
    finally { if (current === generation) loading.value = false }
  }
  watch(() => [permitted.value, user.userInfo?.id], refresh, { immediate: true })
  onScopeDispose(() => { generation++ })
  return { enabled, loading, refresh }
}
