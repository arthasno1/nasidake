import { RKF, RKKEY, RKLOF_DELIST_SET, RKPASSIVE_SET, RKQKEY, RKQTTL, RKTTL, RKTYPEKEY, RK10KEY, RKDISP } from '@/data'
import { loadScript } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { Quote, RankRow } from '@/types/market'

import { openQuote } from './history'
import { commodityWeightMap, futBasketVal, loadFutSymbol, loadFutures, type Basket } from './premium'
import { market, ui } from './state'

const W = window as unknown as Record<string, unknown>

interface RankApiRow {
  FCODE?: string
  SHORTNAME?: string
  ISLISTTRADE?: string
  LJJZ?: string
  [key: string]: unknown
}

interface RankApiResp {
  Datas?: RankApiRow[]
  TotalCount?: string | number
}

/** 排行展示名 */
export function rkDisp(r: RankRow): string {
  return RKDISP[r.c] || r.n
}

function rkPassiveOk(r: RankRow): boolean {
  if (!r || RKLOF_DELIST_SET[r.c] || /主动/.test(r.n)) return false
  if (market.rank.typeMap) return !!market.rank.typeMap[r.c]
  return !!RKPASSIVE_SET[r.c]
}

function rkApplyPassive(rows: RankRow[]): RankRow[] {
  return rows.filter((r) => rkPassiveOk(r))
}

function rkRefilter(): void {
  if (!market.rank.all) return
  market.rank.rows = rkApplyPassive(market.rank.all)
  market.rank.shown = Math.max(market.rank.shown || 120, 120)
  if (ui.sheet === 'rank') {
    rkEnsureTen()
  }
}

interface FundTypeItem {
  d?: string
  m?: string
}

/** 每日同步东财基金类型表（识别指数型基金补充进白名单） */
function rkTypeSync(): void {
  try {
    const o = JSON.parse(localStorage.getItem(RKTYPEKEY) || '0') as FundTypeItem | null
    if (o && o.d === F.todayStr() && o.m) {
      market.rank.typeMap = o.m as unknown as Record<string, number>
      rkRefilter()
      return
    }
  } catch {
    /* ignore */
  }
  loadScript('https://fund.eastmoney.com/js/fundcode_search.js?_=' + Date.now(), (ok) => {
    if (!ok) return
    const arr = W.r as unknown[][] | undefined
    if (!arr || !arr.length) return
    const m: Record<string, number> = {}
    for (const a of arr) {
      if (!a || !a[0]) continue
      const tp = String(a[3] || '')
      if (tp.indexOf('指数型') === 0) m[String(a[0])] = 1
    }
    try {
      W.r = null
    } catch {
      /* ignore */
    }
    if (!Object.keys(m).length) return
    market.rank.typeMap = m
    try {
      localStorage.setItem(RKTYPEKEY, JSON.stringify({ d: F.todayStr(), m }))
    } catch {
      /* ignore */
    }
    rkRefilter()
  })
}

function rkUrl(ft: number, pi: number): string {
  return (
    'https://fundmobapi.eastmoney.com/FundMNewApi/fundMNRank?FundType=' +
    ft +
    '&SortColumn=SYL_1N&Sort=desc&pageIndex=' +
    pi +
    '&pageSize=30&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
    Date.now() +
    Math.random().toString(36).slice(2, 6)
  )
}

function rkGet(ft: number, pi: number): Promise<RankApiResp> {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest()
    x.open('GET', rkUrl(ft, pi), true)
    x.timeout = 15000
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) {
        try {
          res(JSON.parse(x.responseText) as RankApiResp)
        } catch (e) {
          rej(e)
        }
      } else rej(new Error('http' + x.status))
    }
    x.onerror = () => rej(new Error('net'))
    x.ontimeout = () => rej(new Error('timeout'))
    try {
      x.send()
    } catch (e) {
      rej(e)
    }
  })
}

function rkGetRetry(ft: number, pi: number): Promise<RankApiResp> {
  return rkGet(ft, pi).catch(
    () =>
      new Promise<void>((r) => setTimeout(r, 300)).then(() => rkGet(ft, pi)) as Promise<RankApiResp>,
  )
}

