<template>
  <div id="qsheet" class="sheet" :class="{ on: ui.sheet === 'q' && !!focused }">
    <div class="sh-hd">
      <div>
        <div id="qTitle" class="sh-t" v-html="titleHtml"></div>
        <div id="qSub" class="sh-s">{{ code }} · 行情 / 历史溢价 / 重仓</div>
      </div>
      <div class="sh-x" id="qClose" @click="onClose">×</div>
    </div>
    <div class="sh-bd">
      <div class="qpricebar">
        <div id="qPrice" class="qprice">
          <span class="qp-last" :class="chgCls">{{ qFin(q?.price) }}</span>
          <span class="qp-chg" :class="chgCls">{{ qPctText(pct) }}</span>
        </div>
        <button type="button" id="qDel" class="qdel" :class="{ qadd: !inWatch }" @click="onToggleWatch">{{ inWatch ? '删除自选' : '加入自选' }}</button>
      </div>

      <div id="qTrack" class="qtrack" :class="{ on: !!track }">
        <template v-if="track">
          <span>跟踪指数：<b>{{ track.label }}</b></span>
          <span class="qt-r" :class="track.cls">{{ track.ptext }}</span>
          <span v-if="track.futText" class="qt-r" :class="track.futCls">{{ track.futText }}</span>
        </template>
      </div>

      <div class="qhist">
        <div class="qhold-h">
          <span>历史实时溢价率</span><i>近半年日终 · 收盘价 ÷ 当时最新净值</i>
        </div>
        <div class="hstat">
          <div class="k">
            <div id="sLast" class="kv" :class="hist.lastCls">{{ hist.lastText }}</div>
            <div class="kl">最新溢价率</div>
          </div>
          <div class="k">
            <div id="sPct" class="kv">{{ hist.pctText }}</div>
            <div class="kl">溢价分位</div>
          </div>
          <div class="k">
            <div id="sLo" class="kv">{{ hist.loText }}</div>
            <div class="kl">溢价最低</div>
          </div>
          <div class="k">
            <div id="sHi" class="kv">{{ hist.hiText }}</div>
            <div class="kl">溢价最高</div>
          </div>
        </div>
        <div class="chartbox">
          <canvas
            id="hc"
            ref="hcRef"
            @touchstart.passive="onTouchStart"
            @touchmove="onTouchMove"
            @touchend.passive="onTouchEnd"
            @touchcancel.passive="onTouchEnd"
            @mousemove="onMouseMove"
            @mouseleave="onMouseLeave"
          ></canvas>
          <div
            id="tip"
            class="tip"
            :style="{ display: tipInfo ? 'block' : 'none', left: tipInfo ? tipLeft + 'px' : '', top: tipInfo ? tipInfo.top + 'px' : '' }"
            v-html="tipInfo?.html"
          ></div>
        </div>
        <div id="hNote" class="hnote">{{ histNote }}</div>
      </div>

      <div class="qhold">
        <div class="qhold-h">
          <span>十大重仓股<em id="qHoldMode" class="qhmode" :class="{ on: !!holdMode, rest: holdMode === '休市' }">{{ holdMode }}</em></span>
          <i id="qHoldPeriod">{{ holdPeriod }}</i>
        </div>
        <div class="qhold-cols"><span></span><span>股票</span><span>持仓占比</span><span>涨跌</span></div>
        <div id="qHoldList">
          <div v-if="!holdStocks.length" class="qempty">{{ focused?.holdings ? '暂无重仓股数据' : '读取中…' }}</div>
          <template v-else>
            <div v-for="(s, i) in holdStocks" :key="s.fc + '_' + i" class="qhold-row" :data-qhold="s.fc">
              <span class="qrank">{{ i + 1 }}</span>
              <span class="qnm"><b>{{ s.name || '—' }}</b><span>{{ s.code || '' }}</span></span>
              <span class="qw">{{ Number.isFinite(s.w) ? s.w.toFixed(2) + '%' : '—' }}</span>
              <span class="qchg" :class="stockCls(s.fc)"><b>{{ stockChgText(s.fc) }}</b></span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import * as F from '@/lib/format'
import { loadFees, poll, saveWatch } from '@/services/core'
import { closeQuote, livePremOfQuote } from '@/services/history'
import { stockChgPct } from '@/services/premium'
import { market, ui } from '@/services/state'
import { chartColor, theme } from '@/services/theme'
import { afterWatchChange, openConfirm, removeFund, toast } from '@/services/ui'
import type { HistPoint } from '@/types/market'

const hcRef = ref<HTMLCanvasElement | null>(null)
const tipW = ref(120)
const qFin = F.qFin
const qPctText = F.qPctText

