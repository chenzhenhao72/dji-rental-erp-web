export const MOBILE_DRAWER_MEMORY_PREFIX = 'dji:ui:mobile-drawer-position:'

const sessionStore = (storage) => {
  if (storage) return storage
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch (_) {
    return null
  }
}

export function getMobileDrawerMemoryKey(userId) {
  const value = String(userId ?? '').trim()
  return value ? `${MOBILE_DRAWER_MEMORY_PREFIX}${encodeURIComponent(value)}` : ''
}

export function readMobileDrawerMemory(key, storage) {
  if (!key) return null
  try {
    const value = JSON.parse(sessionStore(storage)?.getItem(key) || 'null')
    if (!value || typeof value.activePath !== 'string' || !Number.isFinite(Number(value.scrollTop))) return null
    return { activePath: value.activePath, scrollTop: Math.max(0, Number(value.scrollTop)) }
  } catch (_) {
    return null
  }
}

export function writeMobileDrawerMemory(key, value, storage) {
  if (!key) return
  const target = sessionStore(storage)
  if (!target) return
  try {
    target.setItem(key, JSON.stringify({
      activePath: typeof value?.activePath === 'string' ? value.activePath : '',
      scrollTop: Math.max(0, Number(value?.scrollTop) || 0)
    }))
  } catch (_) {
    // Storage can be unavailable in private/locked-down webviews; drawer navigation still works.
  }
}

export function clearMobileDrawerMemory(storage) {
  const target = sessionStore(storage)
  if (!target) return
  try {
    const keys = []
    for (let index = 0; index < target.length; index += 1) {
      const key = target.key(index)
      if (key?.startsWith(MOBILE_DRAWER_MEMORY_PREFIX)) keys.push(key)
    }
    keys.forEach(key => target.removeItem(key))
  } catch (_) {
    // Ignore unavailable session storage during logout.
  }
}
