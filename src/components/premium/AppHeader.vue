<template>
  <header>
    <div class="wrap">
      <div class="hd">
        <h1 data-owner-toggle @click="onTitleClick">纳斯达克</h1>
        <div id="idxRow" class="idxrow">
          <div v-for="it in idxItems" :key="it.id" :id="it.id" class="ix" :data-idx="it.key" @click="openIdx(it.key)">
            <span class="r1">
              <b>{{ it.name }}</b>
              <span class="v" :class="it.spot.cls">{{ it.spot.text }}</span>
            </span>
            <span class="f">{{ it.futLabel }} <span :class="it.fut.cls">{{ it.fut.text }}</span></span>
          </div>
        </div>
        <div id="statusBox" class="hdst" :class="{ show: market.status.show }">
          <span id="statusDot" class="dot" :class="{ off: !market.status.show, err: market.status.show && market.status.cls === 'err' }"></span>
          <span id="statusTxt">{{ statusText }}</span>
        </div>
        <button
          class="themeBtn"
          type="button"
          :aria-label="theme.mode === 'dark' ? '切换到亮色' : '切换到暗色'"
          :title="theme.mode === 'dark' ? '切换到亮色' : '切换到暗色'"
          @click="toggleTheme"
        >
          <svg v-if="theme.mode === 'dark'" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.5 8.5 0 1 0 10.8 10.8Z" />
          </svg>
        </button>
      </div>
      <div id="tabBar" class="tabs">
        <div v-for="t in tabs" :key="t.key" class="tab" :class="{ on: ui.tab === t.key }" :data-tab="t.key" @click="switchTab(t.key)">{{ t.label }}</div>
      </div>
      <div class="meta">
        <span id="quoteTime">{{ meta.left }}</span>
        <span id="countTxt">{{ meta.count }}</span>
        <span id="resetTxt" class="lk" :style="{ display: ui.tab === 'prem' ? '' : 'none' }" @click="onReset">恢复默认</span>
      </div>
      <div id="catBar" class="bar" :style="{ display: ui.tab === 'prem' ? '' : 'none' }">
        <div v-for="chip in chips" :key="chip.f" class="chip" :class="{ on: market.filter === chip.f }" :data-f="chip.f" @click="setFilter(chip.f)">
          <span>{{ chip.label }}</span>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'

import { CATS } from '@/data'
import { openIdx } from '@/services/history'
import { market, ui } from '@/services/state'
import { theme, toggleTheme } from '@/services/theme'
import { metaTexts, openConfirm, resetDefaultList, switchTab } from '@/services/ui'
import type { IdxQuote, TabKey } from '@/types/market'
import { pctCls, pctTxt } from '@/lib/format'

interface IdxItem {
  id: string
  key: 'ndx' | 'sp' | 'dji'
  name: string
  futSym: string
  futLabel: string
  spot: { text: string; cls: string }
  fut: { text: string; cls: string }
}

const tabs: { key: TabKey; label: string }[] = [
  { key: 'prem', label: '场内溢价' },
  { key: 'quota', label: '场外额度' },
  { key: 'val', label: '市场情绪' },
  { key: 'com', label: '纳指社群' },
  { key: 'acc', label: '免5开户' },
]

function fmtSpot(d: IdxQuote | null): { text: string; cls: string } {
  if (!d) return { text: '—', cls: 'fl' }
  if (Math.abs(d.pct) < 0.005) return { text: Math.round(d.px).toLocaleString('en-US'), cls: '' }
  return { text: pctTxt(d.pct), cls: pctCls(d.pct) }
}

function fmtFut(sym: string): { text: string; cls: string } {
  const fu = market.fut[sym]
  if (fu === null || fu === undefined) return { text: '—', cls: 'fl' }
  const fp = fu * 100
  return { text: pctTxt(fp), cls: pctCls(fp) }
}

const idxItems = computed<IdxItem[]>(() => [
  {
    id: 'ixNdx',
    key: 'ndx',
    name: '纳指100',
    futSym: 'NQ',
    futLabel: '纳指期货',
    spot: fmtSpot(market.idx.ndx),
    fut: fmtFut('NQ'),
  },
  {
    id: 'ixSp',
    key: 'sp',
    name: '标普500',
    futSym: 'ES',
    futLabel: '标普期货',
    spot: fmtSpot(market.idx.sp),
    fut: fmtFut('ES'),
  },
  {
    id: 'ixDji',
    key: 'dji',
    name: '道琼斯',
    futSym: 'YM',
    futLabel: '道指期货',
    spot: fmtSpot(market.idx.dji),
    fut: fmtFut('YM'),
  },
])

const statusText = computed(() => (market.status.show ? market.status.txt : '连接中'))

const meta = computed(() => metaTexts())

interface Chip {
  f: string
  label: string
}

const chips = computed<Chip[]>(() => {
  const counts: Record<string, number> = { all: 0 }
  for (const c of CATS) counts[c.key] = 0
  for (const code of market.watch) {
    counts.all++
    const k = market.cat[code] || 'custom'
    counts[k] = (counts[k] || 0) + 1
  }
  const out: Chip[] = [{ f: 'all', label: '全部自选' }]
  for (const c of CATS) out.push({ f: c.key, label: c.label })
  if (counts.custom) out.push({ f: 'custom', label: '其他 ' + counts.custom })
  return out
})

const taps = reactive<number[]>([])

/** 连点标题三次切换访问统计 */
function onTitleClick(): void {
  const now = Date.now()
  while (taps.length && now - taps[0] > 1000) taps.shift()
  taps.push(now)
  if (taps.length >= 3) {
    taps.length = 0
    ui.ownerStatsOn = !ui.ownerStatsOn
  }
}

function setFilter(f: string): void {
  market.filter = f
}

function onReset(): void {
  openConfirm('恢复默认清单？', '当前自选与分类会被清空，恢复成内置的 20 只基金。此操作不可撤销。', '确认恢复', () => {
    resetDefaultList()
  })
}
</script>
