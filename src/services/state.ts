import { reactive } from 'vue'

import { FEES } from '@/data'
import type {
  AlertRule,
  CompareRow,
  ConfirmState,
  HistPoint,
  HoldData,
  IdxQuote,
  NavInfo,
  NewsItem,
  Quote,
  QuoteFocus,
  QuotaCat,
  QuotaLive,
  RankRow,
  StatInfo,
  StockQuote,
  TabKey,
  ValKey,
  ValPoint,
  ValSeriesPoint,
  VolLive,
} from '@/types/market'

/** 股市情绪子面板状态 */
export interface ValState {
  busy: boolean
  ok: boolean
  error: boolean
  raw: { date: string; value: number }[]
  tail: { date: string; value: number | string }[]
  cur: { value: number } | null
  updated: string
  pts: ValPoint[]
  series: ValSeriesPoint[]
  px: number | null
  chg: number | null
  pxTime: string
  peNow: number | null
  temp: number | null
}

/** 场内排行模块状态 */
export interface RankState {
  rows: RankRow[] | null
  all: RankRow[] | null
  ts: number
  loading: boolean
  err: string
  sortKey: string
  sortDir: number
  shown: number
  q: Record<string, [string, number | null, number | null, number, number | null]>
  qts: number
  qloading: number
  qpending: number
  ten: Record<string, number | null>
  tloading: boolean
  tprog: [number, number] | null
  typeMap: Record<string, number> | null
  sub: string
}

/** 收益对比模块状态 */
export interface CompareState {
  mode: 'ndx' | 'sp'
  rows: CompareRow[] | null
  sortKey: string
  sortDir: number
  seq: number
  loading: boolean
  cacheDate: string
  cache: Record<string, Record<string, number | null>>
}

/** 全局行情状态（原站全部全局变量与 data 的对应） */
export interface MarketState {
  loaded: boolean
  watch: string[]
  cat: Record<string, string>
  filter: string
  sortKey: string
  sortDir: number
  quotes: Record<string, Quote>
  quoteTime: string
  status: { show: boolean; cls: string; txt: string }
  ext: Record<string, { hi: number; lo: number }>
  quoteReqBusy: boolean
  quoteReqSeq: number
  quoteReqPending: boolean

  navs: Record<string, NavInfo>
  navDate: string
  navBusy: boolean
  navTried: Record<string, number>

  fees: Record<string, number>
  feeDate: string
  feeBusy: boolean
  feeTried: Record<string, number>

  retPct: Record<string, Record<string, number | null>>
  retLoad: Record<string, number>
  retFailAt: Record<string, number>

  stat: Record<string, StatInfo>
  statDate: string
  stBusy: boolean

  qc: Record<string, QuotaLive>
  qDate: string
  qBusy: boolean

  fut: Record<string, number | null>
  fut15: Record<string, number>
  fut15d: Record<string, string>
  futTs: Record<string, number>
  futBusy: Record<string, boolean>
  futAllBusy: boolean
  futAllTs: number

  idx: { ndx: IdxQuote | null; sp: IdxQuote | null; dji: IdxQuote | null; ts: number; busy: boolean }

  estBars: Record<string, { d: string; o: number; c: number }[]>
  estTs: Record<string, number>
  estBusy: boolean
  estStatus: { us: string; ts: number }
  estFx: string
  estHkFx: string

  holds: Record<string, HoldData>
  holdTs: Record<string, number>
  holdBusy: Record<string, boolean>
  stockQ: Record<string, StockQuote | null>
  stockTs: number
  stockBusy: boolean
  stockExtTs: number
  stockExtBusy: boolean
  stockExtSeq: number

  histCache: Record<string, HistPoint[]>
  seriesLoading: Record<string, ((pts: HistPoint[] | null) => void)[]>

  val: Record<'ndx' | 'sp', ValState>
  volSeries: Record<string, { date: string; value: number | string }[]>
  volLive: Record<string, VolLive>
  volLiveTs: number
  volLiveSeq: number
  volBusy: boolean
  volTs: number

  alerts: AlertRule[]
  alSeq: number
  alFired: Record<string, number>

  rank: RankState
  cmp: CompareState

  quoteFocus: QuoteFocus | null
  qHold: Record<string, HoldData>
  ixHold: Record<string, HoldData>
  ixNews: NewsItem[]
  ixNewsLoading: boolean
  ixSpot: { a: { last: number | null; pct: number | null }; b: { last: number | null; pct: number | null } }
  ixNote: string
  ixFutSym: string
  holdData: HoldData | null
}

