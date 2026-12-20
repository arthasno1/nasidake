import { IX_HOLD_CODE, IXC } from '@/data'
import { addJsonp, addScript, loadScript, qHttpJson } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { HistPoint, HoldData, HoldStock, NewsItem, StockMarket } from '@/types/market'

import { market, ui } from './state'

const W = window as unknown as Record<string, unknown>

// ================================================================ 历史溢价序列（近半年）

/** 读取/拉取某基金近半年日终溢价率序列（净值 + 不复权收盘） */
export function loadSeries(code: string, cb: (pts: HistPoint[] | null) => void): void {
  if (market.histCache[code]) {
    cb(market.histCache[code])
    return
  }
  if (market.seriesLoading[code]) {
    market.seriesLoading[code].push(cb)
    return
  }
  market.seriesLoading[code] = [cb]
  const fc = F.fullcode(code)
  const done = (pts: HistPoint[] | null): void => {
    if (pts) market.histCache[code] = pts
    const cbs = market.seriesLoading[code] || []
    delete market.seriesLoading[code]
    for (const f of cbs) f(pts)
  }
  loadScript('https://fund.eastmoney.com/pingzhongdata/' + code + '.js', (ok) => {
    if (!ok) {
      done(null)
      return
    }
    const trend = W.Data_netWorthTrend as { x: number; y: number }[] | undefined
    const arr = (ok && trend) || []
    if (!arr.length) return done(null)
    const navMap: Record<string, number> = {}
    for (const r of arr) if (r && r.x) navMap[F.bjDate(r.x)] = r.y
    const navDates = Object.keys(navMap).sort()
    const vname = 'hk' + code
    loadScript('https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param=' + fc + ',day,,,260&_var=' + vname, (ok2) => {
      const j = W[vname] as { data?: Record<string, { day?: string[][] }> } | undefined
      if (!ok2 || !j || !j.data || !j.data[fc]) return done(null)
      const rows = j.data[fc].day || []
      let pts: HistPoint[] = []
      for (const k of rows) {
        const d = k[0]
        const c2 = parseFloat(k[2])
        let nav = 0
        for (let nd = navDates.length - 1; nd >= 0; nd--) {
          if (navDates[nd] < d) {
            nav = navMap[navDates[nd]]
            break
          }
        }
        if (nav > 0 && c2 > 0) pts.push({ d, v: c2 / nav - 1, c: c2, nav })
      }
      if (pts.length > 120) pts = pts.slice(-120)
      done(pts.length ? pts : null)
    })
  })
}

/** 当前基金的最新实时溢价（详情页「最新」数值） */
export function livePremOfQuote(code: string): number | null {
  const q = market.quotes[code]
  if (!q) return null
  // 复用溢价模块的实时口径（延迟 import 避免循环依赖）
  const d = livePOf(code)
  return d
}

let livePFn: ((c: string) => number | null) | null = null

/** 注入实时溢价函数（premium 模块注册） */
export function setLivePFn(fn: (c: string) => number | null): void {
  livePFn = fn
}

function livePOf(code: string): number | null {
  return livePFn ? livePFn(code) : null
}

// ================================================================ 基金行情详情（qsheet）

/** 打开基金行情详情：历史溢价 + 重仓股 */
export function openQuote(code: string): void {
  if (!code) return
  market.quoteFocus = {
    code,
    inWatch: market.watch.indexOf(code) >= 0,
    holdings: market.qHold[code] || null,
    histPts: [],
    histState: 'loading',
  }
  ui.sheet = 'q'
  loadQuoteHist(code)
  loadQuoteHoldings(code)
}

/** 关闭基金行情详情 */
export function closeQuote(): void {
  market.quoteFocus = null
  ui.sheet = ''
}

/** 加载详情页的近半年历史溢价 */
export function loadQuoteHist(code: string): void {
  if (!market.quoteFocus || market.quoteFocus.code !== code) return
  if (market.histCache[code]) {
    market.quoteFocus.histPts = market.histCache[code]
    market.quoteFocus.histState = 'ok'
    return
  }
  market.quoteFocus.histPts = []
  market.quoteFocus.histState = 'loading'
  loadSeries(code, (pts) => {
    if (!market.quoteFocus || market.quoteFocus.code !== code) return
    if (pts) {
      market.quoteFocus.histPts = pts
      market.quoteFocus.histState = 'ok'
    } else {
      market.quoteFocus.histState = 'empty'
    }
  })
}

