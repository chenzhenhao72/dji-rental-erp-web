import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getOpsPlan } from '@/api/opsPlan'

const calcTotal = (data) => {
  if (!data) return 0
  return (data.toShip?.length || 0)
    + (data.toDeliver?.length || 0)
    + (data.toReturn?.length || 0)
    + (data.toComplete?.length || 0)
}

export const useOpsPlanStore = defineStore('opsPlan', () => {
  const todayCount = ref(0)

  const setTodayCount = (count) => {
    todayCount.value = Number(count) || 0
  }

  const refreshTodayCount = async () => {
    try {
      // 这是所有页面都会触发的后台角标刷新；失败只保留当前角标，不能弹出全局错误。
      const res = await getOpsPlan('today', { skipErrorToast: true })
      todayCount.value = calcTotal(res.data)
    } catch (_) {
      // 无权限或请求失败时不打断页面
    }
  }

  return { todayCount, setTodayCount, refreshTodayCount }
})
