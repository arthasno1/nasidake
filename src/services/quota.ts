import { LS_Q, LS_STAT, Q_CHANNEL, Q_FUND_EFFECTIVE, QUOTA_ALL, RET_PERIODS } from '@/data'
import { getJson } from '@/lib/jsonp'
import { createQueue } from '@/lib/queue'
import * as F from '@/lib/format'
import type { QuotaLive, QuotaRow, StatInfo } from '@/types/market'

import { retFetchPeriod } from './premium'
import { market } from './state'

const W = window as unknown as Record<string, unknown>

interface PeriodRes {
  Datas?: { title: string; syl: string }[]
  Expansion?: { ESTABDATE?: string }
}

interface BasicRes {
  Datas?: Record<string, string>
}

/** 场外额度展示名（有展示名用展示名，否则按公司 + 纳指 + 联接） */
export function qName(e: QuotaRow): string {
  if (e[10]) return e[10]
  const live = market.qc[e[0]]
  const link = live && live.link !== undefined ? live.link : !!e[9]
  return e[1] + '纳指' + (link ? '联接' : '')
}

/** 该代码的申购状态是否暂停（实时缓存） */
function qLivePaused(code: string): boolean {
  const d = market.qc[code]
  return !!(d && d.s.indexOf('暂停') >= 0)
}

/** 整行是否暂停 */
function qPaused(e: QuotaRow): boolean {
  return qLivePaused(e[0]) || !!e[11]
}

/** 渠道手工口径 */
function qChan(code: string): { lim?: number; dir?: number; limPause?: number; dirPause?: number } | null {
  return Q_CHANNEL[code] || null
}

/** 代销额度列是否暂停 */
export function limPaused(e: QuotaRow): boolean {
  const m = qChan(e[0])
  if (m && (m.limPause || m.lim != null)) return !!m.limPause
  return qPaused(e)
}

/** 直销额度列是否暂停 */
export function dirPaused(e: QuotaRow): boolean {
  const m = qChan(e[0])
  if (m && (m.dirPause || m.dir != null)) return !!m.dirPause
  return qPaused(e)
}

/** 直销额度数值 */
export function dirVal(e: QuotaRow): number {
  const m = qChan(e[0])
  if (m) {
    if (m.dirPause) return 0
    if (m.dir != null) return m.dir
  }
  if (qPaused(e)) return 0
  return e[3]
}

/** 当日可买额度：暂停记 0；渠道手工口径优先于接口缓存 */
export function limVal(e: QuotaRow): number {
  const m = qChan(e[0])
  if (m) {
    if (m.limPause) return 0
    if (m.lim != null) return m.lim
  }
  const d = market.qc[e[0]]
  if (d && d.s.indexOf('暂停') >= 0) return 0
  if (d && d.max > 0) return d.max
  return e[2]
}

/** 读场外申赎状态缓存 */
export function loadQCache(): boolean {
  try {
    const o = JSON.parse(localStorage.getItem(LS_Q) || 'null') as { d?: string; data?: Record<string, QuotaLive> } | null
    if (o && o.d && o.data) {
      market.qc = o.data
      market.qDate = o.d
      return true
    }
  } catch {
    /* ignore */
  }
  return false
}

/** 写场外申赎状态缓存 */
export function saveQCache(): void {
  try {
    localStorage.setItem(LS_Q, JSON.stringify({ d: market.qDate, data: market.qc }))
  } catch {
    /* ignore */
  }
}

/** 读场外统计缓存 */
export function loadStatCache(): void {
  try {
    const o = JSON.parse(localStorage.getItem(LS_STAT) || 'null') as { d?: string; data?: Record<string, StatInfo> } | null
    if (o && o.d && o.data) {
      market.stat = o.data
      market.statDate = o.d
    }
  } catch {
    /* ignore */
  }
}

/** 写场外统计缓存 */
export function saveStatCache(): void {
  try {
    localStorage.setItem(LS_STAT, JSON.stringify({ d: market.statDate, data: market.stat }))
  } catch {
    /* ignore */
  }
}

interface PullRetResult {
  ret?: number
  y2?: number
  y3?: number
  y5?: number
  since?: number
  estab?: string
}