interface PosResp {
  Datas?: { fundStocks?: { GPDM?: string; GPJC?: string; JZBL?: string; TEXCH?: string; NEWTEXCH?: string; NEWEXCH?: string }[]; Expansion?: string }
  Expansion?: string
}

/** 解析东财重仓股接口响应 */
export function parseHoldingsResp(j: PosResp | null, limit = 10): HoldData {
  const list = (j && j.Datas && j.Datas.fundStocks) || []
  const stocks: HoldStock[] = list
    .map((s) => {
      const fc = F.stockFullCode(s.GPDM || '', s.TEXCH, s.NEWTEXCH || s.NEWEXCH)
      return { code: s.GPDM || '', name: s.GPJC || '', w: parseFloat(s.JZBL || '') || 0, fc, mkt: F.stockMarketOf(fc) as StockMarket }
    })
    .filter((s) => s.name)
    .slice(0, limit)
  const period = (j && (j.Expansion || (j.Datas && j.Datas.Expansion))) || ''
  return { stocks, stock: 0, period }
}

/** 加载详情页十大重仓股 */
export function loadQuoteHoldings(code: string): void {
  if (market.qHold[code]) {
    if (market.quoteFocus && market.quoteFocus.code === code) market.quoteFocus.holdings = market.qHold[code]
    return
  }
  const url = 'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNInverstPosition?FCODE=' + code + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now()
  qHttpJson<PosResp>(url, (j) => {
    if (!market.quoteFocus || market.quoteFocus.code !== code) return
    const data = parseHoldingsResp(j, 10)
    market.qHold[code] = data
    market.quoteFocus.holdings = data
    if (data.stocks.length) ensureStockQuotesLocal(data.stocks.map((s) => s.fc))
  })
}

let stockQuotesFn: ((fcs: string[]) => void) | null = null
let stockExtFn: ((fcs: string[]) => void) | null = null

/** 注入重仓股行情加载函数（premium 模块注册，避免循环引用） */
export function setStockQuoteFns(quotes: (fcs: string[]) => void, ext: (fcs: string[]) => void): void {
  stockQuotesFn = quotes
  stockExtFn = ext
}

function ensureStockQuotesLocal(fcs: string[]): void {
  stockQuotesFn?.(fcs)
  stockExtFn?.(fcs)
}

// ================================================================ 指数分时抽屉（ixsheet）

interface IndexSheetCfg {
  name: string
  kw: string
  spot: { code: string; label: string }
  fut: { sym: string; label: string }
}

let ixTimer: ReturnType<typeof setInterval> | null = null
let ixSeq = 0
let ixCall = 0
let ixNSeq = 0

function cfgOf(kind: 'ndx' | 'sp' | 'dji'): IndexSheetCfg {
  return IXC[kind] as unknown as IndexSheetCfg
}

/** 打开指数分时抽屉（指数 + 期货双行 + 重仓 + 资讯） */
export function openIdx(kind: 'ndx' | 'sp' | 'dji'): void {
  if (!IXC[kind]) return
  ui.ixKind = kind
  ixSeq++
  const cfg = cfgOf(kind)
  ui.sheet = 'idx'
  market.ixSpot = { a: { last: null, pct: null }, b: { last: null, pct: null } }
  market.ixNote = '数据：腾讯美股实时行情 / 新浪期货实时行情'
  market.ixFutSym = ''
  market.holdData = null
  loadIxHoldings()
  ixReload()
  loadIdxNews(cfg.kw)
  if (ixTimer) clearInterval(ixTimer)
  ixTimer = setInterval(() => {
    if (ui.sheet === 'idx' && ui.ixKind) ixReload()
  }, 5000)
}

/** 关闭指数分时抽屉 */
export function closeIdx(): void {
  ui.ixKind = null
  ixSeq++
  if (ixTimer) clearInterval(ixTimer)
  ixTimer = null
  ui.ixNewsOpen = false
  if (ui.sheet === 'idx') ui.sheet = ''
}

/** 打开/关闭「相关资讯」 */
export function openIxNews(): void {
  if (!ui.ixKind) return
  ui.ixNewsOpen = true
}

export function closeIxNews(): void {
  ui.ixNewsOpen = false
}

function ixReload(): void {
  if (!ui.ixKind) return
  const cfg = cfgOf(ui.ixKind)
  loadIdxSpot(cfg, 'a')
  loadIdxFut(cfg, 'b', false)
}

interface UsMinuteRes {
  data?: Record<string, { qt?: Record<string, string[]> }>
}

