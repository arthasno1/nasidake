import { reactive } from 'vue'

import { VAL_CFGS, VOL_CFG } from '@/data'
import { loadScript } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { ValPoint, ValSeriesPoint } from '@/types/market'

import { market, type ValState } from './state'

const W = window as unknown as Record<string, unknown>

interface PriceJson {
  series?: { date: string; value?: number | string; close?: number | string }[]
}
interface PeJson {
  trailing?: { date: string; value: number | string }[]
  current?: { value: number }
  updated?: string
}
interface VolJson {
  series?: { date: string; value: number | string }[]
}

/** 恐慌指数面板实时显示值 */
export const volView = reactive({
  px: '—' as string,
  chg: '—' as string,
  chgCls: 'vchg na',
  barVal: null as number | null,
  foot: '—' as string,
  time: '更新 —' as string,
  hi: '—' as string,
  lo: '—' as string,
  avg: '—' as string,
  pctTxt: '—' as string,
  fillPct: 0,
  markPct: 0,
  hasSeries: false,
})

function valStateOf(kind: 'ndx' | 'sp'): ValState {
  return market.val[kind]
}

/** 加载某指数的估值数据（价格序列 + PE + 实时点位） */
export function loadVal(kind: 'ndx' | 'sp'): void {
  const cfg = VAL_CFGS[kind]
  const S = valStateOf(kind)
  if (S.busy) return
  if (S.ok) return
  S.busy = true
  let got = 0
  const done = (): void => {
    got++
    if (got >= 2) {
      S.busy = false
      S.ok = true
      buildVal(kind)
    }
  }
  const fail = (): void => {
    S.busy = false
    S.error = true
  }
  fetch(cfg.pxUrl, { cache: 'default' })
    .then((r) => r.json() as Promise<PriceJson>)
    .then((j) => {
      const raw = (j && j.series) || []
      const out: { date: string; value: number }[] = []
      for (const row of raw) {
        const v = row.value != null ? row.value : row.close
        if (v != null) out.push({ date: row.date, value: +v })
      }
      S.raw = out
      done()
    })
    .catch(fail)
  fetch(cfg.peUrl, { cache: 'default' })
    .then((r) => r.json() as Promise<PeJson>)
    .then((j) => {
      S.tail = ((j && j[cfg.peKey as keyof PeJson]) || []) as { date: string; value: number | string }[]
      S.cur = (j && j.current) || null
      S.updated = (j && j.updated) || ''
      done()
    })
    .catch(fail)
  if (cfg.quote) {
    loadScript('https://qt.gtimg.cn/q=' + cfg.quote, () => {
      const t = W['v_' + cfg.quote]
      if (typeof t !== 'string' || !t) return
      const a = t.split('~')
      const px = parseFloat(a[3])
      const chg = parseFloat(a[32])
      if (px > 0) {
        S.px = px
        S.chg = isNaN(chg) ? null : chg
      }
    })
  }
}

