<template>
  <main class="not-found">
    <section class="not-found-panel" aria-labelledby="not-found-title">
      <div class="error-index"><span>ERROR</span><strong>404</strong></div>
      <p class="eyebrow">NAVIGATION / ROUTE NOT FOUND</p>
      <h1 id="not-found-title">页面未纳入当前工作台</h1>
      <p class="description">地址可能已更新，返回工作台继续处理业务，或回到上一页检查入口。</p>
      <ActionGroup align="start">
        <el-button type="primary" data-not-found-home @click="router.push('/')"><el-icon><HomeFilled /></el-icon>回到工作台</el-button>
        <el-button data-not-found-back @click="router.back()"><el-icon><ArrowLeft /></el-icon>返回上一页</el-button>
      </ActionGroup>
      <div class="not-found-meta"><span>DJI RENTAL ERP</span><span>PRECISION WORKBENCH</span></div>
    </section>
  </main>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { ArrowLeft, HomeFilled } from '@element-plus/icons-vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'

const router = useRouter()
</script>

<style scoped>
.not-found { min-height: 100dvh; display: grid; place-items: center; padding: 24px; overflow: hidden; background: var(--workbench-canvas); color: var(--workbench-text); }
.not-found-panel { position: relative; width: min(100%, 680px); padding: clamp(28px, 6vw, 60px); overflow: hidden; border: 1px solid var(--workbench-divider); border-left: 6px solid var(--workbench-primary); border-radius: var(--workbench-panel-radius); background: var(--workbench-surface); box-shadow: var(--workbench-shadow); }
.not-found-panel::after { content: '404'; position: absolute; right: -18px; bottom: -46px; color: color-mix(in srgb, var(--workbench-primary) 7%, transparent); font-size: 170px; font-weight: 950; line-height: 1; pointer-events: none; }
.error-index { position: absolute; top: 0; right: 0; display: flex; align-items: center; gap: 8px; padding: 8px 11px; border-left: 1px solid var(--workbench-divider); border-bottom: 1px solid var(--workbench-divider); color: var(--workbench-text-muted); font-size: 8px; letter-spacing: .12em; }.error-index strong { color: var(--workbench-danger); font-size: 12px; }
.eyebrow { margin: 0 0 13px; color: var(--workbench-primary); font-size: 9px; font-weight: 850; letter-spacing: .16em; }.not-found h1 { max-width: 520px; margin: 0; font-size: clamp(28px, 5vw, 46px); line-height: 1.12; letter-spacing: -.04em; }.description { max-width: 520px; margin: 18px 0 28px; color: var(--workbench-text-muted); font-size: 14px; line-height: 1.7; }.not-found-meta { position: relative; z-index: 1; display: flex; justify-content: space-between; gap: 12px; margin-top: 52px; padding-top: 13px; border-top: 1px solid var(--workbench-divider); color: var(--workbench-text-muted); font-size: 8px; font-weight: 800; letter-spacing: .13em; }
@media (max-width: 520px) { .not-found { padding: 14px; }.not-found-panel { padding: 52px 22px 24px; }.not-found-meta { align-items: flex-start; flex-direction: column; margin-top: 38px; } }
</style>
