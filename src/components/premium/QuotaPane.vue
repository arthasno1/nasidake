<template>
  <div id="paneQuota" class="qpanel">
    <div class="qhead">
      <div id="qSeg" class="vseg">
        <div class="vchip" :class="{ on: ui.qCat === 'ndx' }" data-qcat="ndx" @click="setQCat('ndx')">纳指额度</div>
        <div class="vchip" :class="{ on: ui.qCat === 'sp' }" data-qcat="sp" @click="setQCat('sp')">标普额度</div>
      </div>
    </div>
    <div id="qHeadWrap" ref="headWrapEl">
      <table>
        <thead>
          <tr>
            <th v-for="col in columns" :key="col.key" :class="headClass(col.key)" :data-sort="col.key" :data-label="col.label" @click="sortBy(col.key)">
              <span>{{ headLabel(col) }}</span>
            </th>
          </tr>
        </thead>
      </table>
    </div>
    <div class="tblwrap" ref="tblWrapEl" @scroll.passive="onBodyScroll">
      <table>
        <tbody id="qbody">
          <tr v-for="row in rows" :key="row.code">
            <td :data-qcode="row.code"><span class="nm" v-html="row.nameHtml"></span><span class="cd">{{ row.code }}</span></td>
            <td><span class="lim" :class="{ na: row.limNa }">{{ row.limText }}</span></td>
            <td><span class="num">{{ row.feeText }}</span></td>
            <td><span class="num">{{ row.teText }}</span></td>
            <td><span class="num" :class="row.ret.cls">{{ row.ret.text }}</span></td>
            <td><span class="num" :class="row.y2.cls">{{ row.y2.text }}</span></td>
            <td><span class="num" :class="row.y3.cls">{{ row.y3.text }}</span></td>
            <td><span class="num" :class="row.y5.cls">{{ row.y5.text }}</span></td>
            <td><span class="num" :class="row.y10.cls">{{ row.y10.text }}</span></td>
            <td><span class="num" :class="row.since.cls">{{ row.since.text }}</span></td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="10" class="loading"><span>正在拉取额度…</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="qfoot" id="qFoot">
      <div id="qFootNdx" :style="{ display: ui.qCat === 'sp' ? 'none' : '' }">
        <div class="qsum">总额度61元 | 共9只</div>
        <div class="qfn">*注：南方(I类)、天弘(D类)、广发(F类)在其直销平台分别限额200、100、200元</div>
        <div class="qfn">*以下产品多份额额度不叠加：华泰柏瑞纳斯达克100ETF联接、博时纳斯达克100ETF联接</div>
      </div>
      <div id="qFootSp" :style="{ display: ui.qCat === 'sp' ? '' : 'none' }">
        <div class="qsum">总额度1元 | 共1只</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { OTC, SPOTC } from '@/data'
import * as F from '@/lib/format'
import { dirPaused, dirVal, limPaused, limVal, loadStats, qName, qSortVal } from '@/services/quota'
import { market, ui } from '@/services/state'
import type { QuotaCat, QuotaRow } from '@/types/market'

interface QuotaCol {
  key: string
  label: string
}

interface QCell {
  text: string
  cls: string
}

interface QuotaDisplayRow {
  code: string
  nameHtml: string
  limText: string | number
  limNa: boolean
  feeText: string
  teText: string
  ret: QCell
  y2: QCell
  y3: QCell
  y5: QCell
  y10: QCell
  since: QCell
}

const columns: QuotaCol[] = [
  { key: 'name', label: '基金' },
  { key: 'lim', label: '额度' },
  { key: 'fee', label: '费率' },
  { key: 'trk', label: '误差' },
  { key: 'ret', label: '近1年' },
  { key: 'y2', label: '近2年' },
  { key: 'y3', label: '近3年' },
  { key: 'y5', label: '近5年' },
  { key: 'y10', label: '近10年' },
  { key: 'since', label: '成立以来' },
]

const headWrapEl = ref<HTMLElement | null>(null)
const tblWrapEl = ref<HTMLElement | null>(null)

function qRetCell(v: number | null): QCell {
  if (v == null || isNaN(v)) return { text: '—', cls: 'fl' }
  return { text: v.toFixed(2) + '%', cls: v > 0 ? 'up' : v < 0 ? 'dn' : 'fl' }
}

const rows = computed<QuotaDisplayRow[]>(() => {
  const source: QuotaRow[] = ui.qCat === 'sp' ? SPOTC : OTC
  const arr = source.slice()
  arr.sort((x, y) => {
    const A = qSortVal(x, ui.qKey)
    const B = qSortVal(y, ui.qKey)
    if (typeof A === 'string') return String(A).localeCompare(String(B), 'zh')
    if (A === B) return (y[6] as number) - (x[6] as number)
    return ((A as number) < (B as number) ? -1 : 1) * ui.qDir
  })
  const out: QuotaDisplayRow[] = []
  for (const e of arr) {
    const c = e[0]
    const st = market.stat[c] || null
    const lp = limPaused(e)
    const lim = limVal(e)
    const limTxt = lp ? '暂停' : lim
    const te0 = st && st.te ? st.te : e[8]
    const teText = te0 == null || isNaN(te0) ? '--' : te0.toFixed(2) + (e[10] ? '%' : '')
    const ret = st && st.ret != null ? st.ret : e[6]
    out.push({
      code: c,
      nameHtml: F.escLink(qName(e)),
      limText: limTxt,
      limNa: !lp && !(lim > 0),
      feeText: e[5].toFixed(2) + '%',
      teText,
      ret: qRetCell(ret),
      y2: qRetCell(st ? (st.y2 ?? null) : null),
      y3: qRetCell(st ? (st.y3 ?? null) : null),
      y5: qRetCell(st ? (st.y5 ?? null) : null),
      y10: qRetCell(st ? (st.y10 ?? null) : null),
      since: qRetCell(st ? (st.since ?? null) : null),
    })
  }
  void dirPaused
  void dirVal
  return out
})

function headLabel(col: QuotaCol): string {
  const on = ui.qKey === col.key
  return col.label + (on ? (ui.qDir < 0 ? ' ↓' : ' ↑') : '')
}

function headClass(key: string): string {
  return ui.qKey === key ? 'sorted' : ''
}

function sortBy(key: string): void {
  if (ui.qKey === key) ui.qDir = -ui.qDir
  else {
    ui.qKey = key
    ui.qDir = key === 'name' ? 1 : -1
  }
  ui.qTouched = true
}

function setQCat(k: QuotaCat): void {
  if (ui.qCat === k) return
  ui.qCat = k
  ui.qKey = 'lim'
  ui.qDir = -1
  if (market.statDate !== F.todayStr()) loadStats()
}

function onBodyScroll(): void {
  if (headWrapEl.value && tblWrapEl.value) headWrapEl.value.scrollLeft = tblWrapEl.value.scrollLeft
}

onMounted(() => {
  if (ui.qCat !== 'sp' && market.statDate !== F.todayStr()) {
    /* 数据加载由 ui.switchTab / 进入面板时触发 */
  }
})

onBeforeUnmount(() => {
  /* no-op */
})
</script>