/** 界面交互状态（非行情数据） */
export interface UiState {
  tab: TabKey
  valPane: ValKey
  qCat: QuotaCat
  qKey: string
  qDir: number
  qTouched: boolean
  sheet: '' | 'q' | 'idx' | 'rank' | 'cmp' | 'alert'
  ixNewsOpen: boolean
  ixKind: 'ndx' | 'sp' | 'dji' | null
  alDlgOpen: boolean
  alDlgTitle: string
  alDlgLines: string[]
  confirm: ConfirmState
  lpOpen: boolean
  lpCode: string
  lpX: number
  lpY: number
  toastOn: boolean
  toastMsg: string
  ownerStatsOn: boolean
}

/** 全局行情状态单例 */
export const market = reactive<MarketState>({
  loaded: false,
  watch: [],
  cat: {},
  filter: 'all',
  sortKey: 'prem2',
  sortDir: 1,
  quotes: {},
  quoteTime: '',
  status: { show: false, cls: '', txt: '连接中' },
  ext: {},
  quoteReqBusy: false,
  quoteReqSeq: 0,
  quoteReqPending: false,

  navs: {},
  navDate: '',
  navBusy: false,
  navTried: {},

  fees: { ...FEES },
  feeDate: '',
  feeBusy: false,
  feeTried: {},

  retPct: {},
  retLoad: {},
  retFailAt: {},

  stat: {},
  statDate: '',
  stBusy: false,

  qc: {},
  qDate: '',
  qBusy: false,

  fut: { ES: null, NQ: null, YM: null, NK: null, HSI: null, GC: null, SI: null, CL: null, OIL: null, HG: null, NG: null, NID: null, PBD: null, SND: null },
  fut15: {},
  fut15d: {},
  futTs: {},
  futBusy: {},
  futAllBusy: false,
  futAllTs: 0,

  idx: { ndx: null, sp: null, dji: null, ts: 0, busy: false },

  estBars: {},
  estTs: {},
  estBusy: false,
  estStatus: { us: '', ts: 0 },
  estFx: 'whUSDCNY',
  estHkFx: 'whHKDCNY',

  holds: {},
  holdTs: {},
  holdBusy: {},
  stockQ: {},
  stockTs: 0,
  stockBusy: false,
  stockExtTs: 0,
  stockExtBusy: false,
  stockExtSeq: 0,

  histCache: {},
  seriesLoading: {},

  val: {
    ndx: emptyValState(),
    sp: emptyValState(),
  },
  volSeries: {},
  volLive: {},
  volLiveTs: 0,
  volLiveSeq: 0,
  volBusy: false,
  volTs: 0,

  alerts: [],
  alSeq: 1,
  alFired: {},

  rank: {
    rows: null,
    all: null,
    ts: 0,
    loading: false,
    err: '',
    sortKey: '10Y',
    sortDir: -1,
    shown: 120,
    q: {},
    qts: 0,
    qloading: 0,
    qpending: 0,
    ten: {},
    tloading: false,
    tprog: null,
    typeMap: null,
    sub: '',
  },
  cmp: {
    mode: 'ndx',
    rows: null,
    sortKey: 'y3',
    sortDir: -1,
    seq: 0,
    loading: false,
    cacheDate: '',
    cache: {},
  },

  quoteFocus: null,
  qHold: {},
  ixHold: {},
  ixNews: [],
  ixNewsLoading: false,
  ixSpot: { a: { last: null, pct: null }, b: { last: null, pct: null } },
  ixNote: '',
  ixFutSym: '',
  holdData: null,
})

/** 界面交互状态单例 */
export const ui = reactive<UiState>({
  tab: 'prem',
  valPane: 'ndx',
  qCat: 'ndx',
  qKey: 'lim',
  qDir: -1,
  qTouched: false,
  sheet: '',
  ixNewsOpen: false,
  ixKind: null,
  alDlgOpen: false,
  alDlgTitle: '',
  alDlgLines: [],
  confirm: { open: false, title: '', desc: '', okText: '确认', onOk: null },
  lpOpen: false,
  lpCode: '',
  lpX: 0,
  lpY: 0,
  toastOn: false,
  toastMsg: '',
  ownerStatsOn: false,
})

function emptyValState(): ValState {
  return { busy: false, ok: false, error: false, raw: [], tail: [], cur: null, updated: '', pts: [], series: [], px: null, chg: null, pxTime: '', peNow: null, temp: null }
}
