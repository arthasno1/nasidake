import { CATS, OTC, Q_FUND_EFFECTIVE, RET_PERIODS, RET_TITLE, RET_CACHE_KEY } from '@/data'
import { getJson, loadScript, retRequestJSON } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { FutureStat, HoldData, HoldStock, NavInfo, PremDetail, Quote, Quote as QuoteT, RetPeriod, StockMarket, StockQuote } from '@/types/market'

import { market } from './state'

const W = window as unknown as Record<string, unknown>

/** 净值行（日期 + 单位净值） */
export interface NavRow {
  d: Date
  v: number
}

/** 指数或期货算法权重项 */
export type Basket = [string, number][]

/** 指数腿 */
export interface IndexLeg {
  code: string
  w: number
  proxy?: boolean
}

// ================================================================ 区间收益（净值现算）

/** 读区间收益缓存 */
export function retLoadCache(): void {
  try {
    const o = JSON.parse(localStorage.getItem(RET_CACHE_KEY) || '{}') as { d?: string; data?: Record<string, Record<string, number | null>> }
    if (o && o.d === F.todayStr() && o.data) market.retPct = o.data
  } catch {
    /* ignore */
  }
}

/** 写区间收益缓存 */
export function retSaveCache(): void {
  try {
    localStorage.setItem(RET_CACHE_KEY, JSON.stringify({ d: F.todayStr(), data: market.retPct }))
  } catch {
    /* ignore */
  }
}

/** 由最新净值反推目标日基准净值并计算区间涨跌 */
export function retCalcNavReturn(rows: NavRow[], p: RetPeriod): number | null {
  if (!rows || !rows.length) return null
  const last = rows[rows.length - 1]
  const target = F.retTargetDate(last.d, p)
  let base: NavRow | null = null
  for (let i = rows.length - 1; i >= 0; i--) {
    const d = rows[i].d
    if (p.ytd ? d < target : d <= target) {
      base = rows[i]
      break
    }
  }
  if (!base || !(base.v > 0) || !(last.v > 0)) return null
  const v = last.v / base.v - 1
  return Number.isFinite(v) ? v : null
}

/** 最大回撤（净值最大高点至今回撤） */
export function retCalcDrawdown(rows: NavRow[]): number | null {
  if (!rows || !rows.length) return null
  const last = rows[rows.length - 1]
  let high = 0
  for (const r of rows) if (r.v > high) high = r.v
  if (!(last.v > 0) || !(high > 0)) return null
  let dd = last.v / high - 1
  if (dd > 0 && dd < 1e-7) dd = 0
  return Math.min(0, dd)
}

/** 成立/转型日以来涨跌 */
export function retCalcSince(rows: NavRow[], dateStr: string): number | null {
  if (!rows || !rows.length || !dateStr) return null
  const start = F.retParseDate(dateStr)
  if (!start) return null
  let base: NavRow | null = null
  const last = rows[rows.length - 1]
  for (const r of rows) {
    if (r.d >= start) {
      base = r
      break
    }
  }
  if (!base || !(base.v > 0) || !(last.v > 0)) return null
  return last.v / base.v - 1
}

/** 某基金某阶段收益率（小数） */
export function returnVal(c: string, k: string): number | null {
  const row = market.retPct[c]
  if (row && row[k] !== undefined && row[k] !== null) return row[k]
  return null
}

interface NavApiRow {
  FSRQ: string
  DWJZ: string
  LJJZ: string
}

interface PeriodApiResp {
  Datas?: { title: string; syl: string }[]
  Expansion?: { ESTABDATE?: string }
}

function retFetchNavHistory(c: string, cb: (rows: NavRow[] | null, ok: boolean) => void): void {
  const PAGE_SIZE = 2000
  const MAX_PAGES = 10
  const ALL_HISTORY_START = new Date(2000, 0, 1)
  let raw: NavApiRow[] = []
  let page = 1
  let tries = 0
  let responded = false
  const emit = (ok: boolean): void => {
    const rows: NavRow[] = []
    try {
      for (let i = raw.length - 1; i >= 0; i--) {
        const d = F.retParseDate(raw[i].FSRQ)
        const v = parseFloat(raw[i].LJJZ)
        if (d && v > 0) rows.push({ d, v })
      }
    } catch {
      /* ignore */
    }
    cb(rows.length ? rows : null, !!ok)
  }
  const fire = (): void => {
    tries++
    const url =
      'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNHisNetList?FCODE=' +
      c +
      '&pageIndex=' +
      page +
      '&pageSize=' +
      PAGE_SIZE +
      '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
      Date.now()
    retRequestJSON<{ Datas?: NavApiRow[] }>(url, (o) => {
      if (o) responded = true
      const arr = o && o.Datas
      if (arr && arr.length) {
        raw = raw.concat(arr)
        const oldestDate = F.retParseDate(arr[arr.length - 1].FSRQ)
        const needMore = page < MAX_PAGES && arr.length === PAGE_SIZE && oldestDate && oldestDate > ALL_HISTORY_START
        if (needMore) {
          page++
          tries = 0
          setTimeout(fire, 200)
          return
        }
        emit(true)
        return
      }
      if (tries < 2) {
        setTimeout(fire, 350)
        return
      }
      emit(responded)
    })
  }
  fire()
}

