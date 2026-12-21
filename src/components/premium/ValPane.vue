<template>
  <div id="paneVal">
    <div id="vSeg" class="vseg">
      <div class="vchip" :class="{ on: ui.valPane === 'ndx' }" data-v="ndx" @click="pickVal('ndx')">纳指估值</div>
      <div class="vchip" :class="{ on: ui.valPane === 'sp' }" data-v="sp" @click="pickVal('sp')">标普500估值</div>
      <div class="vchip" :class="{ on: ui.valPane === 'vol' }" data-v="vol" @click="pickVal('vol')">恐慌指数</div>
    </div>

    <div v-for="v in valKinds" :key="v.kind" :id="v.boxId" class="vbox" :style="{ display: ui.valPane === v.kind ? '' : 'none' }">
      <div class="title">
        <h2>{{ v.title }}</h2>
        <div :id="v.prefix + 'time'" class="hint">{{ timeText(v.kind) }}</div>
      </div>
      <div class="vcard">
        <div class="vrow">
          <div class="vitem">
            <div class="vk">{{ v.priceName }}</div>
            <div :id="v.prefix + 'px'" class="vv">{{ pxText(v.kind) }}</div>
            <div :id="v.prefix + 'chg'" class="vs" :class="chgClass(v.kind)">{{ chgText(v.kind) }}</div>
          </div>
          <div class="vitem">
            <div class="vk">PE TTM</div>
            <div :id="v.prefix + 'pe'" class="vv">{{ peText(v.kind) }}</div>
          </div>
          <div class="vitem">
            <div class="vk">{{ v.tempName }}</div>
            <div :id="v.prefix + 'temp'" class="vv" :class="tempClass(v.kind)">{{ tempText(v.kind) }}</div>
            <div class="vs">PE百分位</div>
          </div>
        </div>
        <div class="vtbar">
          <div :id="v.prefix + 'fill'" class="vtfill" :style="{ left: fillLeft(v.kind) }"></div>
        </div>
      </div>
      <div :id="v.prefix + 'lg'" class="lg" :class="{ live: hoverIdx[v.kind] != null }">
        <template v-if="hoverInfo(v.kind)">
          <span><b>{{ hoverInfo(v.kind)?.d }}</b></span>
          <span>点位 <b>{{ hoverInfo(v.kind)?.px }}</b></span>
          <span v-if="hoverInfo(v.kind)?.pe != null">PE <b>{{ hoverInfo(v.kind)?.pe }}</b></span>
          <span v-if="hoverInfo(v.kind)?.temp != null">温度 <b :class="hoverInfo(v.kind)?.tempCls">{{ hoverInfo(v.kind)?.temp }}℃</b></span>
        </template>
        <template v-else>
          <span><i style="background: var(--chart-line)"></i>{{ v.priceName }}点位</span>
          <span><i style="background: var(--chart-pe)"></i>PE TTM</span>
        </template>
      </div>
      <div :id="v.prefix + 'cw'" class="cw">
        <svg
          :id="v.prefix + 'chart'"
          :viewBox="`0 0 ${CH_W} ${CH_H}`"
          preserveAspectRatio="none"
          @pointermove="onChartMove(v.kind, $event)"
          @pointerdown="onChartDown(v.kind, $event)"
          @pointerup="onChartUp(v.kind, $event)"
          @pointerleave="onChartLeave(v.kind, $event)"
          @pointercancel="onChartLeave(v.kind, $event)"
        >
          <g>
            <template v-for="(g, gi) in chartModel(v.kind).grid" :key="'g' + gi">
              <line :x1="CH_PL" :y1="g.y" :x2="CH_W - CH_PR" :y2="g.y" stroke-width="1" style="stroke: var(--chart-grid)" />
              <text :x="CH_PL - 4" :y="g.y + 3" font-size="8" text-anchor="end" style="fill: var(--chart-axis)">{{ g.left }}</text>
              <text :x="CH_W - CH_PR + 4" :y="g.y + 3" font-size="8" text-anchor="start" style="fill: var(--chart-pe)">{{ g.right }}</text>
            </template>
            <template v-for="(lb, li) in chartModel(v.kind).xLabels" :key="'x' + li">
              <text :x="lb.x" :y="CH_H - 6" font-size="8" text-anchor="middle" style="fill: var(--chart-axis)">{{ lb.text }}</text>
            </template>
          </g>
          <path v-if="chartModel(v.kind).dQ" :d="chartModel(v.kind).dQ" fill="none" stroke-width="1.1" stroke-linejoin="round" opacity=".85" style="stroke: var(--chart-pe)" />
          <path v-if="chartModel(v.kind).dP" :d="chartModel(v.kind).dP" fill="none" stroke-width="1.4" stroke-linejoin="round" style="stroke: var(--chart-line)" />
          <g class="cross" :style="{ display: chartCross(v.kind) ? '' : 'none' }">
            <line class="cline" :x1="chartCross(v.kind)?.gx ?? 0" :x2="chartCross(v.kind)?.gx ?? 0" :y1="CH_PT" :y2="CH_H - CH_PB" stroke-width="1" stroke-dasharray="3,3" style="stroke: var(--chart-axis)" />
            <circle class="cdp" r="2.6" :cx="chartCross(v.kind)?.gx ?? 0" :cy="chartCross(v.kind)?.gy ?? 0" style="fill: var(--chart-line)" />
            <circle class="cdq" r="2.6" :cx="chartCross(v.kind)?.gx ?? 0" :cy="chartCross(v.kind)?.gyq ?? 0" :style="{ display: chartCross(v.kind)?.gyq != null ? '' : 'none', fill: 'var(--chart-pe)' }" />
          </g>
        </svg>
        <div :id="v.prefix + 'tip'" class="tip"></div>
      </div>
    </div>

    <div id="vboxVol" class="vbox" :style="{ display: ui.valPane === 'vol' ? '' : 'none' }">
      <div class="vhero">
        <div class="vht">恐慌贪婪温度</div>
        <div id="vol_time" class="vhd">{{ volView.time }}</div>
      </div>

      <div id="vixCard" class="vcard vol">
        <div class="vhead2">
          <span class="vpill vix">VIX 恐慌指数</span>
        </div>
        <div class="vrow2">
          <div id="vix_px" class="vval">{{ volView.px }}</div>
          <div id="vix_chg" class="vchg" :class="volView.chgCls.replace('vchg', '').trim()">{{ volView.chg }}</div>
        </div>
        <div id="vix_bar" class="segbar">
          <div v-for="(seg, si) in segs" :key="si" :class="segClass(si)" :style="{ background: seg.c }">
            <em>{{ seg.e }}</em><b>{{ seg.r }}</b><span>{{ seg.t }}</span>
          </div>
        </div>
        <div class="spk">
          <canvas
            id="vix_spark"
            ref="sparkRef"
            @touchstart="onSparkTouch"
            @touchmove="onSparkTouch"
            @touchend="onSparkTouchEnd"
            @touchcancel="onSparkTouchEnd"
            @mousemove="onSparkMouse"
            @mouseleave="sparkClear"
          ></canvas>
        </div>
        <div class="srow">
          <div class="sc"><b id="vix_hi">{{ volView.hi }}</b><span>近一年最高</span></div>
          <div class="sc"><b id="vix_avg">{{ volView.avg }}</b><span>近一年均值</span></div>
          <div class="sc"><b id="vix_lo">{{ volView.lo }}</b><span>近一年最低</span></div>
        </div>
        <div class="pctb">
          <div class="pl"><span>近10年区间</span><b id="vix_ptxt">{{ volView.pctTxt }}</b></div>
          <div class="ptrack">
            <div id="vix_pfill" class="pfill" :style="{ width: volView.fillPct + '%' }"></div>
            <i id="vix_pmark" class="pmark" :style="{ left: `calc(${volView.markPct}% - 1.5px)` }"></i>
          </div>
        </div>
        <div id="vix_foot" class="vfoot">{{ volView.foot }}</div>
        <div class="vtip">
          <em>📣</em><span>VIX 越高：市场<b>越恐慌</b>，VIX 越低：市场<b>越平静</b></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import { VOL_CFG } from '@/data'
