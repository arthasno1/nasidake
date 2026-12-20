import { reactive } from 'vue'

import { loadFees, poll, saveWatch } from '@/services/core'
import * as F from '@/lib/format'
import type { Quote } from '@/types/market'

import { market } from './state'
import { toast } from './ui'

const W = window as unknown as Record<string, unknown>

/** 联想下拉状态 */
export const sug = reactive({
  open: false,
  items: [] as { code: string; name: string }[],
  tip: '',
})

let sugTimer: ReturnType<typeof setTimeout> | null = null
let sugSeq = 0

/** 名称清理 */
export function cleanName(nm: string): string {
  return String(nm || '')
    .replace(/\(人民币\)|（人民币）/g, '')
    .replace(/人民币/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 还原 \uXXXX 转义 */
function unescU(t: string): string {
  return String(t || '').replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
}

interface HintPart {
  code: string
  name: string
}

/** 收起联想 */
export function hideSug(): void {
  sug.open = false
  sug.items = []
  sug.tip = ''
}

function showEmpty(q: string): void {
  sug.items = []
  sug.tip = /^\d{6}$/.test(q)
    ? '未查到「' + q + '」的场内报价，确认代码无误后可直接按回车或点「添加」'
    : '没找到可场内交易的 ETF/LOF，试试「沪深」「纳指」「标普500」'
  sug.open = true
}

function renderSug(keep: HintPart[], q: string): void {
  if (!keep.length) {
    showEmpty(q)
    return
  }
  sug.items = keep
  sug.tip = ''
  sug.open = true
}

/** 输入框防抖 220ms 后触发联想 */
export function onSugInput(v: string): void {
  const val0 = v.trim()
  sug.open = false
  if (sugTimer) clearTimeout(sugTimer)
  if (!val0) {
    hideSug()
    return
  }
  let val = val0
  if (val.length > 24) val = val.slice(0, 24)
  if (/^[\d]+[\s,，]+/.test(val)) {
    hideSug()
    return
  }
  sugTimer = setTimeout(() => doSearch(val), 220)
}

/** 联想主流程：腾讯 smartbox（ETF/LOF）→ 东财搜索兜底 */
export function doSearch(q: string): void {
  if (!q) {
    hideSug()
    return
  }
  const seq = ++sugSeq
  const sc = document.createElement('script')
  W.v_hint = null
  sc.src = 'https://smartbox.gtimg.cn/s3/?v=2&t=all&q=' + encodeURIComponent(q) + '&_=' + Date.now()
  let done = false
  sc.onload = sc.onerror = (): void => {
    if (done) return
    done = true
    sc.remove()
    if (seq !== sugSeq) return
    const raw = W.v_hint
    W.v_hint = null
    const out: HintPart[] = []
    if (typeof raw === 'string' && raw) {
      const parts = raw.split('^')
      for (const part of parts) {
        const f = part.split('~')
        if (f.length < 5) continue
        const mk = f[0]
        const code = f[1]
        const nm = unescU(f[2])
        const typ = f[4] || ''
        if (!/^(sh|sz|bj)$/.test(mk)) continue
        if (!/ETF|LOF/i.test(typ)) continue
        if (!/^\d{6}$/.test(code)) continue
        if (/现汇|现钞/.test(nm)) continue
        out.push({ code, name: cleanName(nm) })
        if (out.length >= 9) break
      }
    }
    if (out.length) renderSug(out, q)
    else doSearchEM(q, seq)
  }
  document.head.appendChild(sc)
  setTimeout(() => {
    if (!done) sc.onload?.(new Event('load'))
  }, 5000)
}

interface FundSearchRes {
  Datas?: { NAME?: string; CODE?: string; CATEGORYDESC?: string }[]
}

function doSearchEM(q: string, seq: number): void {
  const cb = '_sg' + seq
  W[cb] = (o: FundSearchRes): void => {
    if (seq !== sugSeq) return
    const list = (o && o.Datas) || []
    const seen: Record<string, number> = {}
    const cand: HintPart[] = []
    for (const it of list) {
      const nm = it.NAME || ''
      const code = it.CODE || ''
      if (!/^\d{6}$/.test(code)) continue
      if (seen[code]) continue
      if (it.CATEGORYDESC && it.CATEGORYDESC.indexOf('基金') < 0) continue
      if (/现汇|现钞/.test(nm)) continue
      seen[code] = 1
      cand.push({ code, name: nm })
      if (cand.length >= 12) break
    }
    if (!cand.length) {
      renderSug([], q)
      return
    }
    const fcs = cand.map((x) => F.fullcode(x.code)).filter(Boolean)
    const tag = '_qv' + seq
    let done = false
    W[tag] = (): void => undefined
    const sc = document.createElement('script')
    sc.src = 'https://qt.gtimg.cn/q=' + fcs.join(',') + '&_=' + Date.now()
    sc.onload = sc.onerror = (): void => {
      if (done) return
      done = true
      sc.remove()
      if (seq !== sugSeq) return
      const ok: HintPart[] = []
      for (const c of cand) {
        const fc = F.fullcode(c.code)
        const raw = W['v_' + fc]
        if (typeof raw !== 'string' || raw.length < 30) continue
        const f = raw.split('~')
        ok.push({ code: c.code, name: f[1] || c.name })
        if (ok.length >= 8) break
      }
      renderSug(ok, q)
    }
    document.head.appendChild(sc)
    setTimeout(() => {
      if (!done) sc.onload?.(new Event('load'))
    }, 5000)
  }
  const sc = document.createElement('script')
  sc.src = 'https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx?m=1&key=' + encodeURIComponent(q) + '&callback=' + cb + '&_=' + Date.now()
  sc.onload = () => {
    sc.remove()
  }
  sc.onerror = () => {
    sc.remove()
    setTimeout(() => {
      if (seq === sugSeq && !sug.open) renderSug([], q)
    }, 6000)
  }
  document.head.appendChild(sc)
  setTimeout(() => {
    if (seq === sugSeq && !sug.open) renderSug([], q)
  }, 6000)
}

/** 添加自选（支持逗号/空格批量粘贴 6 位代码） */
export function addCodes(raw: string): void {
  const parts = raw.split(/[,，\s]+/).filter(Boolean)
  let added = 0
  let bad = 0
  for (const p of parts) {
    const fc = F.fullcode(p)
    if (!fc) continue
    const c = F.bare(fc)
    if (!/^\d{6}$/.test(c)) {
      bad++
      continue
    }
    if (market.watch.indexOf(c) === -1 && market.watch.length < 60) {
      market.watch.push(c)
      if (!market.cat[c]) market.cat[c] = 'custom'
      added++
    }
  }
  if (added) {
    saveWatch()
    poll()
    loadFees()
  }
  if (bad) toast('请输入 6 位基金代码')
}

/** 点击联想条目：选中并添加 */
export function pickSug(code: string): void {
  hideSug()
  addCodes(code)
}

/** 兼容：从行情对象取名字 */
export function quoteName(q: Quote | undefined): string {
  return q ? q.name : ''
}
