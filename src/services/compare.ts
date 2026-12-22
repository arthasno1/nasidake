import { CODE_CAT, CMP_CACHE_PREFIX, NAME_FIX, OTC, Q_FUND_EFFECTIVE, RET_PERIODS, SPOTC } from '@/data'
import { getJson } from '@/lib/jsonp'
import * as F from '@/lib/format'
import type { CompareRow, QuotaRow } from '@/types/market'

import { retFetchPeriod } from './premium'
import { qName } from './quota'
import { market, ui } from './state'

const CMP_TITLE: Record<string, string> = { Z: 'w1', Y: 'm1', '6Y': 'm6', JN: 'ytd', '1N': 'y1', '2N': 'y2', '3N': 'y3', '5N': 'y5', LN: 'incep' }

interface PeriodIncResp {
  Datas?: { title: string; syl: string }[]
  Expansion?: { ESTABDATE?: string }
}

/** 清理非当日的收益对比缓存 */
function cmpCleanOldCache(keepKey: string): void {
  try {
    const kill: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.indexOf(CMP_CACHE_PREFIX) === 0 && k !== keepKey) kill.push(k)
    }
    for (const k of kill) localStorage.removeItem(k)
  } catch {
    /* ignore */
  }
}

/** 读当日收益对比缓存 */
function cmpLoadCache(): void {
  const d = F.todayStr()
  if (market.cmp.cacheDate === d) return
  market.cmp.cacheDate = d
  market.cmp.cache = {}
  const key = CMP_CACHE_PREFIX + d
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const o = JSON.parse(raw) as Record<string, Record<string, number | null>>
      if (o && typeof o === 'object') market.cmp.cache = o
    }
  } catch {
    /* ignore */
  }
  cmpCleanOldCache(key)
}

/** 对比缓存写入防抖定时器 */
let cmpSaveTimer: ReturnType<typeof setTimeout> | null = null

/** 立即写入对比缓存 */
function cmpWriteCacheNow(): void {
  if (cmpSaveTimer) {
    clearTimeout(cmpSaveTimer)
    cmpSaveTimer = null
  }
  try {
    localStorage.setItem(CMP_CACHE_PREFIX + market.cmp.cacheDate, JSON.stringify(market.cmp.cache))
  } catch {
    /* ignore */
  }
}

/** 写对比缓存（500ms 防抖；页面隐藏/关闭时立刻补写） */
function cmpSaveCache(): void {
  if (cmpSaveTimer) clearTimeout(cmpSaveTimer)
  cmpSaveTimer = setTimeout(cmpWriteCacheNow, 500)
}

/** 有未落盘的缓存时立刻写入 */
function cmpFlushCache(): void {
  if (cmpSaveTimer) cmpWriteCacheNow()
}

window.addEventListener('pagehide', cmpFlushCache)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') cmpFlushCache()
})

function cmpVals(code: string): Record<string, number | null> | null {
  const v = market.cmp.cache[code]
  return v && F.retHasValue(v) ? v : null
}

/** 拉取单只基金的区间收益（东财官方，失败用净值现算兜底） */
function cmpFetchOne(c: string, cb: (pct: Record<string, number | null>) => void): void {
  let tryOfficial = 0
  const fire = (): void => {
    tryOfficial++
    getJson<PeriodIncResp>('https://fundmobapi.eastmoney.com/FundMNewApi/FundMNPeriodIncrease?FCODE=' + c + '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' + Date.now(), (o) => {
      const out: Record<string, number | null> = {}
      let any = false
      let estab = ''
      try {
        const rows = o && o.Datas
        if (rows && rows.length) {
          for (const row of rows) {
            const k = CMP_TITLE[row.title]
            if (!k) continue
            const val = parseFloat(row.syl)
            if (Number.isFinite(val)) {
              out[k] = val / 100
              any = true
            }
          }
        }
        if (o && o.Expansion && o.Expansion.ESTABDATE) estab = o.Expansion.ESTABDATE
      } catch {
        /* ignore */
      }
      if (!any) {
        if (tryOfficial < 2) {
          setTimeout(fire, 350)
          return
        }
        retFetchPeriod(c, (pct) => cb(pct || {}))
        return
      }
      const effStr = Q_FUND_EFFECTIVE[c] || estab
      const eff = effStr ? F.retParseDate(effStr) : null
      const today = new Date()
      let needY10 = true
      const needEffFix = !!Q_FUND_EFFECTIVE[c]
      if (eff) {
        const tenAgo = new Date(today.getFullYear() - 10, today.getMonth(), today.getDate())
        needY10 = eff <= tenAgo
        for (const rp of RET_PERIODS) {
          if (rp.k === 'y10') continue
          if (F.retTargetDate(today, rp) < eff) out[rp.k] = null
        }
      }
      out.y10 = null
      if (needY10 || needEffFix) {
        retFetchPeriod(c, (pct) => {
          if (needY10 && pct && pct.y10 != null) out.y10 = pct.y10
          if (needEffFix && pct && pct.incep != null) out.incep = pct.incep
          cb(out)
        })
      } else cb(out)
    })
  }
  fire()
}

