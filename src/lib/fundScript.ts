/** 天天基金「基金走势」脚本（pingzhongdata）统一加载器 */

import { loadScript } from '@/lib/jsonp'

const W = window as unknown as Record<string, unknown>

/** 净值走势点（x=毫秒时间戳，y=单位净值） */
export interface NavTrendPoint {
  x: number
  y: number
}

/** 脚本里能拿到的数据 */
export interface FundScriptData {
  /** 单位净值走势 */
  trend: NavTrendPoint[]
  /** 累计净值走势 */
  acTrend: [number, number][]
  /** 基金简称 */
  name: string
}

/** 串行队列：同一个脚本会写同名全局变量，不能并发加载 */
let chain: Promise<void> = Promise.resolve()

/** 加载某只基金的 pingzhongdata 脚本（串行执行，读完自动清理全局变量） */
export function loadFundScript(code: string, cb: (data: FundScriptData | null) => void): void {
  chain = chain.then(
    () =>
      new Promise<void>((resolve) => {
        loadScript('https://fund.eastmoney.com/pingzhongdata/' + code + '.js', (ok) => {
          if (!ok) {
            cb(null)
            resolve()
            return
          }
          const trend = (W.Data_netWorthTrend as NavTrendPoint[] | undefined) || []
          const ac = (W.Data_ACWorthTrend as [number, number][] | undefined) || []
          const name = (W.fS_name as string | undefined) || ''
          W.Data_netWorthTrend = undefined
          W.Data_ACWorthTrend = undefined
          W.fS_name = undefined
          cb({ trend, acTrend: ac, name })
          resolve()
        })
      }),
  )
}
