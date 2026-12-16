import { ref, onMounted, onUnmounted } from 'vue'

export const BREAKPOINTS = {
  SMALL_MOBILE: 480,
  PUBLIC_MOBILE: 640,
  MOBILE: 768
}

export function useBreakpoint() {
  const width = ref(typeof window !== 'undefined' ? window.innerWidth : 1024)
  const isMobile = ref(width.value < BREAKPOINTS.MOBILE)
  const isSmallMobile = ref(width.value < BREAKPOINTS.SMALL_MOBILE)
  const isPublicMobile = ref(width.value < BREAKPOINTS.PUBLIC_MOBILE)

  const update = () => {
    width.value = window.innerWidth
    isMobile.value = width.value < BREAKPOINTS.MOBILE
    isSmallMobile.value = width.value < BREAKPOINTS.SMALL_MOBILE
    isPublicMobile.value = width.value < BREAKPOINTS.PUBLIC_MOBILE
  }

  onMounted(() => {
    update()
    window.addEventListener('resize', update, { passive: true })
  })

  onUnmounted(() => {
    window.removeEventListener('resize', update)
  })

  return { width, isMobile, isSmallMobile, isPublicMobile, update }
}