import { fillVolStats, volSegmentIndex, volView } from '@/services/val'
import { market, ui } from '@/services/state'
import { chartColor, theme } from '@/services/theme'
import { showVal } from '@/services/ui'
import type { ValKey, ValPoint } from '@/types/market'

interface ValKindDef {
  kind: 'ndx' | 'sp'
  title: string
  priceName: string
  tempName: string
  prefix: string
  boxId: string
}

const valKinds: ValKindDef[] = [
  { kind: 'ndx', title: '纳指估值', priceName: '纳指100', tempName: '纳指温度', prefix: 'n_', boxId: 'vboxNdx' },
  { kind: 'sp', title: '标普500估值', priceName: '标普500', tempName: '标普温度', prefix: 's_', boxId: 'vboxSp' },
]

/** 图表坐标宽度：桌面端按屏幕宽度放大，避免图表被拉扁 */
const CH_W = ref(360)
const CH_H = 236
const CH_PL = 36
const CH_PR = 34
const CH_PT = 12
const CH_PB = 22

/** 根据窗口宽度调整图表坐标宽度，让桌面端保持约 360px 的渲染高度 */
function syncChartW(): void {
  if (window.innerWidth >= 1024) {
    const w = Math.max(320, window.innerWidth - 88)
    const target = Math.round((w * CH_H) / 360)
    CH_W.value = Math.max(360, Math.min(1400, target))
  } else {
    CH_W.value = 360
  }
}
syncChartW()

