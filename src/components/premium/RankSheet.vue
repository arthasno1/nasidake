<template>
  <div id="rkSheet" class="sheet" :class="{ on: ui.sheet === 'rank' }" :style="{ '--pw': pw + 'px' }">
    <div class="sh-hd">
      <div>
        <div class="sh-t">基金排行榜</div>
        <div id="rkSub" class="sh-s">{{ subText }}</div>
      </div>
      <div class="sh-x" id="rkClose" @click="rkClose">×</div>
    </div>
    <div id="rkBody" class="sh-bd" ref="bodyEl" @scroll.passive="onScroll">
      <table class="rktbl">
        <colgroup>
          <col v-for="n in 15" :key="n" />
        </colgroup>
        <thead>
          <tr>
            <th class="rkc0" id="rkReset" data-label="基金">基金</th>
            <th
              v-for="col in cols"
              :key="col.k"
              :data-k="col.k"
              :data-label="col.label"
              :class="{ sorted: rank.sortKey === col.k }"
              @click="sortBy(col.k)"
            >
              {{ colLabel(col) }}
            </th>
          </tr>
        </thead>
        <tbody id="rkList">
          <tr v-if="rank.err">
            <td colspan="15"><div class="rkempty">{{ rank.err }}</div></td>
          </tr>
          <tr v-else-if="!rank.rows">
            <td colspan="15"><div class="rkempty">正在拉取全市场 ETF 与 LOF 数据…<br />首次打开约需几秒</div></td>
          </tr>
          <template v-else>
            <tr v-for="row in rows" :key="row.code" class="rkrow" :data-code="row.code" :data-name="row.rawName" @click="onRowClick(row)">
              <td class="c0"><span class="nm" v-html="row.nameHtml"></span><span class="cd">{{ row.code }}</span></td>
              <td class="price" :class="{ na: !row.hasPx }">{{ row.priceText }}</td>
              <td class="pct" :class="row.chgCls">{{ row.chgText }}</td>
              <td class="pct" :class="row.premCls">{{ row.premText }}</td>
              <td class="amtc" :class="{ na: !row.hasAmt }">{{ row.amtText }}</td>
              <td v-for="(c, ci) in row.cells" :key="ci" class="pct" :class="c.cls">{{ c.text }}</td>
            </tr>
            <tr v-if="moreLeft > 0" class="rkmrow">
              <td colspan="15"><button type="button" class="rkmore" id="rkMore" @click="loadMore">加载更多（还有 {{ moreLeft }} 只）</button></td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { RKCOLS } from '@/data'
import * as F from '@/lib/format'
import { rkClose, rkDisp, rkLivePrem, rkPick, rkSorted, rkVal } from '@/services/rank'
import { market, ui } from '@/services/state'
import type { RankRow } from '@/types/market'

interface RankCol {
  k: string
  label: string
}

interface RankDisplayCell {
  text: string
  cls: string
}

interface RankDisplayRow {
  code: string
  rawName: string
  nameHtml: string
  hasPx: boolean
  priceText: string
  chgText: string
  chgCls: string
  premText: string
  premCls: string
  amtText: string
  hasAmt: boolean
  cells: RankDisplayCell[]
  row: RankRow
}

const cols: RankCol[] = [
  { k: 'price', label: '价格' },
  { k: 'chg', label: '涨跌幅' },
  { k: 'prem2', label: '实时溢价率' },
  { k: 'amt', label: '日均成交' },
  { k: 'Z', label: '近一周' },
  { k: 'Y', label: '近一月' },
  { k: '6Y', label: '近6月' },
  { k: 'JN', label: '今年以来' },
  { k: '1N', label: '近一年' },
  { k: '2N', label: '近2年' },
  { k: '3N', label: '近3年' },
  { k: '5N', label: '近5年' },
  { k: '10Y', label: '近10年' },
  { k: 'LN', label: '成立来' },
]

const rank = computed(() => market.rank)
const bodyEl = ref<HTMLElement | null>(null)
const pw = ref(390)