const focused = computed(() => market.quoteFocus)
const code = computed(() => focused.value?.code || '')
const q = computed(() => market.quotes[code.value])
const inWatch = computed(() => market.watch.indexOf(code.value) >= 0)

const titleHtml = computed(() => {
  const c = code.value
  if (!c) return ''
  return F.escLink(F.niceName(c, q.value?.name || c))
})

const pct = computed(() => {
  const qq = q.value
  if (!qq) return null
  return qq.prev > 0 ? ((qq.price - qq.prev) / qq.prev) * 100 : null
})

const chgCls = computed(() => {
  const qq = q.value
  if (!qq) return ''
  return F.qColor(qq.price - qq.prev)
})

interface TrackInfo {
  label: string
  cls: string
  ptext: string
  futText: string
  futCls: string
}

const track = computed<TrackInfo | null>(() => {
  const c = code.value
  const qq = q.value
  const cat = market.cat[c] || ''
  const nm = qq?.name || ''
  let key: 'ndx' | 'sp' | 'dji' | '' = ''
  let label = ''
  let futKey = ''
  if (cat === 'dji' || /道琼斯|道指|DOW/i.test(nm)) {
    key = 'dji'
    label = '道琼斯工业平均'
    futKey = 'YM'
  } else if (cat === 'sp500' || /标普|S&P|SP500/i.test(nm)) {
    key = 'sp'
    label = '标普500指数'
    futKey = 'ES'
  } else if (cat === 'ndx' || cat === 'ndxtech' || /纳指|纳斯达克|NASDAQ/i.test(nm)) {
    key = 'ndx'
    label = '纳斯达克100指数'
    futKey = 'NQ'
  }
  if (!key) return null
  const d = market.idx[key]
  if (!d) return null
  const fv = market.fut[futKey]
  const out: TrackInfo = {
    label,
    cls: F.qColor(d.pct),
    ptext: Math.round(d.px).toLocaleString('en-US') + ' ' + F.qPctText(d.pct),
    futText: '',
    futCls: '',
  }
  if (fv !== null && fv !== undefined && Number.isFinite(fv)) {
    out.futText = futKey + '期货 ' + F.qPctText(fv * 100)
    out.futCls = F.qColor(fv * 100)
  }
  return out
})

// ---------------- 历史溢价统计 ----------------
interface HistStats {
  lastText: string
  lastCls: string
  pctText: string
  loText: string
  hiText: string
}

const hist = computed<HistStats>(() => {
  const pts = focused.value?.histPts || []
  if (!pts.length) return { lastText: '—', lastCls: '', pctText: '—', loText: '—', hiText: '—' }
  const vs = pts.map((p) => p.v)
  const live = livePremOfQuote(code.value)
  const last = live === null ? vs[vs.length - 1] : live
  const sorted = vs.slice().sort((a, b) => a - b)
  let rank = 0
  for (let i = 0; i < sorted.length; i++) if (sorted[i] <= last) rank = i
  const pctv = sorted.length > 1 ? (rank / (sorted.length - 1)) * 100 : 0
  const hi = Math.max(...vs)
  const lo = Math.min(...vs)
  return {
    lastText: (last >= 0 ? '+' : '') + (last * 100).toFixed(2) + '%',
    lastCls: last >= 0 ? 'up' : 'dn',
    pctText: pctv.toFixed(0) + '%',
    loText: (lo * 100).toFixed(2) + '%',
    hiText: '+' + (hi * 100).toFixed(2) + '%',
  }
})

const histNote = computed(() => {
  const f = focused.value
  if (!f) return ''
  const pts = f.histPts || []
  if (pts.length) {
    return '共 ' + pts.length + ' 个交易日：' + pts[0].d + ' 至 ' + pts[pts.length - 1].d + '。历史实时溢价率 = 当日收盘价 ÷ 当时已披露的最新净值 − 1 估算；「最新」为当前实时溢价率（含期货与汇率口径）。'
  }
  if (f.histState === 'empty') return '这只基金的历史数据没取到'
  if (f.histState === 'loading') return '装载历史数据…'
  return ''
})

// ---------------- 历史溢价 canvas ----------------
interface HistGeo {
  pts: HistPoint[]
  X: (i: number) => number
  Y: (v: number) => number
  w: number
  padL: number
  padR: number
  vmax: number
  vmin: number
}

let histGeo: HistGeo | null = null

const tipInfo = ref<{ html: string; px: number; top: number } | null>(null)
const tipLeft = computed(() => {
  const t = tipInfo.value
  if (!t || !histGeo) return 0
  return Math.min(Math.max(t.px, tipW.value / 2 + 2), histGeo.w - tipW.value / 2 - 2)
})