interface ChartModel {
  has: boolean
  dP: string
  dQ: string
  grid: { y: number; left: string; right: string }[]
  xLabels: { x: number; text: string }[]
  pts: ValPoint[]
  t0: number
  t1: number
  pmin: number
  pmax: number
  qmin: number
  qmax: number
}

function emptyModel(): ChartModel {
  return { has: false, dP: '', dQ: '', grid: [], xLabels: [], pts: [], t0: 0, t1: 0, pmin: 0, pmax: 1, qmin: 0, qmax: 1 }
}

function buildModel(kind: 'ndx' | 'sp'): ChartModel {
  const pts = market.val[kind].pts
  if (!pts.length) return emptyModel()
  const W = CH_W.value
  const H = CH_H
  const pl = CH_PL
  const pr = CH_PR
  const ptop = CH_PT
  const pbot = CH_PB
  const t0 = pts[0].t
  const t1 = pts[pts.length - 1].t
  let pmin = 1e12
  let pmax = -1e12
  let qmin = 1e12
  let qmax = -1e12
  for (const pt of pts) {
    const pv = pt.px
    if (pv < pmin) pmin = pv
    if (pv > pmax) pmax = pv
    const qv = pt.pe
    if (qv != null) {
      if (qv < qmin) qmin = qv
      if (qv > qmax) qmax = qv
    }
  }
  if (qmin > qmax) {
    qmin = 15
    qmax = 40
  }
  const spanP = pmax - pmin || 1
  const spanQ = qmax - qmin || 1
  pmin = Math.max(pmin - spanP * 0.06, pmin * 0.94)
  pmax += spanP * 0.06
  qmin = Math.max(qmin - spanQ * 0.1, qmin * 0.9)
  qmax += spanQ * 0.1
  const X = (t: number): number => pl + ((t - t0) / (t1 - t0 || 1)) * (W - pl - pr)
  const Y = (v: number): number => ptop + ((pmax - v) / (pmax - pmin || 1)) * (H - ptop - pbot)
  const YQ = (v: number): number => ptop + ((qmax - v) / (qmax - qmin || 1)) * (H - ptop - pbot)
  let dP = ''
  let dQ = ''
  let started = false
  for (const pt of pts) {
    const x = X(pt.t).toFixed(1)
    const y = Y(pt.px).toFixed(1)
    dP += (started ? 'L' : 'M') + x + ',' + y
    started = true
    if (pt.pe != null) dQ += (dQ ? 'L' : 'M') + x + ',' + YQ(pt.pe).toFixed(1)
  }
  const grid: { y: number; left: string; right: string }[] = []
  for (let k = 0; k <= 2; k++) {
    const gy = ptop + (k * (H - ptop - pbot)) / 2
    const pl2 = pmax - (k * (pmax - pmin)) / 2
    const qv2 = qmax - (k * (qmax - qmin)) / 2
    grid.push({ y: Number(gy.toFixed(1)), left: (pl2 / 1000).toFixed(1) + 'k', right: qv2.toFixed(0) })
  }
  const xLabels: { x: number; text: string }[] = []
  for (let m = 0; m <= 4; m++) {
    const tt2 = t0 + (m * (t1 - t0)) / 4
    const dd = new Date(tt2)
    xLabels.push({ x: Number(X(tt2).toFixed(1)), text: dd.getUTCFullYear() + '.' + (dd.getUTCMonth() + 1) })
  }
  return { has: true, dP, dQ, grid, xLabels, pts, t0, t1, pmin, pmax, qmin, qmax }
}

