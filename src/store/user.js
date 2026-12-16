import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getUserPermissions } from '@/api/auth'
import { clearMobileDrawerMemory } from '@/utils/mobileDrawerMemory'

const AUTH_SYNC_KEY = 'dji_auth_sync_event'
let authEventBound = false
let isApplyingRemoteLogout = false

const broadcastLogout = () => {
  if (typeof window === 'undefined') return
  const payload = {
    type: 'logout',
    ts: Date.now()
  }
  localStorage.setItem(AUTH_SYNC_KEY, JSON.stringify(payload))
}

export const useUserStore = defineStore('user', () => {
  const userInfo = ref({})
  const menus = ref([])
  const permissions = ref([])
  const token = ref('')

  // 权限缓存：5分钟内不重复请求
  let permCacheTime = 0
  let refreshingPromise = null
  const PERM_CACHE_TTL = 5 * 60 * 1000
  const RETRY_DELAY_MS = 800

  const setUserInfo = (info) => {
    const { accessToken, expireTime, ...cleanInfo } = info
    if (accessToken) {
      token.value = accessToken
    }
    userInfo.value = cleanInfo
    if (info.menus) {
      menus.value = info.menus
    }
    if (info.permissions) {
      permissions.value = info.permissions
      permCacheTime = Date.now()
    }
    bindAuthSync()
  }

  const mergeUserInfo = (info = {}) => {
    const { accessToken, expireTime, ...cleanInfo } = info
    userInfo.value = { ...userInfo.value, ...cleanInfo }
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const fetchWithRetry = async (retryLeft) => {
    try {
      const res = await getUserPermissions()
      permissions.value = res.data || []
      permCacheTime = Date.now()
      return
    } catch (e) {
      if (retryLeft > 0) {
        await sleep(RETRY_DELAY_MS)
        return fetchWithRetry(retryLeft - 1)
      }
      throw e
    }
  }

  const refreshPermissions = async (force = false) => {
    const isFresh = permissions.value.length > 0 && Date.now() - permCacheTime < PERM_CACHE_TTL
    if (!force && isFresh) {
      return
    }
    if (refreshingPromise) {
      return refreshingPromise
    }

    refreshingPromise = (async () => {
      try {
        return await fetchWithRetry(1)
      } catch (e) {
        return
      } finally {
        refreshingPromise = null
      }
    })()

    return refreshingPromise
  }

  const logout = ({ broadcast = true } = {}) => {
    clearMobileDrawerMemory()
    token.value = ''
    userInfo.value = {}
    menus.value = []
    permissions.value = []
    permCacheTime = 0
    if (broadcast) {
      broadcastLogout()
    }
  }

  const bindAuthSync = () => {
    if (authEventBound || typeof window === 'undefined') {
      return
    }
    authEventBound = true
    window.addEventListener('storage', (event) => {
      if (event.key !== AUTH_SYNC_KEY || !event.newValue) return
      try {
        const payload = JSON.parse(event.newValue)
        if (payload?.type === 'logout') {
          if (isApplyingRemoteLogout) return
          isApplyingRemoteLogout = true
          logout({ broadcast: false })
          isApplyingRemoteLogout = false
        }
      } catch (e) {
        // ignore
      }
    })
  }

  bindAuthSync()

  const hasPermission = (perm) => {
    if (!perm) return true
    if (Array.isArray(perm)) {
      return perm.some(p => permissions.value.includes(p))
    }
    if (perm.allOf) {
      return perm.allOf.every(p => permissions.value.includes(p))
    }
    return permissions.value.includes(perm)
  }

  return { userInfo, menus, permissions, token, setUserInfo, mergeUserInfo, refreshPermissions, hasPermission, logout }
})
