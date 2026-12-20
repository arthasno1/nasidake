import { CODE_CAT, NAME_FIX, NAME_SUB } from '@/data'
import type { RetPeriod, StockMarket } from '@/types/market'

/** 美股交易时段状态 */
export type UsMarketState = 'closed' | 'break' | 'night' | 'regular' | 'pre' | 'post'

/** 美股时段信息 */
export interface UsEtInfo {
  dow: number
  minutes: number
  state: UsMarketState
}

/** 金额简写：≥1 亿用「亿」，否则「万」 */
export function amtTxt(a: number): string {
  if (!a) return ''
  if (a >= 10000) return (a / 10000).toFixed(2) + '亿'
  return a.toFixed(0) + '万'
}

/** 数字字符串去横线取 6 位代码并补 sh/sz 前缀 */
export function fullcode(c: string): string {
  let s = String(c).trim().toLowerCase()
  if (!s) return ''
  if (/^(sh|sz)\d{6}$/.test(s)) return s
  s = s.replace(/\D/g, '')
  if (s.length !== 6) return ''
  return (/^[56]/.test(s) ? 'sh' : 'sz') + s
}

/** 去掉 sh/sz 前缀 */
export function bare(fc: string): string {
  return fc.replace(/^(sh|sz)/, '')
}

/** HTML 转义 */
export function esc(s: unknown): string {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
}

/** 转义并给「联接」加高亮样式 */
export function escLink(s: unknown): string {
  return esc(s).replace(/联接/g, '<span class="lnk">联接</span>')
}

/** 仅允许 http/https 链接（相对路径转绝对） */
export function safeHttpUrl(u: unknown): string {
  try {
    const url = new URL(String(u || '').trim(), location.href)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

/** 名称规范化：公司 + 品种，如「纳指ETF易方达」→「易方达纳指」 */
export function niceName(code: string, raw?: string): string {
  const nm = NAME_FIX[code]
  if (nm) return nm
  const m = /^(.+?)ETF(.+)$/.exec(String(raw || ''))
  if (!m) return raw || code
  let type = m[1].replace(/纳斯达克100|纳斯达克|纳指100/g, NAME_SUB['纳斯达克'] ?? '纳指')
  const comp = String(m[2]).replace(/华泰柏瑞/g, NAME_SUB['华泰柏瑞'] ?? '华泰')
  type = type.replace(/^纳指/, '纳指')
  return comp + type
}

/** 今日 YYYY-MM-DD（本地时区） */
export function todayStr(): string {
  const d = new Date()
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)
}

/** 溢价率颜色：正=红(up)，负=绿(dn)，无数据/零=flat */
export function premClass(p: number | null): 'flat' | 'up' | 'dn' {
  if (p === null || !Number.isFinite(p)) return 'flat'
  if (p > 0) return 'up'
  if (p < 0) return 'dn'
  return 'flat'
}

/** 涨跌颜色类 */
export function pctCls(x: number): string {
  if (x > 0) return 'up'
  if (x < 0) return 'dn'
  return 'fl'
}

/** 百分比文本（带正号） */
export function pctTxt(x: number): string {
  return (x > 0 ? '+' : '') + x.toFixed(2) + '%'
}

/** 价格格式化（默认 3 位小数，无效为 —） */
export function qFin(v: unknown, d = 3): string {
  const n = parseFloat(String(v))
  return Number.isFinite(n) ? n.toFixed(d) : '—'
}

/** 成交额（万）简写 */
export function qAmtWan(v: unknown): string {
  const n = parseFloat(String(v))
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n >= 10000) return (n / 10000).toFixed(2) + '亿'
  return n.toFixed(0) + '万'
}

/** 成交量简写 */
export function qVol(v: unknown): string {
  const n = parseFloat(String(v))
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n >= 100000000) return (n / 100000000).toFixed(2) + '亿'
  if (n >= 10000) return (n / 10000).toFixed(2) + '万'
  return String(Math.round(n))
}

/** 百分比文本（可为空） */
export function qPctText(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return (v > 0 ? '+' : '') + v.toFixed(digits) + '%'
}

/** 涨跌颜色类（flat 版） */
export function qColor(v: number): string {
  if (v > 0) return 'up'
  if (v < 0) return 'dn'
  return 'flat'
}

/** 解析 YYYY-MM-DD 日期 */
export function retParseDate(s: string): Date | null {
  const p = String(s || '').slice(0, 10).split('-')
  if (p.length !== 3) return null
  const d = new Date(+p[0], +p[1] - 1, +p[2])
  return Number.isFinite(d.getTime()) ? d : null
}

/** 由基准日推算阶段目标日 */
export function retTargetDate(base: Date, p: RetPeriod): Date {
  const d = new Date(base.getTime())
  if (p.ytd) return new Date(d.getFullYear(), 0, 1)
  if (p.unit === 'd') d.setDate(d.getDate() + (p.n ?? 0))
  else if (p.unit === 'm') d.setMonth(d.getMonth() + (p.n ?? 0))
  else if (p.unit === 'y') d.setFullYear(d.getFullYear() + (p.n ?? 0))
  return d
}

/** 区间收益率（小数）格式化 */
export function retFmt(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return (v > 0 ? '+' : '') + (v * 100).toFixed(2) + '%'
}

/** 回撤格式化 */
export function ddFmt(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return (v * 100).toFixed(2) + '%'
}