const models = computed<Record<'ndx' | 'sp', ChartModel>>(() => ({
  ndx: buildModel('ndx'),
  sp: buildModel('sp'),
}))

function chartModel(kind: 'ndx' | 'sp'): ChartModel {
  return models.value[kind]
}

// ---------------- 文本与数值展示 ----------------
function timeText(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  if (S.error) return '数据加载失败'
  return S.pxTime ? '点位 ' + S.pxTime : '加载中'
}

function pxText(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  return S.px ? S.px.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'
}

function chgText(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  if (S.chg != null) return (S.chg >= 0 ? '+' : '') + S.chg.toFixed(2) + '%'
  return S.pxTime ? '收盘 ' + S.pxTime.slice(5) : '—'
}

function chgClass(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  return S.chg != null ? (S.chg >= 0 ? 'vu' : 'vd') : ''
}

function peText(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  return S.peNow ? S.peNow.toFixed(2) : '—'
}

function tempText(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  if (S.temp == null) return '—'
  return S.temp.toFixed(1) + '℃'
}

function tempClass(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  if (S.temp == null) return ''
  return S.temp <= 30 ? 'vd' : S.temp >= 70 ? 'vu' : ''
}

function fillLeft(kind: 'ndx' | 'sp'): string {
  const S = market.val[kind]
  if (S.temp == null) return '0%'
  return Math.max(0, Math.min(100, S.temp)) + '%'
}

// ---------------- 悬停十字线 ----------------
const hoverIdx = reactive<{ ndx: number | null; sp: number | null }>({ ndx: null, sp: null })

interface HoverInfo {
  d: string
  px: string
  pe: string | null
  temp: string | null
  tempCls: string
}

function tempOf(p: ValPoint, pts: ValPoint[]): number | null {
  if (p.pe == null) return null
  const lo = p.t - 3653 * 864e5
  const arr = pts.filter((q) => q.pe != null && q.t >= lo && q.t <= p.t).map((q) => q.pe as number)
  if (!arr.length) return null
  let c = 0
  for (const v of arr) if (v <= p.pe) c++
  return (c / arr.length) * 100
}

function hoverInfo(kind: 'ndx' | 'sp'): HoverInfo | null {
  const idx = hoverIdx[kind]
  if (idx == null) return null
  const m = models.value[kind]
  const p = m.pts[idx]
  if (!p) return null
  const tm = tempOf(p, m.pts)
  const tmc = tm == null ? '' : tm <= 30 ? 'vd' : tm >= 70 ? 'vu' : ''
  return {
    d: p.d,
    px: p.px.toLocaleString('en-US', { maximumFractionDigits: 2 }),
    pe: p.pe != null ? p.pe.toFixed(2) : null,
    temp: tm != null ? tm.toFixed(1) : null,
    tempCls: tmc,
  }
}

interface CrossPos {
  gx: number
  gy: number
  gyq: number | null
}

function chartCross(kind: 'ndx' | 'sp'): CrossPos | null {
  const idx = hoverIdx[kind]
  if (idx == null) return null
  const m = models.value[kind]
  const p = m.pts[idx]
  if (!p) return null
  const gx = CH_PL + ((p.t - m.t0) / (m.t1 - m.t0 || 1)) * (CH_W.value - CH_PL - CH_PR)
  const gy = CH_PT + ((m.pmax - p.px) / (m.pmax - m.pmin || 1)) * (CH_H - CH_PT - CH_PB)
  const gyq = p.pe != null ? CH_PT + ((m.qmax - p.pe) / (m.qmax - m.qmin || 1)) * (CH_H - CH_PT - CH_PB) : null
  return { gx, gy, gyq }
}

