<template>
  <div ref="el" :style="{ height }" class="echart" />
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useThemeStore } from '@/store/theme'

const props = defineProps({
  option: { type: Object, required: true },
  height: { type: String, default: '320px' },
  loading: { type: Boolean, default: false }
})

const el = ref()
const themeStore = useThemeStore()
let chart = null
let observer = null

const render = () => {
  if (!chart) return
  // notMerge=true：维度切换后系列数量会变，增量合并会残留上一次的线
  chart.setOption(props.option, true)
  props.loading ? chart.showLoading('default', { text: '加载中' }) : chart.hideLoading()
}

const build = () => {
  if (!el.value) return
  if (chart) chart.dispose()
  chart = echarts.init(el.value, themeStore.isDark ? 'dark' : undefined, { renderer: 'canvas' })
  // 暗色主题下 echarts 自带背景，会盖住卡片底色，这里清掉
  chart.setOption({ backgroundColor: 'transparent' })
  render()
}

onMounted(async () => {
  await nextTick()
  build()
  // 侧边栏收起、窗口缩放都会改变容器宽度，用 ResizeObserver 比监听 window 更准
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(el.value)
})

onUnmounted(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = null
})

watch(() => props.option, render, { deep: true })
watch(() => props.loading, render)
// 切换暗色模式要整个重建，echarts 的主题只能在 init 时指定
watch(() => themeStore.isDark, build)
</script>

<style scoped>
.echart {
  width: 100%;
}
</style>
