import { ALKEY, ALMAX } from '@/data'
import * as F from '@/lib/format'
import type { AlertRule } from '@/types/market'

import { liveP, premBase } from './premium'
import { market, ui } from './state'

/** 数值输入解析 */
export function alNum(v: unknown): number | null {
  if (v === '' || v == null || isNaN(parseFloat(String(v)))) return null
  return parseFloat(String(v))
}

/** 是否为合法 6 位代码 */
export function alValidCode(c: unknown): boolean {
  return /^\d{6}$/.test(String(c == null ? '' : c))
}

/** 代码有效时若不在自选则回退默认值 */
function alWatchCode(c: string, fallback: string): string {
  if (alValidCode(c) && market.watch.indexOf(c) >= 0) return c
  return fallback || ''
}

function alRuleId(v: unknown): number {
  const n = parseInt(String(v), 10)
  if (n > 0) {
    market.alSeq = Math.max(market.alSeq, n + 1)
    return n
  }
  return market.alSeq++
}

/** 某基金的提醒口径溢价率（%） */
export function alRate(c: string): { v: number; byNav: boolean } | null {
  const p = liveP(c)
  if (p != null) return { v: p * 100, byNav: false }
  const pb = premBase(c, market.quotes[c])
  if (pb == null) return null
  return { v: pb * 100, byNav: true }
}

/** 基金显示名 */
export function alName(c: string): string {
  const q = market.quotes[c]
  return q ? F.niceName(c, q.name) : c
}

/** 保存提醒规则 */
export function alSaveCfg(): void {
  try {
    localStorage.setItem(ALKEY, JSON.stringify({ rules: market.alerts }))
  } catch {
    /* ignore */
  }
}

/** 新增一条规则 */
export function alAddRule(t: 'one' | 'diff'): void {
  if (market.alerts.length >= ALMAX) return
  market.alerts.push({
    id: market.alSeq++,
    t,
    on: true,
    c1: market.watch[0] || '',
    c2: market.watch[1] || market.watch[0] || '',
    dir: 'ge',
    th: '',
  })
  alSaveCfg()
}

/** 删除一条规则 */
export function alDelRule(id: number): void {
  market.alerts = market.alerts.filter((r) => r.id !== id)
  alSaveCfg()
}

/** 是否存在启用的规则 */
export function alEnabled(): boolean {
  for (const r of market.alerts) {
    if (r.on && alNum(r.th) != null) return true
  }
  return false
}

/** 命中提醒的基金（用于表格行高亮） */
export function alHotMap(): Record<string, boolean> {
  const m: Record<string, boolean> = {}
  for (const r of market.alerts) {
    if (!r.on || r.t !== 'one' || !r.c1) continue
    const th = alNum(r.th)
    if (th == null) continue
    const rr = alRate(r.c1)
    if (!rr) continue
    const hit = r.dir === 'ge' ? rr.v > th : rr.v < th
    if (hit) m[r.c1] = true
  }
  return m
}

/** 从本地读取规则（含旧格式迁移与首次默认两条） */
export function alInit(): void {
  let hasRaw = false
  try {
    const raw = localStorage.getItem(ALKEY)
    if (raw) {
      hasRaw = true
      const o = JSON.parse(raw) as { rules?: Partial<AlertRule>[]; code1?: string; a?: string; t1?: number | string; t2?: number | string; on1?: boolean; on2?: boolean; dir1?: string; dir2?: string; b?: string }
      if (o.rules && o.rules.length) {
        market.alerts = o.rules.slice(0, ALMAX).map((r) => ({
          id: alRuleId(r.id),
          t: r.t === 'diff' ? ('diff' as const) : ('one' as const),
          on: !!r.on,
          c1: alValidCode(r.c1) ? (r.c1 as string) : '',
          c2: alValidCode(r.c2) ? (r.c2 as string) : '',
          dir: r.dir === 'le' ? ('le' as const) : ('ge' as const),
          th: r.th == null ? '' : String(r.th),
        }))
      } else if (o.code1 || o.a) {
        if (alNum(o.t1) != null || o.on1) {
          market.alerts.push({
            id: market.alSeq++,
            t: 'one',
            on: o.on1 !== false,
            c1: alValidCode(o.code1) ? (o.code1 as string) : '',
            c2: '',
            dir: o.dir1 === 'le' ? 'le' : 'ge',
            th: o.t1 == null ? '' : String(o.t1),
          })
        }
        if (alNum(o.t2) != null || o.on2) {
          market.alerts.push({
            id: market.alSeq++,
            t: 'diff',
            on: o.on2 !== false,
            c1: alValidCode(o.a) ? (o.a as string) : '',
            c2: alValidCode(o.b) ? (o.b as string) : '',
            dir: o.dir2 === 'le' ? 'le' : 'ge',
            th: o.t2 == null ? '' : String(o.t2),
          })
        }
      }
    }
  } catch {
    /* ignore */
  }
  if (!hasRaw) {
    market.alerts = [
      { id: market.alSeq++, t: 'one', on: true, c1: '', c2: '', dir: 'ge', th: '' },
      { id: market.alSeq++, t: 'diff', on: true, c1: '', c2: '', dir: 'ge', th: '' },
    ]
  }
}