function setHoverFromEvent(kind: 'ndx' | 'sp', ev: PointerEvent): void {
  const svg = ev.currentTarget as SVGElement | null
  if (!svg) return
  const m = models.value[kind]
  if (!m.has || !m.pts.length) return
  const r = svg.getBoundingClientRect()
  const x = ((ev.clientX - r.left) / r.width) * CH_W.value
  const t = m.t0 + ((x - CH_PL) / (CH_W.value - CH_PL - CH_PR)) * (m.t1 - m.t0)
  let best = 0
  let bd = 1e18
  for (let i = 0; i < m.pts.length; i++) {
    const dd = Math.abs(m.pts[i].t - t)
    if (dd < bd) {
      bd = dd
      best = i
    }
  }
  hoverIdx[kind] = best
}

let touchHideTimer: ReturnType<typeof setTimeout> | null = null

function onChartMove(kind: 'ndx' | 'sp', ev: PointerEvent): void {
  setHoverFromEvent(kind, ev)
}

function onChartDown(kind: 'ndx' | 'sp', ev: PointerEvent): void {
  setHoverFromEvent(kind, ev)
  ev.preventDefault()
}

function onChartUp(kind: 'ndx' | 'sp', ev: PointerEvent): void {
  if (ev.pointerType === 'touch') {
    if (touchHideTimer) clearTimeout(touchHideTimer)
    touchHideTimer = setTimeout(() => {
      hoverIdx[kind] = null
    }, 2600)
  }
}

function onChartLeave(kind: 'ndx' | 'sp', ev: PointerEvent): void {
  if (ev.pointerType !== 'touch') hoverIdx[kind] = null
}

function onDocPointerDown(ev: PointerEvent): void {
  const t = ev.target as Element | null
  for (const k of ['ndx', 'sp'] as const) {
    const svg = document.getElementById(k === 'ndx' ? 'n_chart' : 's_chart')
    if (svg && (!t || !svg.contains(t))) hoverIdx[k] = null
  }
}

// ---------------- 恐慌指数 ----------------
const segs = VOL_CFG[0].segs
const sparkRef = ref<HTMLCanvasElement | null>(null)
const sparkHover = ref<number | null>(null)

const sparkGeo = { use: [] as { date: string; value: number | string }[], n: 0, w: 0, h: 0, padL: 30, padR: 8, padT: 12, padB: 14, vmin: 0, vmax: 0, vals: [] as number[] }
let sparkHideTimer: ReturnType<typeof setTimeout> | null = null

function segClass(i: number): string {
  const act = volSegmentIndex(volView.barVal)
  if (act < 0) return 'sg'
  return i === act ? 'sg act' : 'sg off'
}

function pickVal(k: ValKey): void {
  showVal(k)
  if (k === 'vol') nextTick(paintVixExtras)
}