function loadIdxSpot(cfg: IndexSheetCfg, slot: 'a'): void {
  const gen = ixSeq
  const vn = '__ixq' + ++ixCall + slot
  const code = cfg.spot.code
  const url = 'https://web.ifzq.gtimg.cn/appstock/app/usMinute/query?_var=' + vn + '&code=' + code + '&r=' + Math.random().toFixed(6)
  addScript(url, vn, (res) => {
    if (gen !== ixSeq || !ui.ixKind) return
    const r = res as UsMinuteRes | undefined
    const node = r && r.data && r.data[code]
    const q = node && node.qt && node.qt[code]
    if (!q || !q.length) return
    const last = parseFloat(q[3])
    const prev = parseFloat(q[4])
    const pct = Number.isFinite(last) && Number.isFinite(prev) && prev ? (last / prev - 1) * 100 : null
    market.ixSpot[slot] = { last: Number.isFinite(last) ? last : null, pct }
  })
}

interface FutMinRes {
  minLine_1d?: [string, string][]
}

function loadIdxFut(cfg: IndexSheetCfg, slot: 'b', isAlt: boolean): void {
  const gen = ixSeq
  const vn = '__ixf' + ++ixCall + slot
  const sym = cfg.fut.sym
  void isAlt
  const url = 'https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20' + vn + '=/GlobalFuturesService.getGlobalFuturesMinLine?symbol=' + sym + '&_=' + Math.random().toFixed(6)
  addScript(url, vn, (res) => {
    if (gen !== ixSeq || !ui.ixKind) return
    const arr = (res as FutMinRes | undefined)?.minLine_1d
    if (!arr || !arr.length) return
    const prev = parseFloat(arr[0][1])
    const last = parseFloat(arr[arr.length - 1][1])
    const pct = Number.isFinite(last) && Number.isFinite(prev) && prev ? (last / prev - 1) * 100 : null
    market.ixFutSym = sym
    market.ixSpot.b = { last: Number.isFinite(last) ? last : null, pct }
    market.ixNote = '数据：腾讯美股实时行情 / 新浪 ' + sym + ' 期货实时行情'
  })
}

/** 加载指数抽屉的十大重仓（取对应 ETF 的重仓股） */
export function loadIxHoldings(): void {
  const k = ui.ixKind
  if (!k) return
  const fundCode = (IX_HOLD_CODE as Record<string, string>)[k]
  if (!fundCode) return
  if (market.ixHold[k]) {
    market.holdData = market.ixHold[k]
    ensureStockQuotesLocal(market.ixHold[k].stocks.map((s) => s.fc))
    return
  }
  const url = 'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNInverstPosition?FCODE=' + fundCode + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now()
  qHttpJson<PosResp>(url, (j) => {
    if (ui.ixKind !== k) return
    const data = parseHoldingsResp(j, 10)
    if (data.stocks.length) {
      market.ixHold[k] = data
      market.holdData = data
      ensureStockQuotesLocal(data.stocks.map((s) => s.fc))
    }
  })
}

interface NewsResp {
  result?: { cmsArticleWebOld?: { title?: string; url?: string; date?: string; mediaName?: string }[] }
}

/** 加载指数相关资讯（东财搜索 JSONP，6 条） */
export function loadIdxNews(kw: string): void {
  const gen = ++ixNSeq
  market.ixNews = []
  market.ixNewsLoading = true
  const param = {
    uid: '',
    keyword: kw,
    type: ['cmsArticleWebOld'],
    client: 'web',
    clientType: 'web',
    clientVersion: 'curr',
    param: { cmsArticleWebOld: { searchScope: 'default', sort: 'time', pageIndex: 1, pageSize: 6 } },
  }
  const vn = 'emnews' + ++ixCall
  const url = 'https://search-api-web.eastmoney.com/search/jsonp?cb=' + vn + '&param=' + encodeURIComponent(JSON.stringify(param))
  addJsonp<NewsResp>(url, vn, (res) => {
    if (gen !== ixNSeq || !ui.ixKind) return
    market.ixNewsLoading = false
    const arr = res && res.result && res.result.cmsArticleWebOld
    if (!arr || !arr.length) {
      market.ixNews = []
      return
    }
    const out: NewsItem[] = []
    for (const a of arr) {
      const title = String(a.title || '').replace(/<[^>]+>/g, '')
      const link = F.safeHttpUrl(a.url || '')
      if (!title || !link) continue
      out.push({ title, url: link, date: String(a.date || ''), mediaName: a.mediaName ? String(a.mediaName).replace(/<[^>]+>/g, '') : '' })
    }
    market.ixNews = out
  })
}
