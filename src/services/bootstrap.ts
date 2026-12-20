import { alInit, checkAlerts } from './alerts'
import {
  cleanExtCache,
  loadFeeCache,
  loadFees,
  loadNavCache,
  loadNavs,
  loadWatch,
  poll,
  setPollPreHook,
  setQuoteHook,
} from './core'
import { setLivePFn, setStockQuoteFns } from './history'
import { ensureEstData, ensureReturns, ensureStockExtQuotes, ensureStockQuotes, liveP, loadFutures, loadIdx, retLoadCache } from './premium'
import { loadQCache, loadStatCache } from './quota'
import { market, ui } from './state'
import { handleVisibilityChange, startTimer, stopTimer } from './ui'
import { loadVolLive } from './val'

let inited = false

/** 初始化行情引擎（原站 init() 的等价物，含 5 秒轮询与各数据钩子） */
export function initMarket(): void {
  if (inited) return
  inited = true

  loadWatch()
  cleanExtCache()
  loadFeeCache()
  loadNavCache()
  loadFees()
  loadQCache()
  loadStatCache()
  retLoadCache()
  alInit()

  setQuoteHook(() => {
    loadNavs()
    ensureEstData()
    loadFees()
    ensureReturns(market.watch)
    checkAlerts()
  })
  setLivePFn(liveP)
  setStockQuoteFns(ensureStockQuotes, ensureStockExtQuotes)
  setPollPreHook(() => {
    if (!market.futAllBusy && Date.now() - market.futAllTs > 5000) loadFutures()
    loadIdx()
  })

  document.addEventListener('visibilitychange', handleVisibilityChange)

  poll()
  startTimer()

  // 市场情绪-恐慌指数面板打开时每 5 秒刷新一次期货实时
  setInterval(() => {
    if (ui.tab !== 'val' || ui.valPane !== 'vol') return
    if (Date.now() - market.volLiveTs > 4500) {
      market.volLiveTs = Date.now()
      loadVolLive()
    }
  }, 5000)
}

/** 供验收/调试使用的全局只读接口 */
export function exposeDebug(): void {
  ;(window as unknown as { __nz: unknown }).__nz = {
    state: market,
    ui,
    poll,
  }
}

/** 兼容：手动停止轮询（测试用） */
export function stopMarketTimer(): void {
  stopTimer()
}