/** 融合价格序列与 PE，生成走势点与温度 */
function buildVal(kind: 'ndx' | 'sp'): void {
  const cfg = VAL_CFGS[kind]
  const S = valStateOf(kind)
  const cs = S.raw || []
  if (!cs.length) return
  const base: ValSeriesPoint[] = []
  const seen = new Set<string>()
  for (const [d, v] of cfg.base) {
    const t = Date.parse(d + 'T00:00:00Z')
    if (Number.isFinite(t) && Number.isFinite(+v) && !seen.has(d)) {
      base.push({ t, d, v: +v })
      seen.add(d)
    }
  }
  base.sort((a, b) => a.t - b.t)
  const tail = S.tail || []
  if (tail.length) {
    if (!base.length) {
      for (const t of tail) {
        const tt = Date.parse(t.date + 'T00:00:00Z')
        const val = +t.value
        if (!Number.isFinite(tt) || !Number.isFinite(val) || seen.has(t.date)) continue
        base.push({ t: tt, d: t.date, v: val })
        seen.add(t.date)
      }
      base.sort((a, b) => a.t - b.t)
    } else {
      const lastB = base[base.length - 1]
      let kk = 1
      for (let ti = tail.length - 1; ti >= 0; ti--) {
        const tt = Date.parse(tail[ti].date + 'T00:00:00Z')
        const val = +tail[ti].value
        if (tt <= lastB.t && Number.isFinite(tt) && val > 0) {
          kk = lastB.v / val
          break
        }
      }
      if (!Number.isFinite(kk) || kk <= 0) kk = 1
      for (const tj of tail) {
        const tt = Date.parse(tj.date + 'T00:00:00Z')
        const val = +tj.value
        if (!Number.isFinite(tt) || !Number.isFinite(val) || tt <= lastB.t || seen.has(tj.date)) continue
        base.push({ t: tt, d: tj.date, v: val * kk })
        seen.add(tj.date)
      }
      base.sort((a, b) => a.t - b.t)
    }
  }
  S.series = base

  const cut = Date.now() - 3653 * 864e5
  const ptsAll: { t: number; d: string; px: number }[] = []
  for (const c of cs) {
    const t = Date.parse(c.date + 'T00:00:00Z')
    if (t >= cut) ptsAll.push({ t, d: c.date, px: c.value })
  }
  if (!ptsAll.length) return
  const down: { t: number; d: string; px: number; pe?: number | null }[] = []
  for (let j = 0; j < ptsAll.length; j += 2) down.push(ptsAll[j])
  if (down[down.length - 1] !== ptsAll[ptsAll.length - 1]) down.push(ptsAll[ptsAll.length - 1])

  let fi = 0
  const fts = base.map((b) => b.t)
  for (const pt of down) {
    const tk = pt.t
    let pe: number | null = null
    if (base.length) {
      while (fi + 1 < base.length && fts[fi + 1] <= tk) fi++
      if (tk >= fts[0]) {
        if (fi + 1 < base.length) {
          const ba = base[fi]
          const bb = base[fi + 1]
          let w = (tk - ba.t) / (bb.t - ba.t || 1)
          if (w < 0) w = 0
          if (w > 1) w = 1
          pe = ba.v + (bb.v - ba.v) * w
        } else if (tk - fts[base.length - 1] <= 60 * 864e5) {
          pe = base[base.length - 1].v
        }
      } else if (fts[0] - tk <= 45 * 864e5) {
        pe = base[0].v
      }
    }
    pt.pe = pe
  }
  // 如果 PE 数据比点位序列更新，把最新的 PE 补成图表最后一个点（价格沿用最新收盘）
  if (base.length) {
    const lp = base[base.length - 1]
    const lastDown = down[down.length - 1]
    if (lastDown && lp.t > lastDown.t) {
      down.push({ t: lp.t, d: lp.d, px: lastDown.px, pe: lp.v })
    }
  }
  S.pts = down as ValPoint[]

  if (base.length) {
    // 顶部数值与图表最后一个点保持同一天、同一个 PE
    const lastPoint = down[down.length - 1]
    if (lastPoint && lastPoint.pe != null) {
      S.peNow = lastPoint.pe
      S.temp = weightedPercentile(base, lastPoint.pe, lastPoint.t - 3653 * 864e5, lastPoint.t)
    } else {
      const lp = base[base.length - 1]
      S.peNow = lp.v
      S.temp = weightedPercentile(base, lp.v, lp.t - 3653 * 864e5, lp.t)
    }
  }
  const lastP = ptsAll[ptsAll.length - 1]
  if (!S.px) {
    S.px = lastP.px
    S.pxTime = lastP.d
  }
  if (!S.pxTime) S.pxTime = lastP.d
}

/**
 * 时间加权百分位：每个 PE 值按它持续的天数加权
 * 不受数据采样频率（周频 / 日频）影响
 */
export function weightedPercentile(series: { t: number; v: number }[], target: number, startT: number, endT: number): number | null {
  let total = 0
  let below = 0
  for (let i = 0; i < series.length; i++) {
    const cur = series[i]
    const nextT = i + 1 < series.length ? series[i + 1].t : endT
    const segStart = Math.max(cur.t, startT)
    const segEnd = Math.min(nextT, endT)
    if (segEnd <= segStart) continue
    const w = segEnd - segStart
    total += w
    if (cur.v <= target) below += w
  }
  return total > 0 ? (below / total) * 100 : null
}

/** 恐慌指数的区间条：把值映射到分段色带 */
export function volSegmentIndex(v: number | null): number {
  if (v == null) return -1
  const segs = VOL_CFG[0].segs
  for (let q = 0; q < segs.length; q++) {
    if (v < segs[q].to || q === segs.length - 1) return q
  }
  return -1
}

/** 恐慌指数 10 年分位（0~1） */
export function volPos(segs: { to: number }[], v: number): number {
  const n = segs.length
  let prev = 0
  for (let i = 0; i < n; i++) {
    const hi = segs[i].to
    if (v < hi || i === n - 1) {
      let f = (v - prev) / (hi - prev || 1)
      if (f < 0) f = 0
      if (f > 1) f = 1
      return ((i + f) / n) * 100
    }
    prev = hi
  }
  return 100
}

/** 填充 VIX 年度统计与 10 年区间 */
export function fillVolStats(series: { date: string; value: number | string }[]): void {
  const year = series.slice(-252)
  let hi = -1e9
  let lo = 1e9
  let sum = 0
  let cnt = 0
  for (const r of year) {
    const v = +r.value
    if (!Number.isFinite(v)) continue
    if (v > hi) hi = v
    if (v < lo) lo = v
    sum += v
    cnt++
  }
  if (!cnt) return
  volView.hi = hi.toFixed(2)
  volView.lo = lo.toFixed(2)
  volView.avg = (sum / cnt).toFixed(2)

  const ten = series.slice(-2520)
  let thi = -1e9
  let tlo = 1e9
  for (const r of ten) {
    const vv = +r.value
    if (!Number.isFinite(vv)) continue
    if (vv > thi) thi = vv
    if (vv < tlo) tlo = vv
  }
  let cur = parseFloat(volView.px)
  if (!Number.isFinite(cur) && series.length) cur = +series[series.length - 1].value
  if (cur && thi > tlo) {
    let f = (cur - tlo) / (thi - tlo)
    if (f < 0) f = 0
    if (f > 1) f = 1
    volView.fillPct = +(f * 100).toFixed(1)
    volView.markPct = +(f * 100).toFixed(1)
    volView.pctTxt = '当前 ' + cur.toFixed(2) + ' · 处于 ' + (f * 100).toFixed(0) + '% 分位'
  }
}