/** 打开/关闭提醒面板 */
export function alOpen(): void {
  // 规则里的代码保持在自选内
  const first = market.watch[0] || ''
  const second = market.watch[1] || first
  for (const r of market.alerts) {
    r.c1 = alWatchCode(r.c1, first)
    if (r.t === 'diff') r.c2 = alWatchCode(r.c2, second)
  }
  ui.sheet = 'alert'
}

export function alCloseSheet(): void {
  if (ui.sheet === 'alert') ui.sheet = ''
}

/** 保存按钮：保存、关闭、提示并立即判定一次 */
export function alSave(): void {
  for (const r of market.alerts) {
    const f = parseFloat(r.th)
    if (isNaN(f)) r.th = ''
    else r.th = String(Math.max(-100, Math.min(100, Math.round(f * 100) / 100)))
  }
  alSaveCfg()
  if (ui.sheet === 'alert') ui.sheet = ''
  market.alFired = {}
  toastLocal(alEnabled() ? '提醒已开启' : '提醒已关闭')
  setTimeout(checkAlerts, 800)
}

// 避免与 ui.ts 循环依赖：这里直接改 toast 状态
import { ui as uiState } from './state'

let toastTimer: ReturnType<typeof setTimeout> | null = null

function toastLocal(msg: string): void {
  uiState.toastMsg = msg
  uiState.toastOn = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    uiState.toastOn = false
  }, 1800)
}

/** 轮询后检查提醒是否触发（5 分钟内同一条件不重复弹） */
export function checkAlerts(): void {
  if (!alEnabled() || !market.watch.length) return
  const now = Date.now()
  const msgs: string[] = []
  const CD = 5 * 60 * 1000
  const fire = (key: string, text: string): void => {
    if (market.alFired[key] && now - market.alFired[key] < CD) return
    market.alFired[key] = now
    msgs.push(text)
  }
  const roman = ['①', '②', '③', '④', '⑤']
  for (let i = 0; i < market.alerts.length; i++) {
    const r = market.alerts[i]
    if (!r.on) continue
    const th = alNum(r.th)
    if (th == null) continue
    const cmp = r.dir === 'le' ? '&lt; ' : '&gt; '
    if (r.t === 'diff') {
      if (!r.c1 || !r.c2 || r.c1 === r.c2) continue
      const ra = alRate(r.c1)
      const rb = alRate(r.c2)
      if (!ra || !rb) continue
      const d = ra.v - rb.v
      const hitD = r.dir === 'ge' ? d > th : d < th
      if (!hitD) continue
      let extra = ''
      if (ra.byNav || rb.byNav) {
        extra = '<br><span style="font-size:11px;color:#8b929c">（' + F.escLink(alName(ra.byNav ? r.c1 : r.c2)) + ' 无实时溢价率，按净值溢价率计算）</span>'
      }
      fire(
        'r' + r.id + ':' + r.c1 + ':' + r.c2 + ':' + r.dir + ':' + th,
        roman[i] + ' <b>' + F.escLink(alName(r.c1)) + ' ' + F.esc(r.c1) + '</b> − <b>' + F.escLink(alName(r.c2)) + ' ' + F.esc(r.c2) + '</b><br>两者价差 <b>' + d.toFixed(2) + ' %</b>（' + ra.v.toFixed(2) + '% vs ' + rb.v.toFixed(2) + '%） ' + cmp + th + ' %' + extra,
      )
    } else {
      if (!r.c1) continue
      const r1 = alRate(r.c1)
      if (!r1) continue
      const hit1 = r.dir === 'ge' ? r1.v > th : r1.v < th
      if (!hit1) continue
      fire('r' + r.id + ':' + r.c1 + ':' + r.dir + ':' + th, roman[i] + ' <b>' + F.escLink(alName(r.c1)) + ' ' + F.esc(r.c1) + '</b><br>' + (r1.byNav ? '净值溢价率（无实时值，按净值算）' : '实时溢价率') + ' <b>' + r1.v.toFixed(2) + '%</b> ' + cmp + th + '%')
    }
  }
  if (msgs.length) {
    ui.alDlgTitle = '溢价提醒 · ' + market.quoteTime
    ui.alDlgLines = msgs
    ui.alDlgOpen = true
  }
}
