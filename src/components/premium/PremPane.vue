<template>
  <div id="panePrem" :style="{ '--pw': pw + 'px' }">
    <div class="title premhd" ref="premhdEl">
      <div class="addrow">
        <button id="addBtn" type="button" @click="onAddClick">添加自选</button>
        <input
          id="codeInput"
          ref="inputEl"
          :value="inputValue"
          placeholder="搜代码 / 中文名"
          @input="onInput"
          @keydown.enter.prevent="onEnter"
          @blur="onBlur"
        />
        <div id="sug" class="sug" :class="{ on: sug.open }">
          <template v-if="sug.items.length">
            <div v-for="it in sug.items" :key="it.code" class="sitem" :data-pick="it.code" @mousedown.prevent="pickSug(it.code)">
              <span v-html="escLink(cleanName(it.name))"></span><span class="scode">{{ it.code }}</span>
            </div>
          </template>
          <div v-else class="sempty">{{ sug.tip }}</div>
        </div>
      </div>
      <button id="cmpBtn" class="cmpbtn" type="button" @click="cmpOpen('ndx')">对比</button>
      <button id="rkBtn" class="rkbtn" type="button" @click="rkOpen">排行</button>
      <button id="alBtn" class="albtn" :class="{ on: alertsEnabled, live: hasHot }" type="button" @click="alOpen">提醒</button>
    </div>

    <div class="prem-stack">
      <div id="premHeadWrap" ref="headWrapEl">
        <table>
          <colgroup>
            <col v-for="n in 17" :key="n" />
          </colgroup>
          <thead>
            <tr>
              <th v-for="col in columns" :key="col.key" :class="headClass(col)" :data-sort="col.key" :data-label="col.label" @click="sortBy(col.key)">
                <span v-if="col.sub" class="th2"><b class="thl">{{ headLabel(col) }}</b><i>{{ col.sub }}</i></span>
                <span v-else>{{ headLabel(col) }}</span>
              </th>
            </tr>
          </thead>
        </table>
      </div>
      <div class="tblwrap" ref="tblWrapEl" @scroll.passive="onBodyScroll" @contextmenu="onContextMenu">
        <table>
          <colgroup>
            <col v-for="n in 17" :key="n" />
          </colgroup>
          <tbody id="tbody" @pointerdown="onBodyPointerDown" @pointermove="onBodyPointerMove" @pointerup="lpClear" @pointercancel="lpClear" @click="onBodyClick">
            <template v-if="rows.length">
              <tr v-for="row in rows" :key="row.code" :data-code="row.code" :data-quote="row.code" :class="{ hotrow: row.hot }" @click="onRowClick($event, row.code)">
                <td v-if="row.noData">
                  <span class="nm">{{ row.code }}</span><span class="cd">无数据</span>
                </td>
                <template v-if="row.noData">
                  <td colspan="14" style="color: var(--dim)"><span>—</span></td>
                </template>
                <template v-else>
                  <td><span class="nm" v-html="row.nameHtml"></span><span class="cd">{{ row.code }}</span></td>
                  <td class="cg" :class="row.chgCls">
                    <span v-if="row.halted" class="halt">停牌</span>
                    <span v-else v-html="row.chgHtml"></span>
                    <span class="sm">{{ row.priceText }}</span>
                  </td>
                  <td><span class="prem" :class="row.p1Cls" v-html="row.p1Html"></span></td>
                  <td>
                    <span class="prem2" :class="[row.p2Cls, { hot: row.hot }]" :data-c="row.code" :title="row.p2Title" v-html="row.p2Html"></span>
                  </td>
                  <td><span class="amtv" :class="{ na: row.amtNa }">{{ row.amtText }}</span></td>
                  <td><span class="fee">{{ row.feeText }}</span></td>
                  <td v-for="(rc, ri) in row.retCells" :key="ri" class="ret" :class="rc.cls">{{ rc.text }}</td>
                  <td class="ret" :class="row.ddCell.cls">{{ row.ddCell.text }}</td>
                </template>
              </tr>
            </template>
            <tr v-else>
              <td colspan="17" class="loading"><span>这个分类下还没有基金</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="pnote" id="premNote">
      IOPV溢价率 = 现价 ÷ IOPV − 1<br />（LOF基金用净值代替，IOPV/净值可能有延迟，仅做参考）<br />实时溢价率 = 现价 ÷ 盘中估值 − 1<br /><b
        >（实时溢价率含期货和汇率，比IOPV溢价率更及时、更准确）</b
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { CATS, RET_PERIODS } from '@/data'
import * as F from '@/lib/format'
import { alEnabled, alHotMap, alOpen } from '@/services/alerts'
import { cmpOpen } from '@/services/compare'
import { openQuote } from '@/services/history'
import { liveP, livePDetail, premBase, returnVal } from '@/services/premium'
import { rkOpen } from '@/services/rank'
import { addCodes, cleanName, hideSug, onSugInput, pickSug, sug } from '@/services/search'
import { market, ui } from '@/services/state'
import { closeLpMenu, openLpMenu } from '@/services/ui'
import type { PremDetail, Quote } from '@/types/market'