function rkAdd(j: RankApiResp | null, type: string, rows: RankRow[], seen: Record<string, number>): void {
  const ds = (j && j.Datas) || []
  for (const r of ds) {
    if (!r || !r.FCODE) continue
    const c = String(r.FCODE).replace(/\D/g, '')
    if (!c || seen[c]) continue
    if (String(r.ISLISTTRADE) === '0') continue
    seen[c] = 1
    const nm = String(r.SHORTNAME || c)
    const tp = type === 'auto' ? (/LOF/i.test(nm) ? 'LOF' : 'ETF') : type
    const o: RankRow = { c, n: nm, t: tp, lj: F.rkNum(r.LJJZ), v: {} }
    for (const f of RKF) o.v[f] = F.rkNum(r['SYL_' + f])
    rows.push(o)
  }
}

function rkPool<T>(tasks: T[], limit: number, worker: (t: T) => Promise<void>, onTick?: (done: number, total: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let i = 0
    let act = 0
    let done = 0
    if (!tasks.length) {
      resolve()
      return
    }
    const step = (): void => {
      if (done >= tasks.length && act === 0) {
        resolve()
        return
      }
      while (act < limit && i < tasks.length) {
        act++
        worker(tasks[i++])
          .catch(() => undefined)
          .then(() => {
            act--
            done++
            if (onTick) onTick(done, tasks.length)
            step()
          })
      }
    }
    step()
  })
}

function rkCacheGet(): { ts: number; d: unknown[][] } | null {
  try {
    const raw = localStorage.getItem(RKKEY)
    if (!raw) return null
    const o = JSON.parse(raw) as { ts?: number; d?: unknown[][] }
    if (!o || !o.d || !o.d.length) return null
    if (Date.now() - (o.ts || 0) > RKTTL) return null
    return { ts: o.ts || 0, d: o.d }
  } catch {
    return null
  }
}

function rkCacheSet(rows: RankRow[]): void {
  try {
    const d = rows.map((r) => {
      const a: (string | number | null)[] = [r.c, r.n, r.t]
      for (const f of RKF) a.push(r.v[f])
      a.push(r.lj == null ? null : r.lj)
      return a
    })
    localStorage.setItem(RKKEY, JSON.stringify({ ts: Date.now(), d }))
  } catch {
    /* ignore */
  }
}

function rkFromCache(o: { ts: number; d: unknown[][] }): RankRow[] {
  const rows: RankRow[] = []
  for (const a of o.d) {
    if (!a || !a[0]) continue
    const r: RankRow = { c: String(a[0]), n: String(a[1]), t: String(a[2]), lj: a[13] == null ? null : Number(a[13]), v: {} }
    for (let f = 0; f < RKF.length; f++) r.v[RKF[f]] = a[3 + f] == null ? null : Number(a[3 + f])
    rows.push(r)
  }
  return rows
}

/** 拉取全市场 ETF + LOF 排行数据 */
export function rkLoad(): void {
  if (market.rank.loading) return
  market.rank.loading = true
  market.rank.err = ''
  market.rank.sub = '正在拉取全市场 ETF 与 LOF 数据…'
  const rows: RankRow[] = []
  const seen: Record<string, number> = {}
  const groups: { ft: number; type: string }[] = [
    { ft: 3, type: 'ETF' },
    { ft: 4, type: 'LOF' },
    { ft: 6, type: 'auto' },
  ]
  Promise.all(groups.map((g) => rkGetRetry(g.ft, 1).then((j) => ({ g, j }), () => ({ g, j: null as RankApiResp | null }))))
    .then((first) => {
      const tasks: { g: { ft: number; type: string }; pi: number }[] = []
      let ok = 0
      first.forEach((o) => {
        if (!o.j || !o.j.Datas || !o.j.Datas.length) return
        ok++
        rkAdd(o.j, o.g.type, rows, seen)
        const total = parseInt(String(o.j.TotalCount || '0'), 10) || 0
        const pages = Math.ceil(total / 30)
        for (let p = 2; p <= pages; p++) tasks.push({ g: o.g, pi: p })
      })
      if (!ok) throw new Error('empty')
      const totalTasks = tasks.length
      return rkPool(
        tasks,
        5,
        (t) =>
          rkGetRetry(t.g.ft, t.pi).then((j) => {
            rkAdd(j, t.g.type, rows, seen)
          }),
        (done) => {
          if (done % 9 === 0 || done === totalTasks) market.rank.sub = '正在拉取全市场 ETF 与 LOF 数据… ' + done + '/' + totalTasks
        },
      )
    })
    .then(() => {
      market.rank.all = rows
      market.rank.ts = Date.now()
      market.rank.loading = false
      market.rank.shown = 120
      market.rank.rows = rkApplyPassive(rows)
      rkCacheSet(market.rank.rows)
      rkEnsureQ(false)
      rkEnsureTen()
      rkTypeSync()
    })
    .catch(() => {
      market.rank.loading = false
      market.rank.err = '数据拉取失败，请检查网络后重试'
    })
}