/** 对比范围：场内自选 + 场外额度里该指数的全部基金 */
function cmpUniverse(mode: 'ndx' | 'sp'): CompareRow[] {
  const key = mode === 'sp' ? 'sp500' : 'ndx'
  const out: CompareRow[] = []
  const seen: Record<string, number> = {}
  const add = (code: string, name: string, tag: string): void => {
    if (!code || seen[code]) return
    seen[code] = 1
    out.push({ code, name, tag, vals: null, failed: false, pending: true })
  }
  for (const c of market.watch) {
    const q = market.quotes[c]
    const raw = q && q.name ? q.name : ''
    let ck = CODE_CAT[c] || market.cat[c] || ''
    if (ck !== key) {
      if (key === 'ndx' && /(纳斯达克100|纳指100)/.test(raw) && !/科技/.test(raw)) ck = key
      else if (key === 'sp500' && /标普500/.test(raw) && !/消费精选|等权/.test(raw)) ck = key
    }
    if (ck !== key) continue
    const nm = q ? F.niceName(c, q.name) : NAME_FIX[c] || c
    add(c, nm, '场内')
  }
  const src: QuotaRow[] = mode === 'sp' ? SPOTC : OTC
  for (const e of src) {
    const c = e[0]
    let nm: string
    if (c === '161130') nm = '易方达纳指LOF'
    else if (c === '161125') nm = '易方达标普500LOF'
    else if (mode === 'sp') nm = e[10] || e[1] + '标普500'
    else nm = qName(e)
    const tag = c === '161130' || c === '161125' ? 'LOF' : '场外'
    add(c, nm, tag)
  }
  return out
}

/** 并发拉取未命中缓存的对比行 */
function cmpLoad(rows: CompareRow[], seq: number): void {
  const pendingRows: CompareRow[] = []
  for (const r of rows) {
    const v = cmpVals(r.code)
    if (v) {
      r.vals = v
      r.pending = false
    } else pendingRows.push(r)
  }
  if (!pendingRows.length) {
    market.cmp.loading = false
    return
  }
  market.cmp.loading = true
  let idx = 0
  let act = 0
  let done = 0
  const total = pendingRows.length
  const MAX = 3
  const step = (): void => {
    if (seq !== market.cmp.seq) return
    while (act < MAX && idx < total) {
      const row = pendingRows[idx++]
      act++
      cmpFetchOne(row.code, (pct) => {
        act--
        done++
        if (F.retHasValue(pct)) {
          market.cmp.cache[row.code] = pct
          cmpSaveCache()
          row.vals = pct
        } else {
          row.vals = {}
          row.failed = true
        }
        row.pending = false
        if (seq === market.cmp.seq) {
          market.cmp.loading = done < total
          step()
        }
      })
    }
  }
  step()
}

/** 切换对比指数（纳指 / 标普500） */
export function cmpLoadMode(mode: 'ndx' | 'sp'): void {
  market.cmp.mode = mode === 'sp' ? 'sp' : 'ndx'
  market.cmp.seq++
  const seq = market.cmp.seq
  market.cmp.rows = cmpUniverse(market.cmp.mode)
  market.cmp.loading = false
  cmpLoad(market.cmp.rows, seq)
}

/** 打开收益对比面板 */
export function cmpOpen(mode: 'ndx' | 'sp' = 'ndx'): void {
  market.cmp.sortKey = 'y3'
  market.cmp.sortDir = -1
  cmpLoadCache()
  ui.sheet = 'cmp'
  cmpLoadMode(mode || market.cmp.mode || 'ndx')
}

/** 关闭收益对比面板 */
export function cmpClose(): void {
  market.cmp.seq++
  if (ui.sheet === 'cmp') ui.sheet = ''
}