const escLink = F.escLink

interface HeadCol {
  key: string
  label: string
  sub?: string
  ret?: boolean
}

interface Cell {
  text: string
  cls: string
}

interface PremRow {
  code: string
  noData: boolean
  nameHtml: string
  chgHtml: string
  chgCls: string
  halted: boolean
  priceText: string
  p1Html: string
  p1Cls: string
  p2Html: string
  p2Cls: string
  p2Title: string
  amtText: string
  amtNa: boolean
  feeText: string
  retCells: Cell[]
  ddCell: Cell
  hot: boolean
}

const columns: HeadCol[] = [
  { key: 'name', label: '基金' },
  { key: 'chg', label: '涨跌', sub: '现价' },
  { key: 'prem', label: 'IOPV溢价率' },
  { key: 'prem2', label: '实时溢价率' },
  { key: 'amt', label: '成交额' },
  { key: 'fee', label: '管托费' },
  { key: 'w1', label: '近一周', ret: true },
  { key: 'm1', label: '近1月', ret: true },
  { key: 'm3', label: '近3月', ret: true },
  { key: 'm6', label: '近6月', ret: true },
  { key: 'ytd', label: '今年以来', ret: true },
  { key: 'y1', label: '近1年', ret: true },
  { key: 'y2', label: '近2年', ret: true },
  { key: 'y3', label: '近3年', ret: true },
  { key: 'y5', label: '近5年', ret: true },
  { key: 'y10', label: '近10年', ret: true },
  { key: 'dd', label: '高点回撤', ret: true },
]

const RET_SORT_KEYS = new Set(RET_PERIODS.map((r) => r.k).concat(['dd']))

const inputValue = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const headWrapEl = ref<HTMLElement | null>(null)
const tblWrapEl = ref<HTMLElement | null>(null)
const premhdEl = ref<HTMLElement | null>(null)
const pw = ref(0)

function signedNum(v: number): string {
  const sign = v >= 0 ? '+' : '−'
  return '<em class="sg">' + sign + '</em>' + Math.abs(v).toFixed(2)
}

function signPctHtml(v: number): string {
  return signedNum(v * 100) + '%'
}

function premTip(d: PremDetail): string {
  if (!d.estimated) return ''
  const parts: string[] = []
  if (d.navFallback) return '暂未取到盘中持仓或指数涨幅，按最新净值近似估算'
  if (d.holdings) {
    parts.push('前十大重仓股', '股票仓位')
    if (d.fxUsed) parts.push('汇率')
    if (d.futUsed) parts.push('期货')
    return '按最新一期' + parts.join('、') + '估算实时净值'
  }
  parts.push('跟踪指数')
  if (d.fxUsed) parts.push('汇率')
  if (d.futUsed) parts.push('期货')
  else if (d.closeOnly) parts.push('已完成交易日涨幅')
  return '按' + parts.join('、') + '估算实时净值'
}

function premFmtCell(v: number | null, isDd = false): Cell {
  if (isDd) {
    const cls = v === null ? 'flat' : v < 0 ? 'dn' : 'flat'
    return { text: F.ddFmt(v), cls }
  }
  const cls = v === null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'dn' : 'flat'
  return { text: F.retFmt(v), cls }
}