// ---------------------------------------------------------------- 排行实时行情

function rkLoadQCache(): boolean {
  try {
    const o = JSON.parse(localStorage.getItem(RKQKEY) || '0') as { d?: Record<string, [string, number | null, number | null, number, number | null]>; ts?: number } | null
    if (o && o.d && Date.now() - (o.ts || 0) < RKQTTL) {
      market.rank.q = o.d
      market.rank.qts = o.ts || 0
      return true
    }
  } catch {
    /* ignore */
  }
  return false
}

function rkSaveQCache(): void {
  try {
    localStorage.setItem(RKQKEY, JSON.stringify({ ts: market.rank.qts, d: market.rank.q }))
  } catch {
    /* ignore */
  }
}

function rkQParse(fc: string): void {
  const raw = W['v_' + fc]
  if (typeof raw !== 'string' || raw.length < 60) return
  const f = raw.split('~')
  const px = f[3] || ''
  let chg: number | null = parseFloat(f[32])
  if (!Number.isFinite(chg)) chg = null
  const vol = parseFloat(f[36]) || 0
  const lb = parseFloat(f[49]) || 0
  const avgp = parseFloat(f[51]) || parseFloat(f[3]) || 0
  let avg: number | null = null
  if (vol > 0 && lb > 0 && avgp > 0) avg = (vol / lb) * 100 * avgp
  const iopv = parseFloat(f[78]) || 0
  const vend = parseFloat(f[77])
  market.rank.q[fc.replace(/\D/g, '')] = [px, chg, avg, iopv, Number.isFinite(vend) ? vend : null]
}

/** 批量拉取排行里的实时行情（腾讯，200 只一组，并发 2 组，失败重试 2 次） */
export function rkQFetch(): void {
  if (market.rank.qloading || !market.rank.rows) return
  market.rank.qloading = 1
  const codes = market.rank.rows.map((r) => r.c)
  const groups: string[][] = []
  for (let i = 0; i < codes.length; i += 200) groups.push(codes.slice(i, i + 200).map(F.rkTencent))
  const total = groups.length
  let pending = total
  let anyOk = false
  let allOk = true
  const loadGroup = (g: string[], tries: number, cb: (ok: boolean) => void): void => {
    const sc = document.createElement('script')
    let done = false
    const fin = (ok: boolean): void => {
      if (done) return
      done = true
      try {
        sc.remove()
      } catch {
        /* ignore */
      }
      let got = 0
      if (ok) {
        for (const k of g) {
          rkQParse(k)
          if (W['v_' + k] && typeof W['v_' + k] === 'string') got++
        }
      }
      if ((!ok || got === 0) && tries > 0) {
        setTimeout(() => loadGroup(g, tries - 1, cb), 600)
        return
      }
      cb(ok && got > 0)
    }
    sc.src = 'https://qt.gtimg.cn/q=' + g.join(',') + '&_=' + Date.now() + Math.floor(Math.random() * 1000)
    sc.onload = () => fin(true)
    sc.onerror = () => fin(false)
    setTimeout(() => fin(false), 9000)
    document.head.appendChild(sc)
  }
  const finish = (): void => {
    market.rank.qloading = 0
    if (anyOk) {
      market.rank.qts = Date.now()
      rkSaveQCache()
    } else market.rank.qpending = Date.now()
    if (!allOk && anyOk) {
      setTimeout(() => {
        if (ui.sheet === 'rank' && market.rank.rows && !market.rank.qloading) rkEnsureQ(true)
      }, 2500)
    }
  }
  let next = 0
  let active = 0
  const pump = (): void => {
    while (active < 2 && next < total) {
      active++
      const g = groups[next++]
      loadGroup(g, 2, (ok) => {
        active--
        pending--
        if (ok) anyOk = true
        else allOk = false
        if (pending <= 0) finish()
        else pump()
      })
    }
  }
  pump()
}