const PULL_KEY: Record<string, 'ret' | 'y2' | 'y3' | 'y5' | 'since'> = { '1N': 'ret', '2N': 'y2', '3N': 'y3', '5N': 'y5', LN: 'since' }

/** 拉取官方阶段涨幅（近1/2/3/5年、成立以来） */
function pullRet(c: string, cb: (v: PullRetResult | null) => void): void {
  let tries = 0
  const fire = (): void => {
    tries++
    getJson<PeriodRes>(
      'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNPeriodIncrease?FCODE=' +
        c +
        '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
        Date.now(),
      (got) => {
        const out: PullRetResult = {}
        let any = false
        if (got) {
          if (got.Datas) {
            for (const row of got.Datas) {
              const key = PULL_KEY[row.title]
              if (!key) continue
              const t = parseFloat(row.syl)
              if (Number.isFinite(t)) {
                out[key] = t
                any = true
              }
            }
          }
          if (got.Expansion && got.Expansion.ESTABDATE) out.estab = got.Expansion.ESTABDATE
        }
        if (!any && tries < 3) {
          setTimeout(fire, 300)
          return
        }
        cb(got ? out : null)
      },
    )
  }
  fire()
}

/** 拉取近一年净值序列，算年化跟踪误差（需要 window._ndx 指数序列，缺失时返回 null） */
function pullTe(c: string, cb: (te: number | null) => void): void {
  let tries = 0
  const fire = (): void => {
    tries++
    getJson<{ Datas?: { FSRQ: string; DWJZ: string }[] }>(
      'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNHisNetList?FCODE=' +
        c +
        '&pageIndex=1&pageSize=300&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
        Date.now(),
      (got) => {
        const arr = got && got.Datas
        if (arr && arr.length) {
          const list: { d: string; v: number }[] = []
          for (let q = arr.length - 1; q >= 0; q--) list.push({ d: arr[q].FSRQ, v: parseFloat(arr[q].DWJZ) })
          const te = calcTrackError(list)
          cb(te)
          return
        }
        if (tries < 3) {
          setTimeout(fire, 400)
          return
        }
        cb(null)
      },
    )
  }
  fire()
}

function calcTrackError(list: { d: string; v: number }[]): number | null {
  const arr = (W as { _ndx?: { d: string; c: string | number }[] })._ndx
  if (!arr || !arr.length) return null
  const im: Record<string, number> = {}
  for (const a of arr) im[a.d] = parseFloat(String(a.c))
  const pts = list.filter((x) => im[x.d] != null)
  const n = pts.length
  if (n < 80) return null
  const w = Math.min(243, n)
  const seg = pts.slice(n - w)
  const a: number[] = []
  for (let j = 1; j < seg.length; j++) a.push(seg[j].v / seg[j - 1].v - 1 - (im[seg[j].d] / im[seg[j - 1].d] - 1))
  let m = 0
  for (const x of a) m += x
  m /= a.length
  let v = 0
  for (const x of a) v += (x - m) * (x - m)
  v = Math.sqrt(v / (a.length - 1))
  return v * Math.sqrt(242) * 100
}