interface SortItem {
  code: string
  q: Quote | undefined
}

function sortVal(it: SortItem): string | number | null {
  const q = it.q
  if (!q) return null
  const k = market.sortKey
  if (k === 'price') return q.price || null
  if (k === 'prem') return premBase(it.code, q)
  if (k === 'prem2') return liveP(it.code)
  if (k === 'chg') return q.prev > 0 ? q.price / q.prev - 1 : null
  if (k === 'amt') return q.amt > 0 ? q.amt : null
  if (k === 'fee') return market.fees[it.code] !== undefined ? market.fees[it.code] : null
  if (RET_SORT_KEYS.has(k)) return returnVal(it.code, k)
  return q.name
}

const rows = computed<PremRow[]>(() => {
  const arr: SortItem[] = market.watch
    .filter((c) => {
      if (market.filter === 'all') return true
      return (market.cat[c] || 'custom') === market.filter
    })
    .map((c) => ({ code: c, q: market.quotes[c] }))

  arr.sort((a, b) => {
    const A = sortVal(a)
    const B = sortVal(b)
    if (A === null && B === null) return 0
    if (A === null) return 1
    if (B === null) return -1
    if (A === B) return 0
    return ((A as number) < (B as number) ? -1 : 1) * market.sortDir
  })

  const hot = alHotMap()
  const out: PremRow[] = []
  for (const it of arr) {
    const c = it.code
    const q = it.q
    if (!q) {
      out.push({
        code: c,
        noData: true,
        nameHtml: '',
        chgHtml: '',
        chgCls: '',
        halted: false,
        priceText: '',
        p1Html: '',
        p1Cls: '',
        p2Html: '',
        p2Cls: '',
        p2Title: '',
        amtText: '',
        amtNa: false,
        feeText: '',
        retCells: [],
        ddCell: { text: '', cls: '' },
        hot: false,
      })
      continue
    }
    const p1 = premBase(c, q)
    const p2d = livePDetail(c)
    const p2 = p2d ? p2d.v : null
    const chg = q.prev > 0 ? q.price / q.prev - 1 : null
    const halted = !(q.amt > 0) && q.price > 0
    let chgHtml = '—'
    if (chg !== null) chgHtml = signPctHtml(chg)
    const chgCls = chg === null ? 'flat' : chg > 0 ? 'up' : chg < 0 ? 'dn' : 'flat'
    const retCells: Cell[] = RET_PERIODS.map((rp) => premFmtCell(returnVal(c, rp.k)))
    const ddCell = premFmtCell(returnVal(c, 'dd'), true)
    const hotOn = !!hot[c]
    out.push({
      code: c,
      noData: false,
      nameHtml: F.escLink(F.niceName(c, q.name)),
      chgHtml,
      chgCls: halted ? 'flat' : chgCls,
      halted,
      priceText: q.price > 0 ? q.price.toFixed(3) : '—',
      p1Html: p1 === null ? '—' : signPctHtml(p1),
      p1Cls: F.premClass(p1),
      p2Html: p2 === null ? '—' : signPctHtml(p2),
      p2Cls: F.premClass(p2),
      p2Title: p2d ? premTip(p2d) : '',
      amtText: halted ? '无成交' : q.amt ? F.amtTxt(q.amt) : '—',
      amtNa: halted,
      feeText: market.fees[c] !== undefined ? market.fees[c].toFixed(2) + '%' : '—',
      retCells,
      ddCell,
      hot: hotOn,
    })
  }
  return out
})

const alertsEnabled = computed(() => alEnabled())
const hasHot = computed(() => Object.keys(alHotMap()).length > 0)

function headLabel(col: HeadCol): string {
  const on = market.sortKey === col.key
  return col.label + (on ? (market.sortDir < 0 ? ' ↓' : ' ↑') : '')
}

function headClass(col: HeadCol): string {
  const on = market.sortKey === col.key
  return (on ? 'sorted' : '') + (col.ret ? ' retth' : '')
}