function rkEnsureQ(force: boolean): void {
  if (force) market.rank.qloading = 0
  if (!market.rank.qts) rkLoadQCache()
  let stale = !market.rank.qts || Date.now() - market.rank.qts > RKQTTL
  if (!stale && market.rank.rows) {
    for (const r of market.rank.rows) {
      if (!market.rank.q[r.c]) {
        stale = true
        break
      }
    }
  }
  if (stale) rkQFetch()
}

// ---------------------------------------------------------------- 近 10 年（累计净值现算）

function rkTenyTarget(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 10)
  return F.rkDateStr(d)
}

function rkSaveTen(): void {
  try {
    localStorage.setItem(RK10KEY, JSON.stringify({ d: F.todayStr(), m: market.rank.ten }))
  } catch {
    /* ignore */
  }
}

function rkLoadTenCache(): boolean {
  try {
    const o = JSON.parse(localStorage.getItem(RK10KEY) || '0') as { d?: string; m?: Record<string, number | null> } | null
    if (o && o.d === F.todayStr() && o.m) {
      market.rank.ten = o.m
      return true
    }
  } catch {
    /* ignore */
  }
  return false
}

interface HisNetRow {
  FSRQ: string
  LJJZ: string
}

function rkHis(code: string, page: number, size: number, cb: (rows: HisNetRow[] | null) => void): void {
  const url = 'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNHisNetList?FCODE=' + code + '&pageIndex=' + page + '&pageSize=' + size + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now()
  let done = false
  const fin = (r: HisNetRow[] | null): void => {
    if (done) return
    done = true
    cb(r)
  }
  try {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', url, true)
    xhr.timeout = 9000
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const o = JSON.parse(xhr.responseText) as { Datas?: HisNetRow[] }
          fin(o && o.Datas ? o.Datas : null)
        } catch {
          fin(null)
        }
      } else fin(null)
    }
    xhr.onerror = () => fin(null)
    xhr.ontimeout = () => fin(null)
    xhr.send()
  } catch {
    fin(null)
  }
}

function rkTenyOne(row: RankRow, cb: (v: number | null) => void): void {
  const tgt = rkTenyTarget()
  const lj = row.lj
  if (!(lj && lj > 0)) {
    cb(null)
    return
  }
  const pick = (arr: HisNetRow[]): HisNetRow | null => {
    for (const r of arr) if (r.FSRQ <= tgt) return r
    return null
  }
  const use = (hit: HisNetRow): void => {
    const bv = parseFloat(hit.LJJZ)
    if (bv > 0) cb(lj / bv - 1)
    else cb(null)
  }
  const older = (pi: number): void => {
    if (pi > 22) {
      cb(null)
      return
    }
    rkHis(row.c, pi, 200, (a) => {
      if (!a || !a.length) {
        cb(null)
        return
      }
      const h = pick(a)
      if (h) use(h)
      else older(pi + 1)
    })
  }
  rkHis(row.c, 13, 200, (a) => {
    if (!a || !a.length) {
      rkHis(row.c, 12, 200, (b) => {
        if (!b || !b.length) {
          cb(null)
          return
        }
        const h = pick(b)
        if (h) use(h)
        else cb(null)
      })
      return
    }
    const hit = pick(a)
    if (hit) {
      if (hit === a[0] && hit.FSRQ < tgt) {
        rkHis(row.c, 12, 200, (b) => {
          const h2 = b ? pick(b) : null
          use(h2 || hit)
        })
        return
      }
      use(hit)
      return
    }
    older(14)
  })
}

/** 批量计算排行的近 10 年收益（累计净值，并发 4） */
function rkTenyStart(): void {
  if (market.rank.tloading || !market.rank.rows) return
  const todo: RankRow[] = []
  for (const r of market.rank.rows) {
    if (r.v['5N'] != null && market.rank.ten[r.c] === undefined) todo.push(r)
  }
  if (!todo.length) {
    market.rank.tloading = false
    market.rank.tprog = null
    return
  }
  market.rank.tloading = true
  market.rank.tprog = [0, todo.length]
  let idx = 0
  let run = 0
  let done = 0
  const LIMIT = 4
  const tick = (): void => {
    while (run < LIMIT && idx < todo.length) {
      run++
      const row = todo[idx++]
      rkTenyOne(row, (v) => {
        run--
        done++
        market.rank.ten[row.c] = v == null ? null : v
        market.rank.tprog = [done, todo.length]
        if (done % 8 === 0 || done === todo.length) rkSaveTen()
        if (done >= todo.length) {
          market.rank.tloading = false
          market.rank.tprog = null
          rkSaveTen()
          return
        }
        tick()
      })
    }
  }
  tick()
}

