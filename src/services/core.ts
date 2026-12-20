import { CATS, CODE_CAT, LS_CAT, LS_EXT_PREFIX, LS_FEE, LS_NAV, LS_WATCH } from '@/data'
import { getJson } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { NavInfo, Quote } from '@/types/market'

import { market } from './state'

const W = window as unknown as Record<string, unknown>

/** 接口失败后的重试冷却时间（5 分钟） */
const RETRY_COOLDOWN = 5 * 60 * 1000

/** 管托费接口冷却截止时间戳 */
let feeCooldownUntil = 0

/** 跨域取东财纯 JSON（不用 script/JSONP，避免响应类型不匹配被浏览器 ORB 拦截） */
function fetchJson(url: string, cb: (got: unknown) => void): void {
  getJson(url, cb)
}

/** 默认自选清单（全部内置代码 + 分类） */
export function defaultList(): { list: string[]; cat: Record<string, string> } {
  const out: string[] = []
  const cat: Record<string, string> = {}
  for (const c of CATS) {
    for (const code of c.codes) {
      out.push(code)
      cat[code] = c.key
    }
  }
  return { list: out, cat }
}

/** 从 localStorage 读取自选与分类（含旧清单迁移） */
export function loadWatch(): void {
  const def = defaultList()
  let s: unknown = null
  let c: unknown = null
  try {
    s = JSON.parse(localStorage.getItem(LS_WATCH) || 'null')
    c = JSON.parse(localStorage.getItem(LS_CAT) || 'null')
  } catch {
    /* ignore */
  }
  if (Array.isArray(s) && s.length) {
    market.watch = (s as unknown[])
      .map((x) => String(x == null ? '' : x).trim())
      .filter((x) => /^\d{6}$/.test(x))
      .slice(0, 60)
    market.cat = c && typeof c === 'object' ? (c as Record<string, string>) : { ...def.cat }
    let fixed = false
    for (const w of market.watch) {
      if (CODE_CAT[w] && market.cat[w] !== CODE_CAT[w]) {
        market.cat[w] = CODE_CAT[w]
        fixed = true
      }
    }
    if (fixed) saveWatch()
    if (market.watch.length === 19 && market.watch.indexOf('513400') < 0) {
      const allDef = market.watch.every((x) => def.list.indexOf(x) >= 0)
      if (allDef && def.list.length === 20) {
        market.watch = def.list.slice()
        for (const k of Object.keys(def.cat)) market.cat[k] = def.cat[k]
        saveWatch()
      }
    }
    if (!market.watch.length) {
      market.watch = def.list.slice()
      market.cat = { ...def.cat }
    }
    if (market.watch.length === 18 && market.watch.indexOf('159696') < 0) {
      const allDefault = market.watch.every((x) => def.list.indexOf(x) >= 0)
      if (allDefault) {
        market.watch = def.list.slice()
        market.cat = { ...def.cat }
        saveWatch()
      }
    }
  } else {
    market.watch = def.list.slice()
    market.cat = { ...def.cat }
  }
  market.loaded = true
}

/** 保存自选与分类 */
export function saveWatch(): void {
  try {
    localStorage.setItem(LS_WATCH, JSON.stringify(market.watch))
    localStorage.setItem(LS_CAT, JSON.stringify(market.cat))
  } catch {
    /* ignore */
  }
}

/** 当天扩展缓存 key */
export function extKey(): string {
  return LS_EXT_PREFIX + F.todayStr()
}

/** 清掉过期的按日扩展缓存 */
export function cleanExtCache(): void {
  try {
    const kill: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.indexOf(LS_EXT_PREFIX) === 0 && key !== extKey()) kill.push(key)
    }
    for (const k of kill) localStorage.removeItem(k)
  } catch {
    /* ignore */
  }
}

/** 读取当日溢价高低记录缓存 */
export function loadExt(): Record<string, { hi: number; lo: number }> {
  try {
    return (JSON.parse(localStorage.getItem(extKey()) || '{}') || {}) as Record<string, { hi: number; lo: number }>
  } catch {
    return {}
  }
}

/** 写入当日溢价高低记录缓存 */
export function saveExt(o: Record<string, { hi: number; lo: number }>): void {
  try {
    localStorage.setItem(extKey(), JSON.stringify(o))
  } catch {
    /* ignore */
  }
}

/** 设置连接状态指示 */
export function setStatus(cls: 'ok' | 'err' | 'off' | string, txt: string): void {
  if (cls === 'ok') {
    market.status.show = false
    return
  }
  market.status.show = true
  market.status.cls = cls === 'ok' ? '' : cls
  market.status.txt = txt
}