function retFetchOfficial(c: string, cb: (pct: Record<string, number | null>, ok: boolean) => void): void {
  let tries = 0
  let responded = false
  const fire = (): void => {
    tries++
    const url =
      'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNPeriodIncrease?FCODE=' +
      c +
      '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
      Date.now()
    retRequestJSON<PeriodApiResp>(url, (o) => {
      if (o) responded = true
      let pct: Record<string, number | null> | null = null
      try {
        const rows = o && o.Datas
        if (rows && rows.length) {
          const map: Record<string, number> = {}
          for (const r of rows) map[r.title] = parseFloat(r.syl)
          pct = {}
          for (const rp of RET_PERIODS) {
            const v = map[RET_TITLE[rp.k]]
            pct[rp.k] = Number.isFinite(v) ? v / 100 : null
          }
          const lv = map.LN
          pct.incep = Number.isFinite(lv) ? lv / 100 : null
        }
      } catch {
        pct = null
      }
      if (pct && F.retHasValue(pct)) {
        cb(pct, true)
        return
      }
      if (tries < 3) setTimeout(fire, 350)
      else cb({}, responded)
    })
  }
  fire()
}

/** 净值序列 + 官方接口兜底，得到全部区间收益（小数） */
export function retFetchPeriod(c: string, cb: (pct: Record<string, number | null>, ok: boolean) => void): void {
  retFetchNavHistory(c, (rows, navOk) => {
    const pct: Record<string, number | null> = {}
    if (rows) {
      for (const rp of RET_PERIODS) pct[rp.k] = retCalcNavReturn(rows, rp)
      pct.dd = retCalcDrawdown(rows)
      const f0 = rows[0]
      const f1 = rows[rows.length - 1]
      pct.incep = f0 && f1 && f0.v > 0 && f1.v > 0 ? f1.v / f0.v - 1 : null
      if (Q_FUND_EFFECTIVE[c] && f1) {
        const effDate = F.retParseDate(Q_FUND_EFFECTIVE[c])
        if (effDate) {
          for (const rp of RET_PERIODS) {
            const tp = F.retTargetDate(f1.d, rp)
            if (tp < effDate) pct[rp.k] = null
          }
          pct.incep = retCalcSince(rows, Q_FUND_EFFECTIVE[c])
        }
      }
      if (Q_FUND_EFFECTIVE[c]) pct.sinceAt = retCalcSince(rows, Q_FUND_EFFECTIVE[c])
    }
    if (F.retHasValue(pct)) {
      cb(pct, false)
      return
    }
    retFetchOfficial(c, (off, offOk) => {
      if (F.retHasValue(off)) {
        cb(off, false)
        return
      }
      cb({}, !navOk || !offOk)
    })
  })
}

/** 批量排队拉取某批基金的区间收益（并发 4） */
export function ensureReturns(codes: string[]): void {
  if (!codes || !codes.length) return
  const now = Date.now()
  for (const c of codes) {
    if (!c || market.retLoad[c]) continue
    if (market.retPct[c] && Object.keys(market.retPct[c]).length) {
      const failedAt = market.retFailAt[c]
      if (failedAt && now - failedAt >= 5 * 60 * 1000) {
        delete market.retPct[c]
        delete market.retFailAt[c]
      } else continue
    }
    market.retLoad[c] = 1
    retQ.push(c)
  }
  retPump()
}

const RET_MAX = 4
const retQ: string[] = []
let retRun = 0

function retPump(): void {
  while (retRun < RET_MAX && retQ.length) {
    const c = retQ.shift() as string
    retRun++
    retFetchPeriod(c, (pct, failed) => {
      retRun--
      if (F.retHasValue(pct)) {
        market.retPct[c] = pct
        delete market.retFailAt[c]
        retSaveCache()
      } else {
        market.retPct[c] = {}
        if (failed) market.retFailAt[c] = Date.now()
        else delete market.retFailAt[c]
      }
      delete market.retLoad[c]
      retPump()
    })
  }
}

// ================================================================ 期货

/** 从新浪全球期货分时中算当日涨跌 + 15:00 以来涨跌 */
export function futStats(obj: unknown): FutureStat | null {
  const o = obj as { minLine_1d?: unknown[][] } | null
  if (!o || !o.minLine_1d || !o.minLine_1d.length) return null
  const arr = o.minLine_1d
  const prev = parseFloat(String(arr[0][1]))
  const px = parseFloat(String(arr[arr.length - 1][1]))
  if (!(prev > 0) || !(px > 0)) return null
  let ref: number | null = null
  let refD = ''
  for (let i = arr.length - 1; i >= 0; i--) {
    const dt = String(arr[i][arr[i].length - 1] || '')
    const m = dt.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/)
    if (!m) continue
    if (m[2] === '15:00') {
      const p = parseFloat(String(arr[i][1]))
      if (p > 0) {
        ref = p
        refD = m[1]
        break
      }
    }
  }
  return { full: px / prev - 1, since15: ref ? px / ref - 1 : null, d15: refD }
}

function applyFut(sym: string, obj: unknown): void {
  const s = futStats(obj)
  if (!s) return
  market.fut[sym] = s.full
  if (s.since15 !== null) market.fut15[sym] = s.since15
  if (s.d15) market.fut15d[sym] = s.d15
}

/** 按需加载单个期货（15 秒内不重复） */
export function loadFutSymbol(sym: string): void {
  if (market.futBusy[sym]) return
  if (market.futTs[sym] && Date.now() - market.futTs[sym] < 15000) return
  market.futBusy[sym] = true
  const vn = '_SF' + sym
  loadScript(
    'https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20' + vn + '=/GlobalFuturesService.getGlobalFuturesMinLine?symbol=' + sym + '&_=' + Date.now(),
    (ok) => {
      market.futBusy[sym] = false
      if (ok) applyFut(sym, W[vn])
      market.futTs[sym] = Date.now()
    },
  )
}