function rkEnsureTen(): void {
  if (!market.rank.rows) return
  if (!Object.keys(market.rank.ten).length) rkLoadTenCache()
  rkTenyStart()
}

// ---------------------------------------------------------------- 排序 / 取值

function rkIsUsMarket(r: RankRow): boolean {
  const t = rkDisp(r) + ' ' + (r.n || '')
  if (/中国|A股|港股|香港|沪港深|恒生|中证|国证|上证|深证|创业板|科创/i.test(t)) return false
  return /纳指|纳斯达克|NASDAQ|NDX|标普|S&P|SP500|SPX|道琼斯|道指|DOW|MSCI\s*美国|美国50|SPSIOP|SPGOGUP|DJSOEP|石油天然气上游/i.test(t)
}

function rkFutBasket(r: RankRow): Basket | null {
  const t = rkDisp(r) + ' ' + (r.n || '') + ' ' + r.c
  if (/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|Oil\s*&\s*Gas/i.test(t) && !/新能源|清洁能源|绿色能源|煤炭/i.test(t)) {
    return [
      ['CL', 0.6],
      ['OIL', 0.4],
    ]
  }
  if (/MSCI\s*美国\s*50|美国50/i.test(t))
    return [
      ['ES', 0.7],
      ['NQ', 0.3],
    ]
  if (/纳指|纳斯达克|NASDAQ|NDX/i.test(t)) return [['NQ', 1]]
  if (/道琼斯|道指|DOW|DJIA/i.test(t)) return [['YM', 1]]
  if (/标普|S&P\s*500|SP500|SPX/i.test(t)) return [['ES', 1]]
  return null
}

/** 排行实时溢价率（IOPV + 境外期货修正 / 场外 vend） */
export function rkLivePrem(r: RankRow): number | null {
  const q = market.rank.q[r.c]
  if (!q || q.length < 5) return null
  const px = parseFloat(String(q[0]))
  if (!(px > 0)) return null
  const iopv = parseFloat(String(q[3])) || 0
  if (iopv > 0) {
    let base = iopv
    if (rkIsUsMarket(r)) {
      const b = rkFutBasket(r)
      const adj = b ? futBasketVal(b) : null
      if (adj !== null && adj !== undefined) base *= 1 + adj
    }
    return px / base - 1
  }
  const vend = q[4]
  let raw: number | null = null
  if (vend !== null && vend !== undefined && Number.isFinite(parseFloat(String(vend)))) raw = parseFloat(String(vend)) / 100
  if (raw !== null) {
    const t = rkDisp(r) + ' ' + (r.n || '') + ' ' + r.c
    if (/原油|石油|油气|SPSIOP|SPGOGUP|DJSOEP|QDII-商品|商品|期货|黄金|白银|贵金属|豆粕/i.test(t)) {
      const kb = commodityWeightMap(t)
      if (kb) {
        const rr = futBasketVal(kb)
        if (rr !== null && Number.isFinite(rr)) return (1 + raw) / (1 + rr) - 1
      }
    }
    return raw
  }
  return null
}

/** 排行某列排序取值 */
export function rkVal(r: RankRow, k: string): number | null {
  const q = market.rank.q[r.c]
  if (k === 'prem2') return rkLivePrem(r)
  if (k === 'price') return q ? parseFloat(String(q[0])) || null : null
  if (k === 'chg') return q && q[1] != null ? q[1] : null
  if (k === 'amt') return q && q[2] != null ? q[2] : null
  if (k === '10Y') {
    const v = market.rank.ten[r.c]
    return v == null ? null : v * 100
  }
  const v = r.v[k]
  return v == null ? null : v
}

