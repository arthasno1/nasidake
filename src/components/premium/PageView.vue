<template>
  <AppHeader />

  <div class="wrap main">
    <StaticPane suffix="Com" title="纳指社群" alt="纳指社群二维码，长按识别添加小助理" :visible="ui.tab === 'com'" />
    <StaticPane suffix="Acc" title="万 0.5 免 5 开户" alt="免5开户二维码，长按识别添加小助理" :visible="ui.tab === 'acc'" />
    <PremPane v-show="ui.tab === 'prem'" />
    <QuotaPane v-show="ui.tab === 'quota'" />
    <ValPane v-show="ui.tab === 'val'" />

    <ConfirmDlg />
    <LpMenu />
    <AlertSheet />
    <CompareSheet />
    <RankSheet />
    <AlertDlg />
    <div id="mask" class="mask" :class="{ on: maskOn }" @click="onMaskClick"></div>
    <IndexSheet />
    <QuoteSheet />
  </div>

  <Toast />
  <OwnerStats />
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, watch } from 'vue'

import { alCloseSheet } from '@/services/alerts'
import { initMarket } from '@/services/bootstrap'
import { cmpClose } from '@/services/compare'
import { closeIdx, closeQuote } from '@/services/history'
import { rkClose } from '@/services/rank'
import { ui } from '@/services/state'

import AlertDlg from './AlertDlg.vue'
import AlertSheet from './AlertSheet.vue'
import AppHeader from './AppHeader.vue'
import CompareSheet from './CompareSheet.vue'
import ConfirmDlg from './ConfirmDlg.vue'
import IndexSheet from './IndexSheet.vue'
import LpMenu from './LpMenu.vue'
import OwnerStats from './OwnerStats.vue'
import PremPane from './PremPane.vue'
import QuotaPane from './QuotaPane.vue'
import QuoteSheet from './QuoteSheet.vue'
import RankSheet from './RankSheet.vue'
import StaticPane from './StaticPane.vue'
import Toast from './Toast.vue'
import ValPane from './ValPane.vue'

const maskOn = computed(() => {
  const s = ui.sheet
  return s === 'q' || s === 'idx' || s === 'alert' || s === 'rank' || s === 'cmp'
})

function onMaskClick(): void {
  const s = ui.sheet
  if (s === 'q') closeQuote()
  else if (s === 'idx') closeIdx()
  else if (s === 'alert') alCloseSheet()
  else if (s === 'rank') rkClose()
  else if (s === 'cmp') cmpClose()
}

function syncHeaderH(): void {
  const root = document.documentElement
  const vv = window.visualViewport
  const appH = vv && vv.height ? vv.height : window.innerHeight
  if (appH > 0) root.style.setProperty('--app-h', Math.round(appH) + 'px')
  const h = document.querySelector('header')
  if (h) {
    const v = Math.round(h.getBoundingClientRect().height)
    if (v > 0) root.style.setProperty('--hh', v + 'px')
  }
  const th = document.getElementById('premHeadWrap')
  if (th && th.offsetHeight > 0) root.style.setProperty('--th', th.offsetHeight + 'px')
  const qt = document.querySelector('#paneQuota .qhead')
  if (qt instanceof HTMLElement && qt.offsetHeight > 0) root.style.setProperty('--qh', qt.offsetHeight + 'px')
}

function onResize(): void {
  syncHeaderH()
}

function blockLongPress(e: Event): void {
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
  if (t && t.tagName === 'IMG') return
  if (t && t.closest && t.closest('.fanq')) return
  e.preventDefault()
}

onMounted(() => {
  initMarket()
  syncHeaderH()
  window.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('resize', onResize)
  document.addEventListener('contextmenu', blockLongPress, { passive: false })
  document.addEventListener('selectstart', blockLongPress, { passive: false })
  document.addEventListener('dragstart', blockLongPress, { passive: false })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.visualViewport?.removeEventListener('resize', onResize)
  document.removeEventListener('contextmenu', blockLongPress)
  document.removeEventListener('selectstart', blockLongPress)
  document.removeEventListener('dragstart', blockLongPress)
})

watch(
  () => ui.tab,
  () => {
    void nextTick(() => syncHeaderH())
  },
)
</script>