function drawHist(hIdx: number | null): void {
  const cv = hcRef.value
  if (!cv) return
  const pts = focused.value?.histPts || []
  if (!pts.length) {
    histGeo = null
    const g0 = cv.getContext('2d')
    if (g0) {
      g0.setTransform(1, 0, 0, 1, 0, 0)
      g0.clearRect(0, 0, cv.width, cv.height)
    }
    tipInfo.value = null
    return
  }
  const vs = pts.map((p) => p.v)
  const hi = Math.max(...vs)
  const lo = Math.min(...vs)
  const w = cv.clientWidth || 320
  const h = 170
  const dpr = window.devicePixelRatio || 1
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr)
    cv.height = Math.round(h * dpr)
  }
  const g = cv.getContext('2d')
  if (!g) return
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)

  const padL = 46
  const padR = 10
  const padT = 12
  const padB = 22
  let vmax = hi
  let vmin = lo
  if (vmin > 0) vmin = 0
  if (vmax < 0) vmax = 0
  const pad = (vmax - vmin) * 0.12 || 0.01
  vmax += pad
  vmin -= pad
  const X = (i: number): number => padL + (i / (pts.length - 1)) * (w - padL - padR)
  const Y = (v: number): number => padT + ((vmax - v) / (vmax - vmin)) * (h - padT - padB)
  histGeo = { pts, X, Y, w, padL, padR, vmax, vmin }

  g.font = '9px -apple-system,Helvetica,Arial'
  g.textBaseline = 'middle'
  for (let t = 0; t <= 3; t++) {
    const vv = vmin + ((vmax - vmin) * t) / 3
    const yy = Y(vv)
    g.strokeStyle = chartColor('--chart-grid', '#f0f2f5')
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(padL, yy)
    g.lineTo(w - padR, yy)
    g.stroke()
    g.fillStyle = chartColor('--chart-axis', '#9aa1ab')
    g.textAlign = 'right'
    g.fillText((vv * 100).toFixed(1) + '%', padL - 6, yy)
  }
  if (vmin < 0 && vmax > 0) {
    g.strokeStyle = chartColor('--chart-zero', '#d6dbe3')
    g.setLineDash([3, 3])
    g.beginPath()
    g.moveTo(padL, Y(0))
    g.lineTo(w - padR, Y(0))
    g.stroke()
    g.setLineDash([])
  }

  const grad = g.createLinearGradient(0, padT, 0, h - padB)
  grad.addColorStop(0, 'rgba(47,111,235,.18)')
  grad.addColorStop(1, 'rgba(47,111,235,0)')
  g.beginPath()
  g.moveTo(X(0), Y(vs[0]))
  for (let p = 1; p < pts.length; p++) g.lineTo(X(p), Y(vs[p]))
  g.lineTo(X(pts.length - 1), h - padB)
  g.lineTo(X(0), h - padB)
  g.closePath()
  g.fillStyle = grad
  g.fill()

  g.beginPath()
  g.moveTo(X(0), Y(vs[0]))
  for (let p2 = 1; p2 < pts.length; p2++) g.lineTo(X(p2), Y(vs[p2]))
  g.strokeStyle = chartColor('--chart-line', '#2f6feb')
  g.lineWidth = 1.6
  g.lineJoin = 'round'
  g.stroke()

  g.beginPath()
  g.arc(X(pts.length - 1), Y(vs[vs.length - 1]), 2.6, 0, Math.PI * 2)
  g.fillStyle = chartColor('--chart-line', '#2f6feb')
  g.fill()

  g.fillStyle = chartColor('--chart-axis', '#9aa1ab')
  g.textAlign = 'left'
  g.fillText(pts[0].d.slice(2), padL, h - 8)
  g.textAlign = 'right'
  g.fillText(pts[pts.length - 1].d.slice(2), w - padR, h - 8)

  if (hIdx === null || hIdx === undefined) {
    tipInfo.value = null
  } else {
    const pt = pts[hIdx]
    const px = X(hIdx)
    const py = Y(pt.v)
    g.strokeStyle = chartColor('--chart-cross', '#b9cdfa')
    g.lineWidth = 1
    g.setLineDash([2, 3])
    g.beginPath()
    g.moveTo(px, padT)
    g.lineTo(px, h - padB)
    g.stroke()
    g.setLineDash([])
    g.beginPath()
    g.arc(px, py, 4, 0, Math.PI * 2)
    g.fillStyle = chartColor('--chart-dot-bg', '#fff')
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = chartColor('--chart-line', '#2f6feb')
    g.stroke()
    const html =
      '<b>' + (pt.v >= 0 ? '+' : '') + (pt.v * 100).toFixed(2) + '%</b><div class="t2">' + pt.d.slice(5) + '　收 ' + pt.c.toFixed(3) + ' / 实时估值 ' + pt.nav.toFixed(4) + '</div>'
    tipInfo.value = { html, px, top: Math.max(py, 28) }
    void nextTick(() => {
      const el = document.getElementById('tip')
      if (el) tipW.value = el.offsetWidth || 120
    })
  }
}