/** 排行排序（无排序键时自选置顶 + 代码序） */
export function rkSorted(): RankRow[] {
  const arr = (market.rank.rows || []).slice()
  const k = market.rank.sortKey
  const d = market.rank.sortDir
  const watchIdx = (c: string): number => market.watch.indexOf(c)
  if (!k) {
    arr.sort((a, b) => {
      const ia = watchIdx(a.c)
      const ib = watchIdx(b.c)
      if ((ia >= 0) !== (ib >= 0)) return ia >= 0 ? -1 : 1
      if (ia >= 0 && ib >= 0 && ia !== ib) return ia - ib
      return a.c < b.c ? -1 : a.c > b.c ? 1 : 0
    })
    return arr
  }
  arr.sort((a, b) => {
    const x = rkVal(a, k)
    const y = rkVal(b, k)
    if (x == null && y == null) return a.c < b.c ? -1 : 1
    if (x == null) return 1
    if (y == null) return -1
    if (x === y) return a.c < b.c ? -1 : 1
    return d * (x - y)
  })
  return arr
}

/** 打开排行榜面板（优先用缓存，无则拉全量） */
export function rkOpen(): void {
  ui.sheet = 'rank'
  market.rank.sortKey = '10Y'
  market.rank.sortDir = -1
  market.rank.shown = 120
  if (!market.futAllBusy && Date.now() - market.futAllTs > 5000) loadFutures()
  loadFutSymbol('CL')
  loadFutSymbol('OIL')
  if (!market.rank.rows) {
    const c = rkCacheGet()
    if (c) {
      market.rank.rows = rkFromCache(c)
      market.rank.all = market.rank.rows
      market.rank.ts = c.ts
    }
  }
  if (market.rank.rows) {
    market.rank.err = ''
    rkEnsureQ(false)
    rkEnsureTen()
    rkTypeSync()
  } else {
    market.rank.err = ''
    market.rank.loading = false
    rkLoad()
  }
}

/** 关闭排行榜面板 */
export function rkClose(): void {
  market.rank.sortKey = '10Y'
  market.rank.sortDir = -1
  market.rank.shown = 120
  if (ui.sheet === 'rank') ui.sheet = ''
}

/** 排行里点选某只基金 → 打开行情详情 */
export function rkPick(code: string, nm?: string): void {
  if (!code) return
  const c = String(code).replace(/\D/g, '')
  rkClose()
  const q = market.rank.q[c]
  const px = q && q[0] ? parseFloat(String(q[0])) : 0
  const chg = q && q[1] != null ? q[1] : null
  const prev = px > 0 && chg != null ? px / (1 + chg / 100) : 0
  if ((!market.quotes[c] || !(market.quotes[c].price > 0)) && px > 0) {
    market.quotes[c] = {
      code: c,
      name: nm || c,
      price: px,
      prev,
      iopv: 0,
      prem: null,
      open: 0,
      high: 0,
      low: 0,
      volume: 0,
      amt: 0,
      turnover: 0,
      amplitude: 0,
      mcap: 0,
      premiumPct: NaN,
      ts: '',
    } as Quote
  }
  setTimeout(() => openQuote(c), 120)
  const fc = F.rkTencent(c)
  loadScript('https://qt.gtimg.cn/q=' + fc + '&_=' + Date.now(), (ok) => {
    const raw = W['v_' + fc]
    const f = typeof raw === 'string' ? raw.split('~') : []
    if (!ok || f.length < 40) return
    const price = parseFloat(f[3]) || 0
    const iopv = parseFloat(f[78]) || 0
    const prev2 = parseFloat(f[4]) || 0
    const vend = parseFloat(f[77])
    let prem: number | null = null
    if (iopv > 0 && price > 0) prem = price / iopv - 1
    else if (Number.isFinite(vend)) prem = vend / 100
    if (!(price > 0)) return
    market.quotes[c] = {
      code: c,
      name: f[1] || nm || c,
      price,
      iopv,
      prev: prev2,
      prem,
      open: parseFloat(f[5]) || 0,
      high: parseFloat(f[33]) || 0,
      low: parseFloat(f[34]) || 0,
      volume: parseFloat(f[36]) || 0,
      amt: parseFloat(f[37]) || 0,
      turnover: parseFloat(f[38]) || 0,
      amplitude: parseFloat(f[43]) || 0,
      mcap: parseFloat(f[44]) || 0,
      premiumPct: Number.isFinite(vend) ? vend : NaN,
      ts: f[30] || '',
    }
  })
}