function sortBy(key: string): void {
  if (market.sortKey === key) market.sortDir = -market.sortDir
  else {
    market.sortKey = key
    market.sortDir = key === 'name' ? 1 : -1
  }
}

function onBodyScroll(): void {
  if (headWrapEl.value && tblWrapEl.value) headWrapEl.value.scrollLeft = tblWrapEl.value.scrollLeft
}

function onInput(e: Event): void {
  const v = (e.target as HTMLInputElement).value
  inputValue.value = v
  onSugInput(v)
}

function onBlur(): void {
  setTimeout(hideSug, 200)
}

function onEnter(): void {
  const v = inputValue.value
  if (!v.trim()) return
  hideSug()
  addCodes(v)
  inputValue.value = ''
}

function onAddClick(): void {
  if (inputValue.value.trim()) {
    hideSug()
    addCodes(inputValue.value)
    inputValue.value = ''
  } else {
    inputEl.value?.focus()
  }
}

// ---------- 长按删除菜单 ----------
let lpTimer: ReturnType<typeof setTimeout> | null = null
let lpRowEl: HTMLElement | null = null
let lpCode = ''
let lpX = 0
let lpY = 0
let lpFired = false

function lpClear(): void {
  if (lpTimer) {
    clearTimeout(lpTimer)
    lpTimer = null
  }
  if (lpRowEl) {
    lpRowEl.classList.remove('lp')
    lpRowEl = null
  }
}

function findRowEl(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  return target.closest('tr[data-code]') as HTMLElement | null
}

function onBodyPointerDown(e: PointerEvent): void {
  const tr = findRowEl(e.target)
  if (!tr) return
  lpClear()
  lpFired = false
  lpRowEl = tr
  lpCode = tr.dataset.code || ''
  lpX = e.clientX
  lpY = e.clientY
  tr.classList.add('lp')
  lpTimer = setTimeout(() => {
    lpTimer = null
    if (lpRowEl) {
      lpRowEl.classList.remove('lp')
      lpRowEl = null
    }
    lpFired = true
    setTimeout(() => {
      lpFired = false
    }, 800)
    openLpMenu(lpCode, lpX, lpY)
  }, 520)
}

function onBodyPointerMove(e: PointerEvent): void {
  if (!lpTimer) return
  if (Math.abs(e.clientX - lpX) > 10 || Math.abs(e.clientY - lpY) > 10) lpClear()
}

function onBodyClick(e: MouseEvent): void {
  if (lpFired) {
    e.preventDefault()
    e.stopPropagation()
    lpFired = false
  }
}

function onContextMenu(e: MouseEvent): void {
  if (findRowEl(e.target)) e.preventDefault()
}

function onRowClick(e: MouseEvent, code: string): void {
  if (lpFired) return
  void e
  openQuote(code)
}

// ---------- 尺寸测量与 --pw / --rh ----------
let ro: ResizeObserver | null = null

function syncWidth(): void {
  const w = tblWrapEl.value?.clientWidth || 0
  if (w > 0) pw.value = w
  const root = document.documentElement
  const rh = premhdEl.value?.offsetHeight || 0
  if (rh > 0) root.style.setProperty('--rh', rh + 'px')
}

function onWinPointerUp(): void {
  lpClear()
}

function onWinResize(): void {
  closeLpMenu()
  syncWidth()
}

onMounted(() => {
  syncWidth()
  window.addEventListener('pointerup', lpClear)
  window.addEventListener('pointercancel', lpClear)
  window.addEventListener('resize', onWinResize)
  window.addEventListener('pointerup', onWinPointerUp)
  if ('ResizeObserver' in window && tblWrapEl.value) {
    ro = new ResizeObserver(() => syncWidth())
    ro.observe(tblWrapEl.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerup', lpClear)
  window.removeEventListener('pointercancel', lpClear)
  window.removeEventListener('resize', onWinResize)
  window.removeEventListener('pointerup', onWinPointerUp)
  ro?.disconnect()
})

watch(
  () => ui.tab,
  () => {
    if (ui.tab === 'prem') setTimeout(syncWidth, 0)
  },
)

void CATS
</script>