/** 批量拉全场外额度统计（阶段收益 / 跟踪误差） */
export function loadStats(): void {
  if (market.stBusy) return
  if (market.statDate === F.todayStr() && market.stat[QUOTA_ALL[0][0]] && market.stat[QUOTA_ALL[QUOTA_ALL.length - 1][0]]) return
  market.stBusy = true
  let i = 0
  const total = QUOTA_ALL.length
  const tenAgo = new Date()
  tenAgo.setFullYear(tenAgo.getFullYear() - 10)
  const next = (): void => {
    if (i >= total) {
      market.stBusy = false
      market.statDate = F.todayStr()
      saveStatCache()
      return
    }
    const c = QUOTA_ALL[i++][0]
    pullRet(c, (v) => {
      const o: StatInfo = market.stat[c] || {}
      if (v) {
        if (v.ret != null) o.ret = v.ret
        if (v.y2 != null) o.y2 = v.y2
        if (v.y3 != null) o.y3 = v.y3
        if (v.y5 != null) o.y5 = v.y5
        if (v.since != null) o.since = v.since
      }
      const eff = Q_FUND_EFFECTIVE[c] || (v && v.estab)
      const ed = eff ? F.retParseDate(eff) : null
      const need10 = !ed || ed <= tenAgo
      const needNav = need10 || !!Q_FUND_EFFECTIVE[c]
      const finish = (y10: number | null, sinceAt: number | null): void => {
        if (y10 != null) o.y10 = y10 * 100
        else delete o.y10
        if (sinceAt != null) o.since = sinceAt * 100
        pullTe(c, (te) => {
          if (te != null) o.te = te
          if (o.ret != null || o.te != null || o.y2 != null || o.since != null) market.stat[c] = o
          next()
        })
      }
      if (needNav) {
        retFetchPeriod(c, (pct) => {
          const y10 = need10 && pct && pct.y10 != null ? pct.y10 : null
          const sinceAt = pct && typeof pct.sinceAt === 'number' ? pct.sinceAt : null
          finish(y10, sinceAt)
        })
      } else finish(null, null)
    })
  }
  next()
  next()
  next()
}

/** 场外额度请求队列（并发 3，失败冷却 5 分钟） */
const quotaQueue = createQueue({ concurrency: 3 })

/** 拉取场外基金实时申购状态与限额 */
export function loadQuota(): void {
  if (market.qBusy) return
  let pending = 0
  let live = 0
  const finish = (): void => {
    pending--
    if (pending > 0) return
    market.qBusy = false
    if (live > 0) {
      market.qDate = F.todayStr()
      saveQCache()
    }
  }
  for (const row of QUOTA_ALL) {
    const code = row[0]
    const accepted = quotaQueue.push({
      key: code,
      run: (done) => {
        getJson<BasicRes>(
          'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNNBasicInformation?FCODE=' +
            code +
            '&deviceid=1&plat=Android&product=EFund&version=6.2.8&_=' +
            Date.now(),
          (got) => {
            const d = got && got.Datas
            let ok = false
            if (d) {
              market.qc[code] = {
                s: d.SGZT || '—',
                max: parseFloat(d.MAXSG) || 0,
                nav: d.DWJZ || '',
                date: d.FSRQ || '',
                endnav: parseFloat(d.ENDNAV) || 0,
                gmdate: d.FEGMRQ || '',
                link: (d.SHORTNAME || '').indexOf('联接') >= 0,
              }
              live++
              ok = true
            }
            finish()
            done(ok)
          },
        )
      },
    })
    if (accepted) pending++
  }
  if (pending > 0) market.qBusy = true
}

/** 场外额度表排序取值 */
export function qSortVal(e: QuotaRow, qKey: string): string | number | null {
  if (qKey === 'name') return qName(e)
  if (qKey === 'lim') return limVal(e)
  if (qKey === 'dir') return dirVal(e)
  if (qKey === 'fee') return e[5]
  if (qKey === 'ret') return market.stat[e[0]] && market.stat[e[0]].ret != null ? (market.stat[e[0]].ret as number) : e[6]
  if (qKey === 'trk') return market.stat[e[0]] && market.stat[e[0]].te ? (market.stat[e[0]].te as number) : e[8]
  if (qKey === 'y2') return market.stat[e[0]] && market.stat[e[0]].y2 != null ? (market.stat[e[0]].y2 as number) : null
  if (qKey === 'y3') return market.stat[e[0]] && market.stat[e[0]].y3 != null ? (market.stat[e[0]].y3 as number) : null
  if (qKey === 'y5') return market.stat[e[0]] && market.stat[e[0]].y5 != null ? (market.stat[e[0]].y5 as number) : null
  if (qKey === 'y10') return market.stat[e[0]] && market.stat[e[0]].y10 != null ? (market.stat[e[0]].y10 as number) : null
  if (qKey === 'since') return market.stat[e[0]] && market.stat[e[0]].since != null ? (market.stat[e[0]].since as number) : null
  return qName(e)
}

/** 给返回区间表头使用的相位列表（保留导出给 UI 组件） */
export const QUOTA_RET_PERIODS = RET_PERIODS