function drawSpark(): void {
  const cv = sparkRef.value
  const series = market.volSeries.vix
  if (!cv || !series || series.length < 5) return
  const use = series.slice(-60)
  const vals: number[] = []
  for (const r of use) {
    const v = +r.value
    if (Number.isFinite(v)) vals.push(v)
  }
  if (vals.length < 5) return
  const w = cv.clientWidth || 300
  const h = cv.clientHeight || 96
  const dpr = window.devicePixelRatio || 1
  cv.width = Math.round(w * dpr)
  cv.height = Math.round(h * dpr)
  const g = cv.getContext('2d')
  if (!g) return
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  const padL = sparkGeo.padL
  const padR = sparkGeo.padR
  const padT = sparkGeo.padT
  const padB = sparkGeo.padB
  const mx = Math.max(...vals)
  const mn = Math.min(...vals)
  const pad = (mx - mn) * 0.18 || 1
  const vmax = mx + pad
  const vmin = Math.max(0, mn - pad)
  const n = vals.length
  const X = (i: number): number => padL + (n === 1 ? 0 : (i / (n - 1)) * (w - padL - padR))
  const Y = (v: number): number => padT + ((vmax - v) / (vmax - vmin) || 0) * (h - padT - padB)

  g.font = '8.5px -apple-system,Helvetica,Arial'
  g.textBaseline = 'middle'
  g.strokeStyle = chartColor('--chart-grid', '#eef2f8')
  g.lineWidth = 1
  for (let t = 0; t <= 2; t++) {
    const vv = vmin + ((vmax - vmin) * t) / 2
    const yy = Y(vv)
    g.beginPath()
    g.moveTo(padL, yy)
    g.lineTo(w - padR, yy)
    g.stroke()
    g.fillStyle = chartColor('--chart-axis', '#aab1bc')
    g.textAlign = 'right'
    g.fillText(vv.toFixed(0), padL - 5, yy)
  }

  let mean = 0
  for (const v of vals) mean += v
  mean = mean / vals.length
  g.strokeStyle = chartColor('--chart-mean', '#c8d6ef')
  g.setLineDash([3, 3])
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(padL, Y(mean))
  g.lineTo(w - padR, Y(mean))
  g.stroke()
  g.setLineDash([])

  const grad = g.createLinearGradient(0, padT, 0, h - padB)
  grad.addColorStop(0, 'rgba(47,111,235,.22)')
  grad.addColorStop(1, 'rgba(47,111,235,0)')
  g.beginPath()
  g.moveTo(X(0), Y(vals[0]))
  for (let p1 = 1; p1 < n; p1++) g.lineTo(X(p1), Y(vals[p1]))
  g.lineTo(X(n - 1), h - padB)
  g.lineTo(X(0), h - padB)
  g.closePath()
  g.fillStyle = grad
  g.fill()

  g.beginPath()
  g.moveTo(X(0), Y(vals[0]))
  for (let p2 = 1; p2 < n; p2++) g.lineTo(X(p2), Y(vals[p2]))
  g.strokeStyle = chartColor('--chart-line', '#2f6feb')
  g.lineWidth = 1.8
  g.lineJoin = 'round'
  g.stroke()

  const lx = X(n - 1)
  const ly = Y(vals[n - 1])
  g.beginPath()
  g.arc(lx, ly, 3, 0, Math.PI * 2)
  g.fillStyle = chartColor('--chart-dot-bg', '#fff')
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = chartColor('--chart-line', '#2f6feb')
  g.stroke()

  g.fillStyle = chartColor('--chart-axis', '#aab1bc')
  g.textAlign = 'left'
  g.fillText('近60个交易日', padL, h - 5)
  g.textAlign = 'right'
  g.fillText(use[0].date.slice(5) + ' → ' + use[use.length - 1].date.slice(5), w - padR, h - 5)

  sparkGeo.use = use
  sparkGeo.n = n
  sparkGeo.w = w
  sparkGeo.h = h
  sparkGeo.vmin = vmin
  sparkGeo.vmax = vmax
  sparkGeo.vals = vals

  const hi = sparkHover.value
  if (hi !== null && hi >= 0 && hi < n) {
    const hx = X(hi)
    const hy = Y(vals[hi])
    g.save()
    g.strokeStyle = chartColor('--chart-cross', '#9db4d9')
    g.lineWidth = 1
    g.setLineDash([3, 3])
    g.beginPath()
    g.moveTo(hx, padT)
    g.lineTo(hx, h - padB)
    g.stroke()
    g.setLineDash([])
    g.beginPath()
    g.arc(hx, hy, 4, 0, Math.PI * 2)
    g.fillStyle = chartColor('--chart-dot-bg', '#fff')
    g.fill()
    g.lineWidth = 2.2
    g.strokeStyle = chartColor('--chart-line', '#2f6feb')
    g.stroke()

    const dt = String(use[hi].date).slice(5)
    const lab = dt + '  ' + vals[hi].toFixed(2)
    g.font = '600 10px -apple-system,Helvetica,Arial'
    const tw = g.measureText(lab).width
    const bw = tw + 14
    const bh = 18
    let bx = hx + 8
    if (bx + bw > w - 2) bx = hx - 8 - bw
    if (bx < 2) bx = 2
    let by = hy - bh - 7
    if (by < 2) by = hy + 7
    if (by + bh > h - 2) by = h - 2 - bh
    const rr = 6
    g.beginPath()
    g.moveTo(bx + rr, by)
    g.lineTo(bx + bw - rr, by)
    g.quadraticCurveTo(bx + bw, by, bx + bw, by + rr)
    g.lineTo(bx + bw, by + bh - rr)
    g.quadraticCurveTo(bx + bw, by + bh, bx + bw - rr, by + bh)
    g.lineTo(bx + rr, by + bh)
    g.quadraticCurveTo(bx, by + bh, bx, by + bh - rr)
    g.lineTo(bx, by + rr)
    g.quadraticCurveTo(bx, by, bx + rr, by)
    g.closePath()
    g.fillStyle = chartColor('--chart-tip-bg', 'rgba(255,255,255,.96)')
    g.fill()
    g.strokeStyle = chartColor('--chart-tip-line', '#cfdcf2')
    g.lineWidth = 1
    g.stroke()
    g.fillStyle = chartColor('--chart-tip-txt', '#1d4ed8')
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(lab, bx + 7, by + bh / 2 + 0.5)
    g.restore()
  }
}