/** 批量加载 ES/NQ/YM/NK/HSI 五个股指期货 */
export function loadFutures(): void {
  if (market.futAllBusy) return
  market.futAllBusy = true
  let n = 0
  const fin = (): void => {
    n++
    if (n < 5) return
    market.futAllBusy = false
    market.futAllTs = Date.now()
  }
  const list = ['ES', 'NQ', 'YM', 'NK', 'HSI']
  for (const sym of list) {
    const vn = '_SF' + sym
    loadScript(
      'https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20' + vn + '=/GlobalFuturesService.getGlobalFuturesMinLine?symbol=' + sym + '&_=' + Date.now(),
      (ok) => {
        if (ok) applyFut(sym, W[vn])
        fin()
      },
    )
  }
}

/** 加载纳指100 / 标普500 / 道琼斯现货指数 */
export function loadIdx(): void {
  if (market.idx.busy || Date.now() - market.idx.ts < 20000) return
  market.idx.busy = true
  loadScript('https://qt.gtimg.cn/q=s_usNDX,s_usINX,s_usDJI&_=' + Date.now(), (ok) => {
    market.idx.busy = false
    market.idx.ts = Date.now()
    if (ok) {
      const pk = (raw: unknown): { px: number; pct: number } | null => {
        if (typeof raw !== 'string' || raw.length < 30) return null
        const f = raw.split('~')
        const px = parseFloat(f[3])
        const pct = parseFloat(f[5])
        if (!(px > 0) || isNaN(pct)) return null
        return { px, pct }
      }
      const a = pk(W['v_s_usNDX'])
      const b = pk(W['v_s_usINX'])
      const c = pk(W['v_s_usDJI'])
      if (a) market.idx.ndx = a
      if (b) market.idx.sp = b
      if (c) market.idx.dji = c
    }
  })
}

// ================================================================ 商品篮子 / 指数映射

export const OIL_FUT_BASKET: Basket = [
  ['CL', 0.6],
  ['OIL', 0.4],
]

function oilBasketForText(txt: string): Basket {
  const t = String(txt || '')
  if (/GSCI\s*Crude|WTI/i.test(t) && !/布伦特|Brent/i.test(t)) return [['CL', 1]]
  if (/布伦特|Brent/i.test(t) && !/WTI/i.test(t)) return [['OIL', 1]]
  return OIL_FUT_BASKET
}

function futBasketNorm(map: Record<string, number>): Basket | null {
  const keys = Object.keys(map || {})
  let sum = 0
  for (const k of keys) sum += map[k]
  if (!(sum > 0)) return null
  return keys.map((k) => [k, map[k] / sum] as [string, number])
}

export function futBasketVal(basket: Basket | null, useSince15 = false): number | null {
  if (!basket || !basket.length) return null
  let r = 0
  for (const [sym, w] of basket) {
    const v = useSince15 && market.fut15[sym] !== undefined && market.fut15[sym] !== null ? market.fut15[sym] : market.fut[sym]
    if (v === null || v === undefined || !Number.isFinite(v)) return null
    r += w * v
  }
  return r
}

export function commodityWeightMap(txt: string): Basket | null {
  const t = String(txt || '')
  const map: Record<string, number> = {}
  let hit = false
  const gold = /黄金|gold|au9999|沪金/i.test(t)
  const silver = /白银|silver|ag9999|沪银/i.test(t)
  const precious = /贵金属/i.test(t)
  if (gold || precious) {
    map.GC = 1
    hit = true
  }
  if (silver || precious) {
    map.SI = 1
    hit = true
  }
  if (/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|Oil\s*&\s*Gas|WTI|布伦特|Brent/i.test(t) && !/新能源|清洁能源|绿色能源|煤炭/i.test(t)) {
    map.CL = (map.CL || 0) + 0.6
    map.OIL = (map.OIL || 0) + 0.4
    hit = true
  }
  if (!/原油|石油|油气/.test(t) && /天然气|natural\s*gas/i.test(t)) {
    map.NG = 1
    hit = true
  }
  if (!/铜业|铜矿|铜陵|江西铜/i.test(t) && /铜|copper/i.test(t)) {
    map.HG = 1
    hit = true
  }
  return hit ? futBasketNorm(map) : null
}

function holdingsCommodityBasket(c: string): Basket | null {
  const h = market.holds[c]
  if (!h || !h.stocks || !h.stocks.length) return null
  const map: Record<string, number> = {}
  let total = 0
  for (const s of h.stocks) {
    const w = s.w || 0
    if (!(w > 0)) continue
    const sub = commodityWeightMap(s.name || '')
    if (!sub) continue
    for (const [k, sw] of sub) map[k] = (map[k] || 0) + w * sw
    total += w
  }
  return total > 0 ? futBasketNorm(map) : null
}

function commodityBasketFor(c: string, txtOverride?: string): Basket | null {
  const q = market.quotes[c] || ({} as Quote)
  const n: Partial<NavInfo> = market.navs[c] || {}
  const txt = [txtOverride || '', q.name, n.ft, n.inm, n.ic, n.bm].join(' ')
  if (/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|Oil\s*&\s*Gas/i.test(txt) && !/新能源|清洁能源|绿色能源|煤炭/i.test(txt)) {
    return oilBasketForText(txt)
  }
  const hb = holdingsCommodityBasket(c)
  const kb = commodityWeightMap(txt)
  if (hb && hb.length > 1) return hb
  return kb || hb
}

function ensureWatchFutures(): void {
  for (const c of market.watch) {
    const q = market.quotes[c]
    const n: Partial<NavInfo> = market.navs[c] || {}
    const txt = [q && q.name, n.ft, n.inm, n.ic, n.bm].join(' ')
    if (!/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|QDII-商品|商品|期货|黄金|白银|贵金属|豆粕/i.test(txt)) continue
    const b = commodityBasketFor(c, txt)
    if (b) for (const [sym] of b) loadFutSymbol(sym)
  }
}

