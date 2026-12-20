<template>
  <div id="cmpSheet" class="sheet" :class="{ on: ui.sheet === 'cmp' }" :style="{ '--pw': pw + 'px' }">
    <div class="sh-hd">
      <div class="cmp-headrow">
        <div>
          <div class="sh-t">收益对比</div>
          <div id="cmpSub" class="sh-s">{{ subText }}</div>
        </div>
        <div class="sh-x" id="cmpClose" @click="cmpClose">×</div>
      </div>
      <div class="cmpsw" id="cmpSwitch">
        <button type="button" class="csw" :class="{ on: market.cmp.mode === 'ndx' }" data-m="ndx" @click="setMode('ndx')">纳指对比</button>
        <button type="button" class="csw" :class="{ on: market.cmp.mode === 'sp' }" data-m="sp" @click="setMode('sp')">标普500对比</button>
      </div>
    </div>
    <div class="sh-bd" id="cmpBody" ref="bodyEl">
      <table class="rktbl cmptbl">
        <colgroup>
          <col v-for="n in 6" :key="n" />
        </colgroup>
        <thead>
          <tr>
            <th class="rkc0">基金</th>
            <th
              v-for="col in CMP_COLS"
              :key="col.k"
              :data-k="col.k"
              :data-label="col.label"
              :class="{ sorted: market.cmp.sortKey === col.k }"
              @click="sortBy(col.k)"
            >
              {{ headLabel(col) }}
            </th>
          </tr>
        </thead>
        <tbody id="cmpList">
          <tr v-for="row in rows" :key="row.code" class="cmprow" :data-code="row.code">
            <td class="c0">
              <span class="nm">{{ row.name }}</span>
              <span class="cd">{{ row.code }}<em class="ctag" :class="row.tagCls">{{ row.tag }}</em></span>
            </td>
            <td v-for="(c, i) in row.cells" :key="i" class="pct" :class="c.cls">{{ c.text }}</td>
          </tr>
        </tbody>
      </table>
      <div class="rknote" id="cmpNote">对比范围：场内溢价与场外额度中的对应指数基金（含 ETF、LOF 与场外指数基金）。区间涨幅取天天基金阶段涨幅；近10年按累计净值现算，成立不足10年显示「—」。转型基金按现基金合同生效日起算。</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { CMP_COLS } from '@/data'
import * as F from '@/lib/format'
import { cmpClose, cmpLoadMode } from '@/services/compare'
import { market, ui } from '@/services/state'
import type { CompareRow } from '@/types/market'

interface CmpCell {
  text: string
  cls: string
}

interface CmpDisplayRow {
  code: string
  name: string
  tag: string
  tagCls: string
  cells: CmpCell[]
}

const bodyEl = ref<HTMLElement | null>(null)
const pw = ref(390)

const subText = computed(() => {
  const c = market.cmp
  const rows = c.rows || []
  let loaded = 0
  let pending = 0
  for (const r of rows) {
    if (r.vals && !r.failed) loaded++
    if (r.pending) pending++
  }
  return (
    (c.mode === 'sp' ? '标普500' : '纳指') +
    ' · 场内 + 场外' +
    (pending ? ' · 加载中 ' + loaded + '/' + rows.length : ' · 共 ' + rows.length + ' 只') +
    ' · 区间收益率（净值增长，不包括溢价波动）'
  )
})

const rows = computed<CmpDisplayRow[]>(() => {
  const c = market.cmp
  const arr = (c.rows || []).slice()
  const k = c.sortKey
  const d = c.sortDir
  arr.sort((a, b) => {
    const x = a.vals ? a.vals[k] : null
    const y = b.vals ? b.vals[k] : null
    if (x == null && y == null) return 0
    if (x == null) return 1
    if (y == null) return -1
    if (x === y) return 0
    return d * (x - y)
  })
  return arr.map((r: CompareRow) => {
    const tag = r.tag || '场外'
    const tagCls = tag === '场内' ? 'ex' : tag === 'LOF' ? 'lof' : 'otc'
    const cells: CmpCell[] = []
    for (const col of CMP_COLS) {
      const vv = r.vals ? r.vals[col.k] : null
      if (r.pending && !r.vals) cells.push({ text: '…', cls: 'na' })
      else if (vv == null || !Number.isFinite(vv)) cells.push({ text: '—', cls: 'na' })
      else {
        const pv = vv * 100
        cells.push({ text: F.rkPctTxt(pv), cls: F.rkCellCls(pv) })
      }
    }
    return { code: r.code, name: r.name, tag, tagCls, cells }
  })
})

function headLabel(col: { k: string; label: string }): string {
  const c = market.cmp
  return col.label + (col.k === c.sortKey ? (c.sortDir < 0 ? ' ↓' : ' ↑') : '')
}

function sortBy(k: string): void {
  const c = market.cmp
  if (k === c.sortKey) c.sortDir = -c.sortDir
  else {
    c.sortKey = k
    c.sortDir = -1
  }
  if (bodyEl.value) bodyEl.value.scrollTop = 0
}

function setMode(m: 'ndx' | 'sp'): void {
  if (market.cmp.mode === m) return
  cmpLoadMode(m)
  if (bodyEl.value) {
    bodyEl.value.scrollTop = 0
    bodyEl.value.scrollLeft = 0
  }
}

function syncPw(): void {
  const el = document.getElementById('cmpSheet')
  if (el && el.clientWidth > 0) pw.value = el.clientWidth
}

onMounted(() => {
  window.addEventListener('resize', syncPw)
  void nextTick(() => syncPw())
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncPw)
})

watch(
  () => ui.sheet,
  (s) => {
    if (s === 'cmp') {
      void nextTick(() => {
        syncPw()
        if (bodyEl.value) {
          bodyEl.value.scrollLeft = 0
          bodyEl.value.scrollTop = 0
        }
      })
    }
  },
)
</script>