/** 把一次行情响应的最新溢价记入当日高低表 */
function recordExt(fresh: Record<string, Quote>): void {
  const ext = loadExt()
  let changed = false
  for (const k of Object.keys(fresh)) {
    const q = fresh[k]
    if (q.prem === null) continue
    const v = q.prem * 100
    const e = ext[k] || { hi: -999, lo: 999 }
    if (v > e.hi) {
      e.hi = v
      changed = true
    }
    if (v < e.lo) {
      e.lo = v
      changed = true
    }
    ext[k] = e
  }
  if (changed) saveExt(ext)
  market.ext = ext
}

interface QuoteSideEffects {
  afterQuote?: () => void
}

/** 合并后的外部钩子（避免循环依赖） */
const hooks: QuoteSideEffects = {}

let pollPreHook: (() => void) | null = null

/** 注册 poll 前置钩子（用于刷新指数与期货） */
export function setPollPreHook(fn: () => void): void {
  pollPreHook = fn
}

/** 注册行情更新后的副作用（其它模块初始化时调用） */
export function setQuoteHook(afterQuote: () => void): void {
  hooks.afterQuote = afterQuote
}

/** 解析腾讯行情脚本变量 v_shXXXXXX */
function parseQuotes(list: string[]): void {
  const q: Record<string, Quote> = { ...market.quotes }
  const fresh: Record<string, Quote> = {}
  let got = 0
  for (const fc of list) {
    const raw = W['v_' + fc]
    if (typeof raw !== 'string' || raw.length < 40) continue
    const f = raw.split('~')
    const price = parseFloat(f[3]) || 0
    const iopv = parseFloat(f[78]) || 0
    const prev = parseFloat(f[4]) || 0
    const vend = parseFloat(f[77])
    let prem: number | null = null
    if (iopv > 0 && price > 0) prem = price / iopv - 1
    else if (Number.isFinite(vend)) prem = vend / 100
    const code = F.bare(fc)
    const item: Quote = {
      code,
      name: f[1] || code,
      price,
      iopv,
      prev,
      prem,
      open: parseFloat(f[5]) || 0,
      high: parseFloat(f[33]) || 0,
      low: parseFloat(f[34]) || 0,
      volume: parseFloat(f[36]) || 0,
      amt: parseFloat(f[37]) || 0,
      turnover: parseFloat(f[38]) || 0,
      amplitude: parseFloat(f[43]) || 0,
      mcap: parseFloat(f[44]) || 0,
      premiumPct: parseFloat(f[77]),
      ts: f[30] || ''
    }
    q[code] = item
    fresh[code] = item
    got++
  }
  if (!got) {
    setStatus('err', '行情解析失败')
    return
  }
  // 清理不在自选里的旧行情
  const allow: Record<string, number> = {}
  for (const w of market.watch) {
    const wfc = F.fullcode(w)
    if (wfc) allow[F.bare(wfc)] = 1
    else allow[String(w).replace(/\D/g, '')] = 1
  }
  for (const code of Object.keys(q)) {
    if (!allow[code]) delete q[code]
  }
  market.quotes = q
  const firstCode = F.bare(list[0])
  const one = fresh[firstCode] || q[firstCode]
  if (one && one.ts && one.ts.length >= 14) market.quoteTime = one.ts.slice(8, 10) + ':' + one.ts.slice(10, 12) + ':' + one.ts.slice(12, 14)
  else market.quoteTime = new Date().toTimeString().slice(0, 8)
  recordExt(fresh)
  setStatus('ok', '已更新')
  hooks.afterQuote?.()
}

/** 拉取自选场内实时行情（腾讯 qt.gtimg.cn，script 标签 JSONP 风格） */
export function poll(): void {
  pollPreHook?.()
  if (!market.watch.length) return
  const list = market.watch.map(F.fullcode).filter(Boolean)
  if (!list.length) return
  if (market.quoteReqBusy) {
    market.quoteReqPending = true
    return
  }
  market.quoteReqBusy = true
  market.quoteReqPending = false
  const seq = ++market.quoteReqSeq
  let finished = false
  const s = document.createElement('script')
  const finish = (): boolean => {
    if (finished) return false
    finished = true
    market.quoteReqBusy = false
    try {
      s.remove()
    } catch {
      /* ignore */
    }
    if (market.quoteReqPending) {
      market.quoteReqPending = false
      setTimeout(poll, 30)
    }
    return true
  }
  s.src = 'https://qt.gtimg.cn/q=' + list.join(',') + '&_=' + Date.now()
  s.onload = () => {
    if (!finish()) return
    if (seq === market.quoteReqSeq) parseQuotes(list)
  }
  s.onerror = () => {
    if (!finish()) return
    setStatus('err', '接口不可达')
  }
  document.head.appendChild(s)
  setTimeout(() => {
    if (!finish()) return
    setStatus('err', '超时')
  }, 7000)
}