function fitVolCanvas(): void {
  const cv = sparkRef.value
  const card = document.getElementById('vixCard')
  if (!cv || !card) return
  if (card.offsetParent === null) return
  const r = card.getBoundingClientRect()
  if (r.height < 60) return
  let h = Math.max(56, Math.min(320, Math.round((parseFloat(cv.style.height) || cv.getBoundingClientRect().height || 96) + (window.innerHeight - r.bottom - 10))))
  cv.style.height = h + 'px'
  for (let i = 0; i < 4; i++) {
    const over = document.documentElement.scrollHeight - window.innerHeight
    if (over <= 0) break
    h = Math.max(56, h - over - 2)
    cv.style.height = h + 'px'
  }
}

function paintVixExtras(): void {
  fitVolCanvas()
  const arr = market.volSeries.vix
  const cv = sparkRef.value
  if (!arr || !arr.length || !cv) return
  if (!cv.clientWidth) return
  if (sparkHover.value !== null && sparkHover.value > arr.slice(-60).length - 1) sparkHover.value = null
  drawSpark()
  fillVolStats(arr)
}

function sparkPick(clientX: number): void {
  const cv = sparkRef.value
  if (!cv || !sparkGeo.n || sparkGeo.n < 2) return
  const r = cv.getBoundingClientRect()
  const x = clientX - r.left
  const step = (sparkGeo.w - sparkGeo.padL - sparkGeo.padR) / (sparkGeo.n - 1)
  let i = Math.round((x - sparkGeo.padL) / step)
  if (i < 0) i = 0
  if (i > sparkGeo.n - 1) i = sparkGeo.n - 1
  if (i !== sparkHover.value) {
    sparkHover.value = i
    drawSpark()
  }
}

function sparkClear(): void {
  if (sparkHover.value !== null) {
    sparkHover.value = null
    drawSpark()
  }
}

function onSparkTouch(e: TouchEvent): void {
  const t = e.touches[0]
  if (!t) return
  if (sparkHideTimer) {
    clearTimeout(sparkHideTimer)
    sparkHideTimer = null
  }
  sparkPick(t.clientX)
  if (e.cancelable) e.preventDefault()
}

function onSparkTouchEnd(): void {
  if (sparkHideTimer) clearTimeout(sparkHideTimer)
  sparkHideTimer = setTimeout(sparkClear, 1200)
}

function onSparkMouse(e: MouseEvent): void {
  if (sparkHideTimer) {
    clearTimeout(sparkHideTimer)
    sparkHideTimer = null
  }
  sparkPick(e.clientX)
}

function onResize(): void {
  syncChartW()
  paintVixExtras()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true)
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  window.removeEventListener('resize', onResize)
})

watch(
  () => market.volSeries.vix,
  () => {
    nextTick(paintVixExtras)
  },
)

watch(
  () => volView.barVal,
  () => {
    nextTick(paintVixExtras)
  },
)

watch(
  () => [ui.tab, ui.valPane] as const,
  ([tab, pane]) => {
    if (tab === 'val' && pane === 'vol') nextTick(paintVixExtras)
  },
)

watch(
  () => theme.mode,
  () => {
    void nextTick(paintVixExtras)
  },
)
</script>