/** 基金对应的补时差期货涨幅（已按分类与商品篮子映射） */
export function futAdj(c: string): number | null {
  const cat = market.cat[c] || 'custom'
  const q = market.quotes[c] || ({} as Quote)
  const n: Partial<NavInfo> = market.navs[c] || {}
  let label = ''
  for (const cc of CATS) {
    if (cc.codes.indexOf(c) >= 0) {
      label = cc.label
      break
    }
  }
  const txt = [q.name, label, c, n.ft, n.inm, n.ic, n.bm].join(' ')
  if (/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|Oil\s*&\s*Gas/i.test(txt) && !/新能源|清洁能源|绿色能源|煤炭/i.test(txt)) {
    return futBasketVal(oilBasketForText(txt))
  }
  if (cat === 'sp500') return market.fut.ES
  if (cat === 'ndx' || cat === 'ndxtech') return market.fut.NQ
  if (cat === 'dji') return market.fut.YM
  if (cat === 'usa50') {
    if (market.fut.ES === null || market.fut.NQ === null) return null
    return 0.7 * market.fut.ES + 0.3 * market.fut.NQ
  }
  const m = mktType(c)
  if (m === 'us') {
    const hb = holdingsCommodityBasket(c)
    if (hb) return futBasketVal(hb)
    const kb = commodityWeightMap(txt)
    if (kb && !/纳斯达克|纳指|标普500|道琼斯指数|道指/i.test(txt)) return futBasketVal(kb)
  }
  if (/纳指|纳斯达克|NASDAQ|NDX/i.test(txt)) return market.fut.NQ
  if (/标普|S&P|SP500|SPX/i.test(txt)) return market.fut.ES
  if (/道琼斯|道指|DOW|DJIA/i.test(txt)) return market.fut.YM
  if (/日经|日本|NIKKEI/i.test(txt)) return market.fut.NK
  if (/恒生|恒指|港股|H股|HSCEI|HSI/i.test(txt)) return market.fut.HSI
  return null
}

/** 标的市场归属：us=美股 / hk=港股 / jp=日经 / cn=A股商品 */
export function mktType(c: string): 'us' | 'hk' | 'jp' | 'cn' | null {
  const cat = market.cat[c] || 'custom'
  if (cat === 'ndx' || cat === 'sp500' || cat === 'usa50' || cat === 'ndxtech' || cat === 'dji') return 'us'
  const q = market.quotes[c]
  const nm = (q && q.name) || ''
  let label = ''
  const nv: Partial<NavInfo> = market.navs[c] || {}
  for (const cc of CATS) {
    if (cc.codes.indexOf(c) >= 0) {
      label = cc.label
      break
    }
  }
  const txt = nm + ' ' + label + ' ' + c + ' ' + (nv.ft || '') + ' ' + (nv.inm || '') + ' ' + (nv.bm || '')
  if (/日经|日本|NIKKEI/i.test(txt)) return 'jp'
  if (/恒生|恒指|港股|H股|HSCEI|HSI|中国互联网|中概互联/i.test(txt)) return 'hk'
  if (/纳指|纳斯达克|NASDAQ|标普|S&P|SP500|道琼斯|道指|DOW|MSCI\s*美国|美国50/i.test(txt)) return 'us'
  if (
    /沪深|中证|上证|深证|创业板|科创|北证|红利|央企|国企|A50|MSCI|黄金|白银|豆粕|能化|有色|证券|银行|军工|芯片|半导体|医药|医疗|消费|新能源|光伏|碳中和|酒|农业|地产|国债|债券|货币/i.test(
      txt,
    )
  ) {
    return 'cn'
  }
  return null
}

// ================================================================ 估值基础数据（指数 K 线 / 汇率 / 重仓股）

/** 美股现货是否开盘（优先用腾讯 US open/close 标记，5 分钟内有效） */
export function usSpotOpen(): boolean {
  if (market.estStatus.ts && Date.now() - market.estStatus.ts < 300000) return market.estStatus.us === 'open'
  const d = new Date(Date.now() + 8 * 3600 * 1000)
  const day = d.getUTCDay()
  const hm = d.getUTCHours() * 60 + d.getUTCMinutes()
  if (day === 6) return false
  if (day >= 1 && day <= 5) return hm >= 22 * 60 + 30 || hm < 5 * 60
  if (day === 0) return hm < 5 * 60
  return false
}

function estDatePlus1(s: string): string {
  const p = String(s).split('-')
  if (p.length !== 3) return s
  const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + 1))
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2)
}

function estBaseBar(bars: { d: string; o: number; c: number }[] | undefined, baseDate: string): { d: string; o: number; c: number } | null {
  if (!bars || !bars.length || !baseDate) return null
  let base: { d: string; o: number; c: number } | null = null
  for (const b of bars) {
    if (b.d <= baseDate) base = b
    else break
  }
  return base
}

function estBarFactor(code: string, baseDate: string): number | null {
  const bars = market.estBars[code]
  const base = estBaseBar(bars, baseDate)
  const last = bars && bars.length ? bars[bars.length - 1] : null
  if (!base || !last || !(base.c > 0) || !(last.c > 0) || last.d < base.d) return null
  return last.c / base.c
}