let histTouch: { x: number; y: number; mode: 'x' | 'y' | null } | null = null

function paintHistAt(clientX: number): void {
  if (!histGeo || !hcRef.value) return
  const r = hcRef.value.getBoundingClientRect()
  const cx = clientX - r.left
  const n = histGeo.pts.length
  let i = Math.round(((cx - histGeo.padL) / Math.max(1, histGeo.w - histGeo.padL - histGeo.padR)) * (n - 1))
  if (i < 0) i = 0
  if (i > n - 1) i = n - 1
  drawHist(i)
}

function onMouseMove(e: MouseEvent): void {
  paintHistAt(e.clientX)
}

function onMouseLeave(): void {
  drawHist(null)
}

function onTouchStart(e: TouchEvent): void {
  if (!e.touches || e.touches.length !== 1) {
    histTouch = null
    return
  }
  const t = e.touches[0]
  histTouch = { x: t.clientX, y: t.clientY, mode: null }
  paintHistAt(t.clientX)
}

function onTouchMove(e: TouchEvent): void {
  if (!histGeo || !histTouch || !e.touches || !e.touches[0]) return
  const t = e.touches[0]
  const dx = t.clientX - histTouch.x
  const dy = t.clientY - histTouch.y
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (histTouch.mode === null) {
    if (ax < 6 && ay < 6) return
    if (ay > ax) {
      histTouch.mode = 'y'
      drawHist(null)
      return
    }
    histTouch.mode = 'x'
  }
  if (histTouch.mode === 'y') return
  paintHistAt(t.clientX)
  if (e.cancelable) e.preventDefault()
}

function onTouchEnd(): void {
  histTouch = null
}

// ---------------- 重仓股 ----------------
const holdStocks = computed(() => focused.value?.holdings?.stocks || [])

const holdPeriod = computed(() => {
  const h = focused.value?.holdings
  if (!h || !h.stocks.length) return '—'
  return h.period ? '报告期 ' + h.period : '最新一期'
})

const holdMode = computed(() => {
  let extTag = ''
  for (const s of holdStocks.value) {
    const sq = market.stockQ[s.fc]
    if (sq && sq.extTag && !extTag) extTag = sq.extTag
  }
  const info = F.usEtInfo()
  if (!info) return ''
  if (info.state === 'regular') return '盘中'
  if (info.state === 'break' || info.state === 'closed') return '休市'
  return extTag || F.usExtTagText('', info.state)
})

function stockCls(fc: string): string {
  const pctv = stockChgPct(market.stockQ[fc])
  if (pctv === null) return 'flat'
  return pctv > 0 ? 'up' : pctv < 0 ? 'dn' : 'flat'
}

function stockChgText(fc: string): string {
  const pctv = stockChgPct(market.stockQ[fc])
  if (pctv === null) return '—'
  return (pctv > 0 ? '+' : '') + pctv.toFixed(2) + '%'
}

// ---------------- 操作 ----------------
function onClose(): void {
  closeQuote()
}

function onToggleWatch(): void {
  const c = code.value
  if (!c) return
  if (inWatch.value) {
    const qq = market.quotes[c] || {}
    openConfirm('删除自选？', '将「' + F.niceName(c, qq.name || c) + '」从自选列表删除？', '删除', () => {
      closeQuote()
      removeFund(c)
    })
    return
  }
  if (market.watch.length >= 60) {
    toast('自选最多 60 只')
    return
  }
  market.watch.push(c)
  if (!market.cat[c]) market.cat[c] = 'custom'
  saveWatch()
  poll()
  loadFees()
  afterWatchChange()
  toast('已加入自选')
}

// ---------------- 绘制时机 ----------------
watch(
  () => [ui.sheet, focused.value?.code, focused.value?.histPts] as const,
  () => {
    if (ui.sheet === 'q') {
      void nextTick(() => drawHist(null))
    }
  },
)

function onResize(): void {
  if (ui.sheet === 'q') drawHist(null)
}

watch(
  () => theme.mode,
  () => {
    if (ui.sheet === 'q') void nextTick(() => drawHist(null))
  },
)

onMounted(() => {
  window.addEventListener('resize', onResize)
  if (ui.sheet === 'q') void nextTick(() => drawHist(null))
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
})
</script>
