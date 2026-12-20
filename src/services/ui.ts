import type { TabKey, ValKey } from '@/types/market'

import { defaultList, loadNavs, loadFees, poll, saveWatch } from './core'
import { closeQuote } from './history'
import { loadStatCache, loadQCache, loadQuota, loadStats } from './quota'
import { ensureEstData, ensureReturns } from './premium'
import { OTC, SPOTC } from '@/data'

import { market, ui } from './state'
import { loadVal, loadVol, loadVolLive } from './val'

let timer: ReturnType<typeof setInterval> | null = null
let toastTimer: ReturnType<typeof setTimeout> | null = null

/** 顶部轻提示（1.8 秒） */
export function toast(msg: string): void {
  ui.toastMsg = msg
  ui.toastOn = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    ui.toastOn = false
  }, 1800)
}

/** 打开通用确认框 */
export function openConfirm(title: string, desc: string, okText: string, cb: () => void): void {
  ui.confirm = { open: true, title, desc, okText, onOk: cb }
}

/** 关闭通用确认框 */
export function closeConfirm(): void {
  ui.confirm.open = false
  ui.confirm.onOk = null
}

/** 点击确认按钮 */
export function confirmYes(): void {
  const cb = ui.confirm.onOk
  closeConfirm()
  cb?.()
}

/** 弹出长按删除菜单 */
export function openLpMenu(code: string, x: number, y: number): void {
  ui.lpCode = code
  ui.lpX = x
  ui.lpY = y
  ui.lpOpen = true
}

/** 关闭长按删除菜单 */
export function closeLpMenu(): void {
  ui.lpOpen = false
  ui.lpCode = ''
}

/** 启动 5 秒行情轮询 */
export function startTimer(): void {
  stopTimer()
  timer = setInterval(poll, 5000)
}

/** 停止行情轮询 */
export function stopTimer(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

/** 自选列表变化后补全各类辅助数据 */
export function afterWatchChange(): void {
  loadNavs()
  ensureEstData()
  loadFees()
  ensureReturns(market.watch)
}

/** 切换顶部功能标签 */
export function switchTab(t: TabKey): void {
  ui.tab = t
  if (t === 'com' || t === 'acc') {
    stopTimer()
    return
  }
  if (t === 'val') {
    stopTimer()
    showVal(ui.valPane || 'ndx')
    return
  }
  if (t === 'quota') {
    stopTimer()
    ui.qKey = 'lim'
    ui.qDir = -1
    if (!market.qDate) loadQCache()
    if (!market.statDate) loadStatCache()
    if (market.qDate !== today()) loadQuota()
    if (market.statDate !== today()) loadStats()
    return
  }
  poll()
  startTimer()
}

function today(): string {
  const d = new Date()
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)
}

/** 市场情绪子面板切换 */
export function showVal(k: ValKey): void {
  ui.valPane = k
  if (k === 'ndx') {
    loadVal('ndx')
    setTimeout(() => {
      loadVal('sp')
    }, 800)
  } else if (k === 'sp') {
    loadVal('sp')
    setTimeout(() => {
      loadVal('ndx')
    }, 800)
  } else {
    loadVol()
    loadVolLive()
  }
}

/** 删除某只自选基金 */
export function removeFund(c: string): void {
  if (!c) return
  market.watch = market.watch.filter((x) => x !== c)
  delete market.cat[c]
  if (market.quoteFocus && market.quoteFocus.code === c) closeQuote()
  saveWatch()
  poll()
  toast('已删除该基金')
}

/** 恢复默认自选清单（20 只内置基金） */
export function resetDefaultList(): void {
  const def = defaultList()
  market.watch = def.list.slice()
  market.cat = { ...def.cat }
  market.filter = 'all'
  saveWatch()
  poll()
  toast('已恢复默认清单，共 ' + def.list.length + ' 只')
}

/** 页面可见性变化时启停轮询 */
export function handleVisibilityChange(): void {
  if (document.hidden) {
    stopTimer()
    return
  }
  if (ui.tab !== 'prem') return
  poll()
  startTimer()
}

/** 顶部元信息：行情时间与数量（按当前标签返回原始文案） */
export function metaTexts(): { left: string; count: string } {
  if (ui.tab === 'quota') {
    const n = ui.qCat === 'sp' ? SPOTC.length : OTC.length
    return { left: market.qDate ? '额度 ' + market.qDate.slice(5) : '额度拉取中', count: '共 ' + n + ' 只' }
  }
  if (ui.tab === 'val') return { left: '估值', count: '近10年' }
  if (ui.tab === 'com' || ui.tab === 'acc') return { left: '', count: '' }
  return { left: '行情 ' + market.quoteTime, count: '共 ' + market.watch.length + ' 只' }
}