/** 基金跟踪的指数腿（多腿时按权重） */
export function estIndexLegs(c: string): IndexLeg[] | null {
  const cat = market.cat[c] || 'custom'
  if (cat === 'sp500') return [{ code: 'usINX', w: 1 }]
  if (cat === 'ndx' || cat === 'ndxtech') return [{ code: 'usNDX', w: 1 }]
  if (cat === 'dji') return [{ code: 'usDJI', w: 1 }]
  if (cat === 'usa50')
    return [
      { code: 'usINX', w: 0.7 },
      { code: 'usNDX', w: 0.3 },
    ]
  const n: Partial<NavInfo> = market.navs[c] || {}
  const q = market.quotes[c] || ({} as Quote)
  const benchText = /指数型|ETF/i.test(n.ft || '') ? n.bm || '' : ''
  const txt = [q.name, n.inm, benchText, c].join(' ')
  if (n.ic === 'SPX') return [{ code: 'usINX', w: 1 }]
  if (n.ic === 'NDX' || /^NDX/i.test(n.ic || '')) return [{ code: 'usNDX', w: 1 }]
  if (/DJIA|DJI/i.test(n.ic || '')) return [{ code: 'usDJI', w: 1 }]
  if (/MSCI\s*美国\s*50|美国50/i.test(txt))
    return [
      { code: 'usINX', w: 0.7 },
      { code: 'usNDX', w: 0.3 },
    ]
  if (/纳斯达克科技|纳指科技|NDXT/i.test(txt)) return [{ code: 'usNDX', w: 1, proxy: true }]
  if (/纳斯达克100|纳指100|NASDAQ-100|NDX/i.test(txt)) return [{ code: 'usNDX', w: 1 }]
  if (/标普500|S&P\s*500|SPX/i.test(txt)) return [{ code: 'usINX', w: 1 }]
  if (/道琼斯|道指|DJIA/i.test(txt)) return [{ code: 'usDJI', w: 1 }]
  if (/恒生科技|HSTECH/i.test(txt)) return [{ code: 'hkHSTECH', w: 1 }]
  if (/恒生中国企业|H股|HSCEI/i.test(txt)) return [{ code: 'hkHSCEI', w: 1 }]
  if (/恒生指数|恒生|HSI/i.test(txt)) return [{ code: 'hkHSI', w: 1 }]
  if (/创业板/i.test(txt)) return [{ code: 'sz399006', w: 1 }]
  if (/科创50/i.test(txt)) return [{ code: 'sh000688', w: 1 }]
  if (/沪深300/i.test(txt)) return [{ code: 'sh000300', w: 1 }]
  if (/中证500/i.test(txt)) return [{ code: 'sh000905', w: 1 }]
  if (/中证1000/i.test(txt)) return [{ code: 'sh000852', w: 1 }]
  if (/上证50/i.test(txt)) return [{ code: 'sh000016', w: 1 }]
  return null
}

interface KlineResp {
  data?: Record<string, { day?: unknown[][]; qfqday?: unknown[][]; qt?: Record<string, unknown> }>
}

function fetchEstBars(code: string, done: () => void): void {
  const isUs = code.indexOf('us') === 0
  const ep = isUs ? 'usfqkline/get' : 'kline/kline'
  const param = code + ',day,,,30' + (isUs ? ',qfq' : '')
  getJson<KlineResp>('https://web.ifzq.gtimg.cn/appstock/app/' + ep + '?param=' + param, (j) => {
    try {
      const key = j && j.data ? Object.keys(j.data)[0] : ''
      const node = key && j?.data ? j.data[key] : null
      const rows = (node && (node.day || node.qfqday)) || []
      market.estBars[code] = rows
        .map((r) => ({ d: String(r[0]), o: parseFloat(String(r[1])), c: parseFloat(String(r[2])) }))
        .filter((r) => r.d && r.c > 0)
      if (isUs && node && node.qt) {
        const ms = JSON.stringify(node.qt)
        const m = ms.match(/US_(open|close)/)
        if (m) {
          market.estStatus.us = m[1]
          market.estStatus.ts = Date.now()
        }
      }
    } catch {
      market.estBars[code] = []
    }
    market.estTs[code] = Date.now()
    done()
  })
}

// ================================================================ 重仓股

interface PosResp {
  Datas?: { fundStocks?: { GPDM?: string; GPJC?: string; JZBL?: string; TEXCH?: string; NEWTEXCH?: string; NEWEXCH?: string; PCTNVCHG?: string }[]; Expansion?: string }
  Expansion?: string
}

interface AssetResp {
  Datas?: { GP?: string }[]
}

/** 加载某基金最新一期前十大重仓股 */
export function loadFundHoldings(c: string): void {
  if (market.holdBusy[c]) return
  market.holdBusy[c] = true
  const base = 'https://fundmobapi.eastmoney.com/FundMNewApi/'
  const qs = '?FCODE=' + c + '&deviceid=1&plat=Android&product=EFund&version=6.2.8'
  let pos: PosResp | null = null
  let asset: AssetResp | null = null
  const finish = (): void => {
    market.holdBusy[c] = false
    if (!pos || !pos.Datas || !asset || !asset.Datas) {
      market.holdTs[c] = Date.now()
      return
    }
    const stocks: HoldStock[] = ((pos.Datas.fundStocks || []) as NonNullable<PosResp['Datas']>['fundStocks'] & object[])
      .map((s) => {
        const fc = F.stockFullCode(s.GPDM || '', s.TEXCH, s.NEWTEXCH || s.NEWEXCH)
        return { fc, code: s.GPDM || '', name: s.GPJC || '', w: parseFloat(s.JZBL || '') || 0, mkt: F.stockMarketOf(fc) as StockMarket }
      })
      .filter((s) => s.code && s.w > 0)
    const alloc = (asset.Datas || [])[0] || {}
    if (stocks.length) {
      const data: HoldData = { stocks, stock: parseFloat(String(alloc.GP || '')) || 0, period: pos.Expansion || pos.Datas?.Expansion || '' }
      market.holds[c] = data
      market.holdTs[c] = Date.now()
      try {
        localStorage.setItem('fundhold_v1', JSON.stringify(market.holds))
      } catch {
        /* ignore */
      }
      ensureStockQuotes(stocks.map((s) => s.fc))
      ensureEstData()
    } else {
      market.holdTs[c] = Date.now()
    }
  }
  getJson<PosResp>(base + 'FundMNInverstPosition' + qs, (j) => {
    pos = j || {}
    finish()
  })
  getJson<AssetResp>(base + 'FundMNAssetAllocation' + qs, (j) => {
    asset = j || {}
    finish()
  })
}