const subText = computed(() => {
  const r = market.rank
  if (r.loading) return r.sub || '正在拉取全市场 ETF 与 LOF 数据…'
  if (r.rows) {
    let t = '更新 ' + F.rkClock(r.ts)
    if (r.tloading && r.tprog) t += ' · 近10年计算中 ' + r.tprog[0] + '/' + r.tprog[1]
    return t
  }
  if (r.err) return r.sub || '拉取失败'
  return '全部 ETF + LOF · 按累计净值区间收益排序'
})

const rows = computed<RankDisplayRow[]>(() => {
  const r = market.rank
  if (!r.rows) return []
  const arr = rkSorted()
  const n = Math.min(r.shown, arr.length)
  const out: RankDisplayRow[] = []
  for (let i = 0; i < n; i++) {
    const row = arr[i]
    const q = r.q[row.c]
    const px = q && q[0] ? parseFloat(String(q[0])) : null
    const chg = q ? q[1] : null
    const amt = q ? q[2] : null
    const waitQ = !q && !!r.qloading
    const prem2 = rkLivePrem(row)
    const cells: RankDisplayCell[] = []
    for (let j = 4; j < RKCOLS.length; j++) {
      const k = RKCOLS[j]
      const v = rkVal(row, k)
      let txt: string
      if (k === '10Y' && v == null && r.ten[row.c] === undefined && r.tloading) txt = '…'
      else txt = F.rkPctTxt(v)
      cells.push({ text: txt, cls: txt === '…' ? 'na' : F.rkCellCls(v) })
    }
    out.push({
      code: row.c,
      rawName: row.n,
      nameHtml: F.escLink(rkDisp(row)),
      hasPx: !!px,
      priceText: px ? String(q?.[0]) : waitQ ? '…' : '—',
      chgText: waitQ ? '…' : F.rkPctTxt(chg),
      chgCls: waitQ ? 'na' : F.rkCellCls(chg),
      premText: prem2 == null ? (waitQ ? '…' : '—') : F.rkPctTxt(prem2 * 100),
      premCls: prem2 == null ? 'na' : F.rkCellCls(prem2),
      amtText: amt ? F.rkAmtTxt(amt) : waitQ ? '…' : '—',
      hasAmt: !!amt,
      cells,
      row,
    })
  }
  return out
})

const moreLeft = computed(() => {
  const r = market.rank
  if (!r.rows) return 0
  return Math.max(0, r.rows.length - Math.min(r.shown, r.rows.length))
})

function colLabel(col: RankCol): string {
  const on = market.rank.sortKey === col.k
  return col.label + (on ? (market.rank.sortDir < 0 ? ' ↓' : ' ↑') : '')
}

function sortBy(k: string): void {
  const r = market.rank
  if (k === r.sortKey) r.sortDir = -r.sortDir
  else {
    r.sortKey = k
    r.sortDir = -1
  }
  r.shown = 120
  if (bodyEl.value) bodyEl.value.scrollTop = 0
}

function onScroll(): void {
  const r = market.rank
  const el = bodyEl.value
  if (!el || !r.rows) return
  if (el.scrollTop + el.clientHeight > el.scrollHeight - 260 && r.shown < r.rows.length) {
    r.shown = Math.min(r.shown + 120, r.rows.length)
  }
}

function loadMore(): void {
  const r = market.rank
  r.shown = Math.min(r.shown + 120, r.rows ? r.rows.length : r.shown)
}

function onRowClick(row: RankDisplayRow): void {
  rkPick(row.code, row.rawName)
}

function syncPw(): void {
  const el = document.getElementById('rkSheet')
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
    if (s === 'rank') {
      void nextTick(() => {
        syncPw()
        if (bodyEl.value) {
          bodyEl.value.scrollLeft = 0
          bodyEl.value.scrollTop = 0
        }
      })
      setTimeout(() => {
        if (ui.sheet === 'rank' && bodyEl.value) {
          bodyEl.value.scrollLeft = 0
          bodyEl.value.scrollTop = 0
        }
      }, 60)
    }
  },
)
</script>
