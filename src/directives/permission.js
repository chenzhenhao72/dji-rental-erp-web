import { watch } from 'vue'
import { useUserStore } from '@/store/user'

const permission = {
  mounted(el, binding) {
    const userStore = useUserStore()
    let permissionValue = binding.value
    const setOriginalDisplay = () => {
      if (!el.dataset.permissionOriginalDisplay) {
        el.dataset.permissionOriginalDisplay = getComputedStyle(el).display || ''
      }
    }

    const getOriginalDisplay = () => el.dataset.permissionOriginalDisplay || ''
    const updateVisibility = () => {
      const allowed = userStore.hasPermission(permissionValue)
      if (allowed) {
        el.style.display = getOriginalDisplay()
      } else {
        setOriginalDisplay()
        el.style.display = 'none'
      }
    }

    const stop = watch(
      () => userStore.permissions,
      () => {
        updateVisibility()
      },
      { immediate: true }
    )
    el._permissionApply = (nextPermissionValue) => {
      permissionValue = nextPermissionValue
      updateVisibility()
    }
    updateVisibility()
    el._permStop = stop
  },
  updated(el, binding, vnode, prevVNode) {
    if (el._permissionApply && binding.value !== binding.oldValue) {
      el._permissionApply(binding.value)
    }
  },
  beforeUnmount(el) {
    el._permStop?.()
    delete el._permissionApply
  }
}

export default permission
