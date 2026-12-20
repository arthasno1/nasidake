/** 顶部功能标签 */
export type TabKey = 'prem' | 'quota' | 'val' | 'com' | 'acc'

/** 市场情绪子面板 */
export type ValKey = 'ndx' | 'sp' | 'vol'

/** 额度子面板 */
export type QuotaCat = 'ndx' | 'sp'

/** 场内分类定义 */
export interface CatDef {
  key: string
  label: string
  codes: string[]
}

/** 场内行情（腾讯 qt.gtimg.cn 解析结果） */
export interface Quote {
  code: string
  name: string
  price: number
  iopv: number
  prev: number
  prem: number | null
  open: number
  high: number
  low: number
  volume: number
  amt: number
  turnover: number
  amplitude: number
  mcap: number
  premiumPct: number
  ts: string
}

/** 期货涨跌统计 */
export interface FutureStat {
  full: number
  since15: number | null
  d15: string
}

/** 指数现货行情 */
export interface IdxQuote {
  px: number
  pct: number
}

/** 天天基金最新净值信息 */
export interface NavInfo {
  n: number
  d: string
  ft: string
  ic: string
  inm: string
  bm: string
}

/** 基金重仓股条目 */
export interface HoldStock {
  fc: string
  code: string
  name: string
  w: number
  mkt: StockMarket
}

/** 基金重仓股数据 */
export interface HoldData {
  stocks: HoldStock[]
  stock: number
  period: string
}

/** 股票所属市场 */
export type StockMarket = 'cn' | 'hk' | 'us'

/** 重仓股实时行情（含盘前/盘后扩展时段） */
export interface StockQuote {
  price: number
  prev: number
  regPrice: number
  extPrice: number
  extPct: number | null
  extTag: string
  extTime: string
  extTs: number
}

/** 场外基金阶段统计 */
export interface StatInfo {
  ret?: number
  te?: number
  y2?: number
  y3?: number
  y5?: number
  y10?: number | null
  since?: number
}

/** 场外基金实时申赎状态 */
export interface QuotaLive {
  s: string
  max: number
  nav: string
  date: string
  endnav: number
  gmdate: string
  link: boolean
}

/** 场外额度原始行（部分字段可选） */
export type QuotaRow = readonly [string, string, number, number, string, number, number, number | null, number, number, string?, number?]

/** 实时/估算溢价明细 */
export interface PremDetail {
  v: number
  estNav?: number
  estimated?: boolean
  holdings?: boolean
  fxUsed?: boolean
  futUsed?: boolean
  closeOnly?: boolean
  mode?: 'index' | 'nav' | 'future'
  navFallback?: boolean
  commodity?: boolean
  hk?: boolean
  us?: boolean
}

/** 历史溢价数据点（近半年） */
export interface HistPoint {
  d: string
  v: number
  c: number
  nav: number
}

/** K 线/分时行（保留给分析型数据） */
export interface KRow {
  d: string
  o: number
  c: number
  h: number
  l: number
  v: number
  raw?: number
}

/** 分钟行情行 */
export interface MinRow {
  t: string
  price: number
  vol: number
  amt: number
}

/** 价格提醒规则 */
export interface AlertRule {
  id: number
  t: 'one' | 'diff'
  on: boolean
  c1: string
  c2: string
  dir: 'ge' | 'le'
  th: string
}

/** 行情详情页数据 */
export interface QuoteFocus {
  code: string
  inWatch: boolean
  holdings: HoldData | null
  histPts: HistPoint[]
  histState: 'loading' | 'ok' | 'empty'
}

/** 指数分时抽屉配置 */
export interface IxCfg {
  name: string
  kw: string
  spot: { code: string; label: string }
  fut: { sym: string; label: string }
}

/** 市场情绪配置 */
export interface ValCfg {
  prefix: string
  name: string
  pxUrl: string
  peUrl: string
  peKey: string
  quote: string
  base: [string, number][]
}

/** 收益率阶段定义 */
export interface RetPeriod {
  k: string
  unit?: string
  n?: number
  ytd?: boolean
}

/** 估值图表数据点 */
export interface ValSeriesPoint {
  t: number
  d: string
  v: number
}

/** 估值走势点 */
export interface ValPoint {
  t: number
  d: string
  px: number
  pe: number | null
}

/** 情绪指标配置 */
export interface VolSeg {
  to: number
  r: string
  t: string
  e: string
  c: string
}

export interface VolCfg {
  key: string
  label: string
  color: string
  fill: string
  url: string
  segs: VolSeg[]
}

/** 情绪实时值 */
export interface VolLive {
  px: number
  pct: number
  hm: string
  live: boolean
  ts: number
}

/** 场内排行行 */
export interface RankRow {
  c: string
  n: string
  t: string
  lj: number | null
  v: Record<string, number | null>
}

/** 收益对比行 */
export interface CompareRow {
  code: string
  name: string
  tag: string
  vals: Record<string, number | null> | null
  failed: boolean
  pending: boolean
}

/** 资讯条目 */
export interface NewsItem {
  title: string
  url: string
  date: string
  mediaName?: string
}

/** 确认弹窗状态 */
export interface ConfirmState {
  open: boolean
  title: string
  desc: string
  okText: string
  onOk: (() => void) | null
}
