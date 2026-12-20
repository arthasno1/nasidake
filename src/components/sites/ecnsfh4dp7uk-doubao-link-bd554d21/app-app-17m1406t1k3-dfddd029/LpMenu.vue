<template>
  <div id="lpMask" class="lp-mask" :class="{ on: ui.lpOpen }" @click="onMask"></div>
  <div id="lpMenu" ref="menuEl" class="lp-menu" :class="{ on: ui.lpOpen }" :style="{ left: left + 'px', top: top + 'px' }">
    <button type="button" class="lp-del" id="lpDel" @click="onDelete">删除自选</button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import { ui } from '@/services/state'
import { closeLpMenu, removeFund } from '@/services/ui'

const menuEl = ref<HTMLElement | null>(null)
const left = ref(0)
const top = ref(0)
let ignoreMaskUntil = 0

watch(
  () => ui.lpOpen,
  (open) => {
    if (!open) return
    ignoreMaskUntil = Date.now() + 350
    void nextTick(() => {
      const w = menuEl.value?.offsetWidth || 112
      const h = menuEl.value?.offsetHeight || 44
      const gap = 58
      let l = Math.min(Math.max(ui.lpX - w / 2, 8), window.innerWidth - w - 8)
      let t = ui.lpY - h - gap
      if (t < 8) t = ui.lpY + gap
      if (t + h > window.innerHeight - 8) t = window.innerHeight - h - 8
      l = Math.max(8, l)
      left.value = l
      top.value = t
    })
  },
)

function onMask(): void {
  if (Date.now() < ignoreMaskUntil) return
  closeLpMenu()
}

function onDelete(): void {
  const c = ui.lpCode
  closeLpMenu()
  removeFund(c)
}
</script>
