<template>
  <div id="ownerStats" :class="{ on: ui.ownerStatsOn }">
    <span class="os-x" id="osClose" @click="ui.ownerStatsOn = false">&times;</span>
    <div class="os-t">访问统计（仅自己可见）</div>
    <div>累计浏览 <b id="busuanzi_value_site_pv" ref="pvEl">–</b> 次</div>
    <div>访问人数 <b id="busuanzi_value_site_uv" ref="uvEl">–</b> 人</div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ui } from '@/services/state'

const pvEl = ref<HTMLElement | null>(null)
const uvEl = ref<HTMLElement | null>(null)
const CK = 'nz_bs_cache_v1'

function num(v: string | null | undefined): number | null {
  const s = String(v == null ? '' : v).replace(/[^0-9]/g, '')
  return s ? parseInt(s, 10) : null
}

onMounted(() => {
  // 先用上一次成功返回的数字兜底
  try {
    const c = JSON.parse(localStorage.getItem(CK) || 'null') as { pv?: number; uv?: number } | null
    if (c) {
      if (num(String(c.pv)) != null && pvEl.value) pvEl.value.textContent = String(c.pv)
      if (num(String(c.uv)) != null && uvEl.value) uvEl.value.textContent = String(c.uv)
    }
  } catch {
    /* ignore */
  }

  const save = (): void => {
    const pv = num(pvEl.value?.textContent)
    const uv = num(uvEl.value?.textContent)
    if (pv == null || uv == null) return
    try {
      localStorage.setItem(CK, JSON.stringify({ pv, uv, t: Date.now() }))
    } catch {
      /* ignore */
    }
  }

  // 注入与原站相同的访问统计脚本
  if (!document.querySelector('script[data-busuanzi]')) {
    const sc = document.createElement('script')
    sc.async = true
    sc.setAttribute('data-busuanzi', '1')
    sc.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js'
    document.body.appendChild(sc)
  }

  const timer = setInterval(() => {
    const pv = num(pvEl.value?.textContent)
    const uv = num(uvEl.value?.textContent)
    if (pv != null && uv != null) {
      save()
      clearInterval(timer)
    }
  }, 800)
  setTimeout(() => clearInterval(timer), 20000)
})
</script>