/** 对象里是否至少有一个有效数值 */
export function retHasValue(pct: Record<string, number | null> | null | undefined): boolean {
  if (!pct) return false
  for (const k in pct) {
    if (pct[k] !== null && Number.isFinite(pct[k] as number)) return true
  }
  return false
}

/** 东财毫秒时间戳（北京时间零点）→ YYYY-MM-DD（UTC+8） */
export function bjDate(ms: number): string {
  const d = new Date(ms + 8 * 3600 * 1000)
  const m = ('0' + (d.getUTCMonth() + 1)).slice(-2)
  const dd = ('0' + d.getUTCDate()).slice(-2)
  return d.getUTCFullYear() + '-' + m + '-' + dd
}

/** 4 位时间 HHMM → HH:MM */
export function hhmm(t: string): string {
  const s = String(t)
  return s.length === 4 ? s.slice(0, 2) + ':' + s.slice(2) : s
}

/** 当前美东时间与交易时段 */
export function usEtInfo(): UsEtInfo | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date())
    let wd = ''
    let hh = 0
    let mm = 0
    for (const p of parts) {
      if (p.type === 'weekday') wd = p.value
      else if (p.type === 'hour') hh = parseInt(p.value, 10) || 0
      else if (p.type === 'minute') mm = parseInt(p.value, 10) || 0
    }
    const dm: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
    const dow = dm[wd]
    if (dow === undefined) return null
    if (hh === 24) hh = 0
    const m = hh * 60 + mm
    let state: UsMarketState = 'closed'
    if (dow === 6 || (dow === 5 && m >= 1200) || (dow === 0 && m < 1260)) state = 'closed'
    else if (m >= 1200 && m < 1260) state = 'break'
    else if (m >= 1260 || m < 235) state = 'night'
    else if (m >= 570 && m < 960) state = 'regular'
    else if (m >= 240 && m < 570) state = 'pre'
    else if (m >= 960 && m < 1200) state = 'post'
    else state = 'break'
    return { dow, minutes: m, state }
  } catch {
    return null
  }
}

/** 美股盘前/盘后/夜盘标签 */
export function usExtTagText(tag: string, st: string): string {
  const t = String(tag || '')
  if (/夜|隔夜|over|overnight/i.test(t)) return '夜盘'
  if (/盘前|pre/i.test(t)) return '盘前'
  if (/盘后|post|after/i.test(t)) return '盘后'
  if (st === 'night') return '夜盘'
  if (st === 'pre') return '盘前'
  if (st === 'post') return '盘后'
  return ''
}

/** 东财重仓股代码 → 腾讯行情代码（us/hk/sh/sz 前缀） */
export function stockFullCode(code: string, exch?: string, newExch?: string): string {
  const ex = String(exch || '')
  const nex = String(newExch || '')
  const c = String(code || '').split('.')[0]
  if (ex === '5' || nex === '116') return 'hk' + c.padStart(5, '0')
  if (ex === '105' || ex === '106' || nex === '105' || nex === '106') return 'us' + c
  if (ex === '1' || nex === '1') return 'sh' + c
  if (ex === '2' || nex === '0') return 'sz' + c
  if (/^[A-Z][A-Z0-9._-]*$/i.test(c)) return 'us' + c
  if (/^\d{5}$/.test(c)) return 'hk' + c
  if (/^(6|9)/.test(c)) return 'sh' + c
  return 'sz' + c
}

/** 判断股票代码所属市场 */
export function stockMarketOf(fc: string): StockMarket {
  if (fc.indexOf('hk') === 0) return 'hk'
  if (fc.indexOf('us') === 0) return 'us'
  return 'cn'
}

/** 场内排行数值解析 */
export function rkNum(v: unknown): number | null {
  const s = v == null ? '' : String(v).trim()
  if (!s || s === '--' || s === '---') return null
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : null
}

/** 场内排行百分比文本 */
export function rkPctTxt(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return (v > 0 ? '+' : '') + v.toFixed(2) + '%'
}

/** 场内排行颜色类 */
export function rkCellCls(v: number | null | undefined): string {
  if (v == null) return 'na'
  if (v > 0) return 'up'
  if (v < 0) return 'dn'
  return 'mut'
}

/** 场内排行成交额文本 */
export function rkAmtTxt(v: number | null | undefined): string {
  if (v == null || !(v > 0)) return '—'
  if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿'
  if (v >= 1e4) return (v / 1e4).toFixed(2) + '万'
  return Math.round(v) + '元'
}

/** 场内排行更新时间文本 */
export function rkClock(ts: number): string {
  const d = new Date(ts || Date.now())
  const p = (n: number): string => (n < 10 ? '0' + n : '' + n)
  return p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes())
}

/** 日期 YYYY-MM-DD */
export function rkDateStr(d: Date): string {
  const p = (n: number): string => (n < 10 ? '0' + n : '' + n)
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

/** 场内/场外代码 → 腾讯行情代码 */
export function rkTencent(c: string): string {
  return (/^[56]/.test(c) ? 'sh' : 'sz') + c
}

/** 涨跌百分比（%） */
export function pct1(v: number): number {
  return (v - 1) * 100
}

/** 分类标签文本 */
export function catLabel(key: string): string {
  for (const k in CODE_CAT) {
    if (CODE_CAT[k] === key) return key
  }
  return key
}