/** 拉取 VIX 日线（10 分钟缓存）并刷新面板 */
export function loadVol(): void {
  if (market.volTs && Date.now() - market.volTs < 600000) return
  market.volTs = Date.now()
  for (const cfg of VOL_CFG) {
    fetch(cfg.url, { cache: 'no-store' })
      .then((r) => r.json() as Promise<VolJson>)
      .then((j) => {
        const arr = (j && j.series) || []
        if (arr.length < 2) {
          volView.barVal = null
          return
        }
        const last = +arr[arr.length - 1].value
        const prev = +arr[arr.length - 2].value
        const chg = (last / prev - 1) * 100
        const live = market.volLive[cfg.key]
        if (!live) {
          volView.px = last.toFixed(2)
          volView.chg = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%'
          volView.chgCls = 'vchg ' + (chg >= 0 ? 'up' : 'dn')
          volView.barVal = last
        }
        const cut = Date.now() - 3653 * 864e5
        let lo = 1e9
        let hi = -1e9
        for (const r of arr) {
          const t = Date.parse(r.date + 'T00:00:00Z')
          const v = +r.value
          if (t < cut) continue
          if (v < lo) lo = v
          if (v > hi) hi = v
        }
        const rng = '近10年区间 ' + lo.toFixed(1) + ' – ' + hi.toFixed(1)
        const dt = arr[arr.length - 1].date
        volView.foot = rng + ' ｜ 指数收盘 ' + last.toFixed(2) + '（' + dt.slice(5) + '）'
        market.volSeries[cfg.key] = arr
        if (!market.volLive.vix && cfg.key === 'vix') volView.time = '更新 ' + arr[arr.length - 1].date
        volView.hasSeries = true
        fillVolStats(arr)
      })
      .catch(() => {
        volView.px = '—'
        volView.chg = '加载失败'
        volView.chgCls = 'vchg na'
        volView.barVal = null
      })
  }
}

/** 拉取 VIX 期货实时分时（新浪），成功则覆盖日线显示 */
export function loadVolLive(): void {
  if (market.volBusy) return
  market.volBusy = true
  const seq = ++market.volLiveSeq
  const vname = '__vxlive' + seq
  let done = false
  const sc = document.createElement('script')
  const fin = (): void => {
    if (done) return
    done = true
    market.volBusy = false
    try {
      sc.remove()
    } catch {
      /* ignore */
    }
    const o = W[vname] as { minLine_1d?: [string, string][] } | undefined
    const arr = (o && o.minLine_1d) || []
    if (arr.length > 1) {
      const prev = parseFloat(arr[0][1])
      const px = parseFloat(arr[arr.length - 1][1])
      if (prev > 0 && px > 0 && px < 300) {
        const pct = (px / prev - 1) * 100
        if (Math.abs(pct) < 60) {
          let hm = String(arr[arr.length - 1][0] || '')
          hm = /^\d{2}:\d{2}$/.test(hm) ? hm : ('0' + new Date().getHours()).slice(-2) + ':' + ('0' + new Date().getMinutes()).slice(-2)
          market.volLive.vix = { px, pct, hm, live: true, ts: Date.now() }
        }
      }
    }
    volLiveRender()
  }
  sc.src = 'https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20' + vname + '=/GlobalFuturesService.getGlobalFuturesMinLine?symbol=VX&_=' + Date.now()
  sc.onload = fin
  sc.onerror = fin
  document.head.appendChild(sc)
  setTimeout(fin, 8000)
}

/** 把 VIX 实时值写回界面 */
function volLiveRender(): void {
  const cfg = VOL_CFG[0]
  const d = market.volLive[cfg.key]
  if (d) {
    volView.px = d.px.toFixed(2)
    volView.chg = (d.pct >= 0 ? '+' : '') + d.pct.toFixed(2) + '%'
    volView.chgCls = 'vchg ' + (d.pct >= 0 ? 'up' : 'dn')
    volView.barVal = d.px
  }
  const t = market.volLive.vix
  if (t) volView.time = 'VIX期货 ' + t.hm
  else {
    const arr = market.volSeries.vix
    volView.time = '更新 ' + (arr && arr.length ? arr[arr.length - 1].date : '')
  }
}

/** 数值格式化：百分比（复用） */
export function pctTxt(v: number): string {
  return F.pctTxt(v)
}
