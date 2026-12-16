import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useThemeStore = defineStore('theme', () => {
  const isDark = ref(false)

  function init() {
    const saved = localStorage.getItem('theme')
    if (saved === 'dark') {
      isDark.value = true
    } else if (saved === 'light') {
      isDark.value = false
    } else {
      isDark.value = window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    apply()
  }

  function toggle() {
    isDark.value = !isDark.value
    localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
    apply()
  }

  function apply() {
    const blocker = document.createElement('style')
    blocker.dataset.themeTransitionBlocker = ''
    blocker.textContent = 'html[data-theme-switching] body *,html[data-theme-switching] body *::before,html[data-theme-switching] body *::after{transition:none!important}'
    document.head.append(blocker)
    document.documentElement.dataset.themeSwitching = ''
    document.documentElement.classList.toggle('dark', isDark.value)
    void document.documentElement.offsetHeight
    const nextFrame = window.requestAnimationFrame || (callback => window.setTimeout(callback, 0))
    nextFrame(() => {
      delete document.documentElement.dataset.themeSwitching
      blocker.remove()
    })
  }

  return { isDark, init, toggle }
})