// ================================================================ 净值（LOF 用）

/** 读净值缓存 */
export function loadNavCache(): void {
  try {
    const o = JSON.parse(localStorage.getItem(LS_NAV) || 'null') as { d?: string; data?: Record<string, NavInfo> } | null
    if (o && o.d && o.data) {
      market.navs = o.data
      market.navDate = o.d
    }
  } catch {
    /* ignore */
  }
}

/** 写净值缓存 */
export function saveNavCache(): void {
  try {
    localStorage.setItem(LS_NAV, JSON.stringify({ d: market.navDate, data: market.navs }))
  } catch {
    /* ignore */
  }
}

function needNav(): string[] {
  const out: string[] = []
  for (const c of market.watch) {
    const q = market.quotes[c]
    if (!q) continue
    if (q.iopv > 0) continue
    if (market.navs[c] && market.navs[c].n > 0) continue
    const triedAt = market.navTried[c] || 0
    if (triedAt && Date.now() - triedAt < RETRY_COOLDOWN) continue
    out.push(c)
  }
  return out
}

/** 拉取 LOF 最新净值（天天基金基本信息接口） */
export function loadNavs(): void {
  if (market.navBusy) return
  const need = needNav()
  if (!need.length) return
  market.navBusy = true
  let i = 0
  let navGot = 0
  const pump = (): void => {
    if (i >= need.length) {
      market.navBusy = false
      market.navDate = F.todayStr()
      saveNavCache()
      void navGot
      return
    }
    const c = need[i++]
    fetchJson('https://fundmobapi.eastmoney.com/FundMNewApi/FundMNNBasicInformation?FCODE=' + c + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now(), (got) => {
      const d = (got as { Datas?: Record<string, string> } | null)?.Datas
      if (d && parseFloat(d.DWJZ) > 0) {
        market.navs[c] = {
          n: parseFloat(d.DWJZ),
          d: d.FSRQ || '',
          ft: d.FTYPE || '',
          ic: d.INDEXCODE || '',
          inm: d.INDEXNAME || '',
          bm: d.BENCH || ''
        }
        navGot++
      } else market.navTried[c] = Date.now()
      pump()
    })
  }
  pump()
  pump()
}

// ================================================================ 管托费

/** 读管托费缓存 */
export function loadFeeCache(): void {
  try {
    const o = JSON.parse(localStorage.getItem(LS_FEE) || 'null') as { d?: string; data?: Record<string, number> } | null
    if (o && o.d && o.data) {
      for (const k of Object.keys(o.data)) market.fees[k] = o.data[k]
      market.feeDate = o.d
    }
  } catch {
    /* ignore */
  }
}

/** 写管托费缓存 */
export function saveFeeCache(): void {
  try {
    localStorage.setItem(LS_FEE, JSON.stringify({ d: market.feeDate, data: market.fees }))
  } catch {
    /* ignore */
  }
}

/** 拉取缺失/过期基金的管托费（管理费+托管费） */
export function loadFees(): void {
  if (market.feeBusy) return
  if (Date.now() < feeCooldownUntil) return
  const stale = market.feeDate !== F.todayStr()
  const need: string[] = []
  for (const c of market.watch) {
    if (stale || market.fees[c] === undefined) {
      if (!market.feeTried[c] || stale) need.push(c)
    }
  }
  if (!need.length) return
  market.feeBusy = true
  let i = 0
  let live = 0
  const pump = (): void => {
    if (i >= need.length) {
      market.feeBusy = false
      if (live > 0) {
        market.feeDate = F.todayStr()
        feeCooldownUntil = 0
        saveFeeCache()
      } else {
        feeCooldownUntil = Date.now() + RETRY_COOLDOWN
      }
      return
    }
    const c = need[i++]
    market.feeTried[c] = 1
    fetchJson('https://fundmobapi.eastmoney.com/FundMNewApi/FundMNDetailInformation?FCODE=' + c + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now(), (got) => {
      const d = (got as { Datas?: Record<string, string> } | null)?.Datas
      if (d) {
        const m = parseFloat(String(d.MGREXP || '').replace('%', ''))
        const t = parseFloat(String(d.TRUSTEXP || '').replace('%', ''))
        if (!isNaN(m) || !isNaN(t)) {
          market.fees[c] = (isNaN(m) ? 0 : m) + (isNaN(t) ? 0 : t)
          live++
        }
      }
      pump()
    })
  }
  pump()
  pump()
}

/** 按日期排序的净值表（保留给后续分析） */
export function getJsonSafe<T>(url: string, cb: (d: T | null) => void): void {
  getJson(url, cb)
}

/** 读取 localStorage JSON 的安全包装 */
export function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** 写入 localStorage 的安全包装 */
export function writeLS(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}