/** 批量拉取重仓股行情（腾讯） */
export function ensureStockQuotes(fcs: string[]): void {
  if (fcs && fcs.length) {
    for (const fc of fcs) if (market.stockQ[fc] === undefined) market.stockQ[fc] = null
  }
  const all = Object.keys(market.stockQ).filter((fc) => fc)
  if (!all.length || market.stockBusy || Date.now() - market.stockTs < 4000) return
  market.stockBusy = true
  market.stockTs = Date.now()
  loadScript('https://qt.gtimg.cn/q=' + all.join(',') + '&_=' + Date.now(), (ok) => {
    market.stockBusy = false
    if (!ok) return
    for (const fc of all) {
      const raw = W['v_' + fc]
      const f = typeof raw === 'string' ? raw.split('~') : []
      const price = parseFloat(f[3])
      const prev = parseFloat(f[4])
      const old: Partial<StockQuote> = market.stockQ[fc] || {}
      const extFresh = !!old.extPrice && !!old.extTag && Date.now() - (old.extTs || 0) < 180000
      if (price > 0 && prev > 0) {
        market.stockQ[fc] = {
          price: extFresh ? (old.extPrice as number) : price,
          prev,
          regPrice: price,
          extPrice: extFresh ? (old.extPrice as number) : 0,
          extPct: extFresh ? (old.extPct ?? null) : null,
          extTag: extFresh ? (old.extTag as string) : '',
          extTime: extFresh ? (old.extTime as string) : '',
          extTs: extFresh ? (old.extTs as number) : 0,
        }
      } else if (extFresh && old.prev !== undefined && !(old.prev > 0)) {
        old.prev = prev
      }
    }
  })
}

/** 美股盘后/夜盘时段用 UsMinute 补扩展时段行情 */
export function ensureStockExtQuotes(fcs: string[]): void {
  const us = (fcs || []).filter((fc) => String(fc).indexOf('us') === 0)
  if (!us.length) return
  const info = F.usEtInfo()
  if (!info || info.state === 'regular' || info.state === 'break' || info.state === 'closed') return
  if (market.stockExtBusy || Date.now() - market.stockExtTs < 4500) return
  market.stockExtBusy = true
  market.stockExtTs = Date.now()
  let left = us.length
  const finishOne = (): void => {
    left--
    if (left > 0) return
    market.stockExtBusy = false
    market.stockExtTs = Date.now()
    if (uiSheetOpenQuote()) renderQuoteHoldingsTick()
  }
  us.forEach((fc, idx) => {
    const vn = 'QEXT_' + ++market.stockExtSeq
    const sc = document.createElement('script')
    let done = false
    const doneOne = (): void => {
      if (done) return
      done = true
      try {
        sc.remove()
      } catch {
        /* ignore */
      }
      finishOne()
    }
    sc.src = 'https://web.ifzq.gtimg.cn/appstock/app/UsMinute/query?_var=' + vn + '&code=' + encodeURIComponent(fc) + '&_=' + Date.now() + '_' + idx
    sc.onload = () => {
      const j = W[vn] as { data?: { pandata?: { last?: string; tag?: string; pct?: string; time?: string } } } | undefined
      const pd = j && j.data && j.data.pandata
      try {
        W[vn] = undefined
      } catch {
        /* ignore */
      }
      const last = pd ? parseFloat(String(pd.last)) : NaN
      if (last > 0 && pd) {
        const st = pd.tag ? '' : info.state
        let tag = F.usExtTagText(pd.tag || '', st)
        if (!tag) tag = F.usExtTagText('', info.state)
        const old: Partial<StockQuote> = market.stockQ[fc] || {}
        const pct = pd.pct !== '' && pd.pct !== undefined ? parseFloat(pd.pct) : NaN
        market.stockQ[fc] = {
          price: last,
          prev: old.prev && old.prev > 0 ? old.prev : 0,
          regPrice: old.regPrice && old.regPrice > 0 ? old.regPrice : 0,
          extPrice: last,
          extPct: Number.isFinite(pct) ? pct : null,
          extTag: tag,
          extTime: pd.time || '',
          extTs: Date.now(),
        }
      }
      doneOne()
    }
    sc.onerror = doneOne
    document.head.appendChild(sc)
    setTimeout(doneOne, 8000)
  })
}

function uiSheetOpenQuote(): boolean {
  return true
}

let holdingsTickCb: (() => void) | null = null

/** 注册重仓行情的 UI 刷新回调（详情/指数抽屉用） */
export function setHoldingsTickCb(cb: () => void): void {
  holdingsTickCb = cb
}

function renderQuoteHoldingsTick(): void {
  holdingsTickCb?.()
}

/** 重仓股涨跌百分比 */
export function stockChgPct(sq: StockQuote | null | undefined): number | null {
  if (!sq) return null
  if (sq.price > 0 && sq.prev > 0) return (sq.price / sq.prev - 1) * 100
  if (sq.price > 0 && sq.extPct !== null && Number.isFinite(sq.extPct)) return sq.extPct
  return null
}

