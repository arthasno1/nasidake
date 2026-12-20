import type { CatDef, QuotaRow, RetPeriod, ValCfg, VolCfg } from '@/types/market'

import { CATS as CATS_RAW } from './CATS'
import { CMP_COLS as CMP_COLS_RAW } from './CMP_COLS'
import { CPAIR as CPAIR_RAW } from './CPAIR'
import { FEES as FEES_RAW } from './FEES'
import { IXC as IXC_RAW } from './IXC'
import { IX_HOLD_CODE as IX_HOLD_CODE_RAW } from './IX_HOLD_CODE'
import { NAME_FIX as NAME_FIX_RAW } from './NAME_FIX'
import { NAME_SUB as NAME_SUB_RAW } from './NAME_SUB'
import { OTC as OTC_RAW } from './OTC'
import { PE_TTM_SRC as PE_TTM_SRC_RAW } from './PE_TTM_SRC'
import { Q_CHANNEL as Q_CHANNEL_RAW } from './Q_CHANNEL'
import { Q_FUND_EFFECTIVE as Q_FUND_EFFECTIVE_RAW } from './Q_FUND_EFFECTIVE'
import { RET_PERIODS as RET_PERIODS_RAW } from './RET_PERIODS'
import { RET_TITLE as RET_TITLE_RAW } from './RET_TITLE'
import { RKDISP as RKDISP_RAW } from './RKDISP'
import { RKLOF_DELIST as RKLOF_DELIST_RAW } from './RKLOF_DELIST'
import { RKPASSIVE_BAKED as RKPASSIVE_BAKED_RAW } from './RKPASSIVE_BAKED'
import { SPOTC as SPOTC_RAW } from './SPOTC'
import { VOL_CFG as VOL_CFG_RAW } from './VOL_CFG'

/** 场内分类清单 */
export const CATS = CATS_RAW as unknown as CatDef[]

/** 代码 -> 分类 key */
export const CODE_CAT: Record<string, string> = {}
for (const cat of CATS) {
  for (const code of cat.codes) CODE_CAT[code] = cat.key
}

/** 展示名覆盖表 */
export const NAME_FIX = NAME_FIX_RAW as unknown as Record<string, string>

/** 名称替换词 */
export const NAME_SUB = NAME_SUB_RAW as unknown as Record<string, string>

/** 管托费默认值（%） */
export const FEES: Record<string, number> = { ...(FEES_RAW as unknown as Record<string, number>) }

/** 场外纳指额度表 */
export const OTC = OTC_RAW as unknown as QuotaRow[]

/** A/C 份额对照 */
export const CPAIR = CPAIR_RAW as unknown as Record<string, string>

/** 场外标普500额度表 */
export const SPOTC = SPOTC_RAW as unknown as QuotaRow[]

/** 场外全部额度行 */
export const QUOTA_ALL = OTC.concat(SPOTC)

/** 转型基金合同生效日 */
export const Q_FUND_EFFECTIVE = Q_FUND_EFFECTIVE_RAW as unknown as Record<string, string>

/** 公告口径渠道数据 */
export const Q_CHANNEL = Q_CHANNEL_RAW as unknown as Record<string, { lim?: number; dir?: number; limPause?: number; dirPause?: number }>

/** 区间收益阶段 */
export const RET_PERIODS = RET_PERIODS_RAW as unknown as RetPeriod[]

/** 区间收益界面列显示名 -> 东财 title */
export const RET_TITLE = RET_TITLE_RAW as unknown as Record<string, string>

/** 指数分时抽屉配置 */
export const IXC = IXC_RAW as unknown as Record<'ndx' | 'sp' | 'dji', { name: string; kw: string; spot: { code: string; label: string }; fut: { sym: string; label: string } }>

/** 指数抽屉重仓展示对应基金代码 */
export const IX_HOLD_CODE = IX_HOLD_CODE_RAW as unknown as Record<string, string>

/** 纳指100 尾部 PE 快照 */
export const PE_TTM_SRC = PE_TTM_SRC_RAW as unknown as [string, number][]

/** 场内排行展示名快照 */
export const RKDISP = RKDISP_RAW as unknown as Record<string, string>

/** 场内排行被动基金白名单 */
export const RKPASSIVE_SET: Record<string, number> = {}
for (const c of RKPASSIVE_BAKED_RAW as unknown as string[]) RKPASSIVE_SET[c] = 1

/** 场内排行剔除的 LOF 清单 */
export const RKLOF_DELIST_SET: Record<string, number> = {}
for (const c of RKLOF_DELIST_RAW as unknown as string[]) RKLOF_DELIST_SET[c] = 1

/** 情绪指标配置 */
export const VOL_CFG = VOL_CFG_RAW as unknown as VolCfg[]

/** 收益对比列 */
export const CMP_COLS = CMP_COLS_RAW as unknown as { k: string; label: string }[]

/** 场内排行区间键（注册顺序） */
export const RKF = ['Z', 'Y', '3Y', '6Y', '1N', '2N', '3N', '5N', 'JN', 'LN']

/** 场内排行表格列 */
export const RKCOLS = ['price', 'chg', 'prem2', 'amt', 'Z', 'Y', '6Y', 'JN', '1N', '2N', '3N', '5N', '10Y', 'LN']

/** 估值面板配置（纳指100 / 标普500） */
export const VAL_CFGS: Record<'ndx' | 'sp', ValCfg> = {
  ndx: {
    prefix: 'n_',
    name: '纳指100',
    pxUrl: 'https://historyofmarket.com/api/ndx/daily.json',
    peUrl: 'https://historyofmarket.com/api/ndx/forward-pe.json',
    peKey: 'trailing',
    quote: 'usNDX',
    base: PE_TTM_SRC,
  },
  sp: {
    prefix: 's_',
    name: '标普500',
    pxUrl: 'https://historyofmarket.com/api/sp500/price.json',
    peUrl: 'https://historyofmarket.com/api/sp500/forward-pe.json',
    peKey: 'trailing',
    quote: 'usINX',
    base: [],
  },
}

/** 各类 localStorage key（与原站一致） */
export const LS_WATCH = 'fundprem_watch_v2'
export const LS_CAT = 'fundprem_cat_v2'
export const LS_EXT_PREFIX = 'fundprem_ext_'
export const LS_NAV = 'fundnav_v4'
export const LS_FEE = 'fundfee_v1'
export const LS_STAT = 'fundq_stat_v3'
export const LS_Q = 'fundq_cache_v1'
export const LS_HOLD = 'fundhold_v1'
export const RET_CACHE_KEY = 'fund_ret_nav_calc_v5'
export const ALKEY = 'nz_alert_v1'
export const ALMAX = 5
export const RKKEY = 'nz_rank_v4'
export const RKTTL = 6 * 3600 * 1000
export const RKQKEY = 'nz_rank_q_v2'
export const RKQTTL = 5 * 60 * 1000
export const RK10KEY = 'nz_rank_10y_v1'
export const RKTYPEKEY = 'nz_fundtype_v1'
export const CMP_CACHE_PREFIX = 'fund_cmp_ret_v1_'