/** LOF 按重仓股实时估算 */
function holdingsLiveDetail(c: string): PremDetail | null {
  const n = market.navs[c]
  const h = market.holds[c]
  if (!n || !(n.n > 0) || !h || !h.stocks || !h.stocks.length) return null
  const g: Record<string, { w: number; wr: number }> = { cn: { w: 0, wr: 0 }, hk: { w: 0, wr: 0 }, us: { w: 0, wr: 0 } }
  for (const s of h.stocks) {
    const q = market.stockQ[s.fc]
    const rp = q ? (q.regPrice > 0 ? q.regPrice : q.price) : 0
    if (q && rp > 0 && q.prev > 0) {
      const r = rp / q.prev - 1
      let mk = s.mkt || F.stockMarketOf(s.fc)
      if (!g[mk]) mk = 'cn'
      g[mk].w += s.w
      g[mk].wr += s.w * r
    }
  }
  const wSum = g.cn.w + g.hk.w + g.us.w
  if (!(wSum > 0)) return null
  const stockRatio = (h.stock > 0 ? h.stock : wSum) / 100
  let basketRet = 0
  let fxUsed = false
  let futUsed = false
  for (const mk of Object.keys(g)) {
    if (!(g[mk].w > 0)) continue
    const localAvg = g[mk].wr / g[mk].w
    let factor = 1 + localAvg
    if (mk === 'us' && !usSpotOpen()) {
      const adj = futAdj(c)
      if (adj !== null && adj !== undefined) {
        factor *= 1 + adj
        futUsed = true
      }
    }
    if (mk === 'hk') {
      const hkFx = estBarFactor(market.estHkFx, n.d)
      if (hkFx !== null && hkFx > 0) {
        factor *= hkFx
        fxUsed = true
      }
    } else if (mk === 'us') {
      let usFx = estBarFactor(market.estFx, estDatePlus1(n.d))
      if (usFx === null || !(usFx > 0)) usFx = estBarFactor(market.estFx, n.d)
      if (usFx !== null && usFx > 0) {
        factor *= usFx
        fxUsed = true
      }
    }
    basketRet += (g[mk].w / wSum) * (factor - 1)
  }
  const navChg = stockRatio * basketRet
  const estNav = n.n * (1 + navChg)
  if (!(estNav > 0)) return null
  const q = market.quotes[c]
  if (!q || !(q.price > 0)) return null
  return { v: q.price / estNav - 1, estNav, estimated: true, holdings: true, hk: g.hk.w > 0, us: g.us.w > 0, fxUsed, futUsed }
}

/** 扫描自选里的 LOF，按需补充重仓与行情 */
export function ensureHoldings(): void {
  const now = Date.now()
  const fcs: Record<string, number> = {}
  for (const c of market.watch) {
    const q = market.quotes[c]
    const n = market.navs[c]
    if (!q || q.iopv > 0 || !n || !(n.n > 0) || !n.d) continue
    if (/债券|货币|纯债|转债|国债/i.test([q.name, n.ft, n.inm].join(' '))) continue
    const h = market.holds[c]
    if (h && h.stocks && h.stocks.length) {
      for (const s of h.stocks) fcs[s.fc] = 1
      const holdAge = h.stock > 0 ? 24 * 3600 * 1000 : 5 * 60 * 1000
      if (!market.holdTs[c] || now - market.holdTs[c] > holdAge) loadFundHoldings(c)
    } else if (!market.holdTs[c] || now - market.holdTs[c] > 5 * 60 * 1000) {
      loadFundHoldings(c)
    }
  }
  ensureStockQuotes(Object.keys(fcs))
}

/** 补全所有 LOF 估算所需的数据（指数 K 线 / 汇率 / 期货 / 重仓） */
export function ensureEstData(): void {
  ensureHoldings()
  ensureWatchFutures()
  if (market.estBusy) return
  const codes: Record<string, number> = {}
  let needUsFx = false
  let needHkFx = false
  for (const c of market.watch) {
    const q = market.quotes[c]
    const n = market.navs[c]
    if (!q || q.iopv > 0 || !n || !(n.n > 0) || !n.d) continue
    const mm = mktType(c)
    const legs = estIndexLegs(c)
    if (legs) {
      for (const leg of legs) codes[leg.code] = 1
      if (mm === 'us') needUsFx = true
      if (mm === 'hk') needHkFx = true
    }
    const h = market.holds[c]
    if (h && h.stocks) {
      for (const s of h.stocks) {
        const hfc = s.fc || ''
        if (hfc.indexOf('us') === 0) needUsFx = true
        if (hfc.indexOf('hk') === 0) needHkFx = true
      }
    }
  }
  if (needUsFx) codes[market.estFx] = 1
  if (needHkFx) codes[market.estHkFx] = 1
  const now = Date.now()
  const list = Object.keys(codes).filter((code) => !market.estTs[code] || now - market.estTs[code] > 60000)
  if (!list.length) return
  market.estBusy = true
  let left = list.length
  for (const code of list) {
    fetchEstBars(code, () => {
      left--
      if (left <= 0) market.estBusy = false
    })
  }
}

// ================================================================ 三个实时溢价口径

/** 指数型 LOF 估算净值 */
function indexLiveDetail(c: string): PremDetail | null {
  const q = market.quotes[c]
  const n = market.navs[c]
  const legs = estIndexLegs(c)
  if (!legs || !legs.length || !q || !n) return null
  let factor = 0
  for (const leg of legs) {
    const f = estBarFactor(leg.code, n.d)
    if (f === null) return null
    factor += leg.w * f
  }
  if (!(factor > 0)) return null
  const m = mktType(c)
  let fxUsed = false
  let futUsed = false
  let closeOnly = false
  if (m === 'us') {
    let fx = estBarFactor(market.estFx, estDatePlus1(n.d))
    if (fx === null || !(fx > 0)) fx = estBarFactor(market.estFx, n.d)
    if (fx !== null && fx > 0) {
      factor *= fx
      fxUsed = true
    }
    if (!usSpotOpen()) {
      const adj = futAdj(c)
      if (adj !== null && adj !== undefined) {
        factor *= 1 + adj
        futUsed = true
      } else closeOnly = true
    }
  } else if (m === 'hk') {
    const hkFx = estBarFactor(market.estHkFx, n.d)
    if (hkFx !== null && hkFx > 0) {
      factor *= hkFx
      fxUsed = true
    }
  }
  const estNav = n.n * factor
  if (!(estNav > 0)) return null
  return { v: q.price / estNav - 1, estNav, estimated: true, mode: 'index', fxUsed, futUsed, closeOnly }
}

/** A/H 股 LOF 重仓行情缺失时用最新净值兜底 */
function navProxyDetail(c: string): PremDetail | null {
  const q = market.quotes[c]
  const n = market.navs[c]
  if (!q || !(q.price > 0) || !n || !(n.n > 0)) return null
  const m = mktType(c)
  const h = market.holds[c]
  const hasCnHkHold = !!(h && h.stocks && h.stocks.some((s) => (s.fc || '').indexOf('hk') === 0 || (s.fc || '').indexOf('us') !== 0))
  if (m !== 'cn' && m !== 'hk' && !hasCnHkHold) return null
  const txt = [q.name, n.ft, n.inm, n.bm].join(' ')
  const cashLike = /债券|货币|纯债|转债|国债|同业存单/i.test(txt)
  if (!cashLike) {
    if (market.holdBusy[c]) return null
    if (h && h.stocks && h.stocks.length) {
      const hasQuote = h.stocks.some((s) => !!market.stockQ[s.fc])
      if (!hasQuote && (!market.stockTs || market.stockBusy || Date.now() - market.stockTs < 15000)) return null
    } else if (!market.holdTs[c] || Date.now() - market.holdTs[c] < 15000) {
      return null
    }
  }
  return { v: q.price / n.n - 1, estNav: n.n, estimated: true, mode: 'nav', navFallback: true }
}

function lofCommodityDetail(c: string): PremDetail | null {
  const q = market.quotes[c]
  const n = market.navs[c]
  if (!q || !(q.price > 0) || q.iopv > 0 || !n || !(n.n > 0) || !n.d) return null
  const txt = [q.name, n.ft, n.inm, n.ic, n.bm].join(' ')
  if (!/QDII-商品|商品|期货|黄金|白银|贵金属|原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|豆粕/i.test(txt)) return null
  const basket = commodityBasketFor(c, txt)
  if (!basket) return null
  const refD = market.fut15d[basket[0][0]] || ''
  const use15 = !!(refD && refD === n.d)
  const r = futBasketVal(basket, use15)
  if (r === null) return null
  const estNav = n.n * (1 + r)
  if (!(estNav > 0)) return null
  return { v: q.price / estNav - 1, estNav, estimated: true, mode: 'future', futUsed: true, commodity: true }
}

function lofLiveDetail(c: string): PremDetail | null {
  const q = market.quotes[c]
  const n = market.navs[c]
  if (!q || !(q.price > 0) || q.iopv > 0 || !n || !(n.n > 0) || !n.d) return null
  return lofCommodityDetail(c) || indexLiveDetail(c) || holdingsLiveDetail(c) || navProxyDetail(c)
}

/** 实时溢价率明细（ETF 用 IOPV+期货修正；LOF 用估算净值） */
export function livePDetail(c: string): PremDetail | null {
  const q = market.quotes[c]
  if (!q || !(q.price > 0)) return null
  if (q.iopv > 0) {
    let base = q.iopv
    const m = mktType(c)
    if (m === 'us') {
      const adj = futAdj(c)
      if (adj !== null && adj !== undefined) base *= 1 + adj
    }
    return { v: q.price / base - 1 }
  }
  return lofLiveDetail(c)
}

/** 实时溢价率（小数，无数据 null） */
export function liveP(c: string): number | null {
  const d = livePDetail(c)
  return d ? d.v : null
}

/** IOPV 溢价率（LOF 用最新净值） */
export function premBase(c: string, q: QuoteT | undefined): number | null {
  if (!q) return null
  if (q.prem !== null && q.prem !== undefined) return q.prem
  const n = market.navs[c]
  const nav = n ? n.n : 0
  if (!(nav > 0) || !(q.price > 0)) return null
  return q.price / nav - 1
}

/** 场内排行估算的指数加权（与 futAdj 类似，供排行即时溢价使用） */
export function futBasketForText(basket: Basket): number | null {
  return futBasketVal(basket)
}

/** 给场内排行使用的通用期货篮子 */
export function futBasketValDefault(basket: Basket): number | null {
  return futBasketVal(basket)
}

/** 保留：按上行情的公用篮子 */
export function getOilBasket(): Basket {
  return OIL_FUT_BASKET
}

/** 保留：计算指数区间统计（需要 window._ndx 指数序列，缺失时返回 null） */
export function calcStat(list: { d: string; v: number }[]): { ret: number; te: number } | null {
  const arr = (W as { _ndx?: { d: string; c: string | number }[] })._ndx
  if (!arr || !arr.length) return null
  const im: Record<string, number> = {}
  for (const a of arr) im[a.d] = parseFloat(String(a.c))
  const pts = list.filter((x) => im[x.d] != null)
  const n = pts.length
  if (n < 80) return null
  const m0 = list.length
  const ret = (list[m0 - 1].v / list[m0 - Math.min(243, m0)].v - 1) * 100
  const w = Math.min(243, n)
  const seg = pts.slice(n - w)
  const a: number[] = []
  for (let j = 1; j < seg.length; j++) {
    a.push(seg[j].v / seg[j - 1].v - 1 - (im[seg[j].d] / im[seg[j - 1].d] - 1))
  }
  let m = 0
  for (const v of a) m += v
  m /= a.length
  let v = 0
  for (const x of a) v += (x - m) * (x - m)
  v = Math.sqrt(v / (a.length - 1))
  return { ret, te: v * Math.sqrt(242) * 100 }
}

/** 保留：OTC 引用（避免未使用告警） */
void OTC
