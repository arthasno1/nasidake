<template>
  <div id="ixsheet" class="sheet" :class="{ on: ui.sheet === 'idx' }">
    <div class="sh-hd">
      <div>
        <div id="ixTitle" class="sh-t">{{ title }}</div>
        <div id="ixSub" class="sh-s">5 分钟一根 · 盘中自动刷新</div>
      </div>
      <div class="sh-x" id="ixClose" @click="closeIdx">×</div>
    </div>
    <div class="sh-bd">
      <div class="ixgrp">
        <div class="ixgh">
          <b id="ixLbA">{{ cfg?.spot.label || '指数' }}</b>
          <button type="button" class="ixnewsbtn" id="ixNewsBtn" @click="openIxNews">资讯</button>
        </div>
        <div class="hstat">
          <div class="k">
            <div id="ixLastA" class="kv" :class="slotA.cls">{{ slotA.lastText }}</div>
            <div class="kl">最新</div>
          </div>
          <div class="k">
            <div id="ixPctA" class="kv" :class="slotA.cls">{{ slotA.pctText }}</div>
            <div class="kl">涨跌幅</div>
          </div>
        </div>
      </div>
      <div class="ixgrp">
        <div class="ixgh"><b id="ixLbB">{{ cfg?.fut.label || '期货' }}</b></div>
        <div class="hstat">
          <div class="k">
            <div id="ixLastB" class="kv" :class="slotB.cls">{{ slotB.lastText }}</div>
            <div class="kl">最新</div>
          </div>
          <div class="k">
            <div id="ixPctB" class="kv" :class="slotB.cls">{{ slotB.pctText }}</div>
            <div class="kl">涨跌幅</div>
          </div>
        </div>
      </div>

      <div id="ixHold" class="qhold">
        <div class="qhold-h">
          <span>十大重仓股<em id="ixHoldMode" class="qhmode" :class="{ on: !!holdMode, rest: holdMode === '休市' }">{{ holdMode }}</em></span>
          <i id="ixHoldPeriod">{{ holdPeriod }}</i>
        </div>
        <div class="qhold-cols"><span></span><span>股票</span><span>持仓占比</span><span>涨跌</span></div>
        <div id="ixHoldList">
          <div v-if="!stocks.length" class="qempty">{{ holdData ? '暂无重仓股数据' : '读取中…' }}</div>
          <template v-else>
            <div v-for="(s, i) in stocks" :key="s.fc + '_' + i" class="qhold-row" :data-qhold="s.fc">
              <span class="qrank">{{ i + 1 }}</span>
              <span class="qnm"><b>{{ s.name || '—' }}</b><span>{{ s.code || '' }}</span></span>
              <span class="qw">{{ Number.isFinite(s.w) ? s.w.toFixed(2) + '%' : '—' }}</span>
              <span class="qchg" :class="stockCls(s.fc)"><b>{{ stockChgText(s.fc) }}</b></span>
            </div>
          </template>
        </div>
      </div>
      <div class="hnote" id="ixNote">{{ market.ixNote }}</div>
    </div>
  </div>

  <div id="ixNewsMask" class="mask ixnewsmask" :class="{ on: ui.ixNewsOpen }" @click="closeIxNews"></div>
  <div id="ixNewsSheet" class="sheet ixnewssheet" :class="{ on: ui.ixNewsOpen }">
    <div class="sh-hd">
      <div>
        <div id="ixNewsTitle" class="sh-t">相关资讯</div>
        <div id="ixNewsSub" class="sh-s">{{ newsSub }}</div>
      </div>
      <div class="sh-x" id="ixNewsClose" @click="closeIxNews">×</div>
    </div>
    <div class="sh-bd">
      <div id="ixNList">
        <div v-if="market.ixNewsLoading" class="ixn-empty">读取中…</div>
        <div v-else-if="!market.ixNews.length" class="ixn-empty">暂无相关资讯</div>
        <template v-else>
          <a v-for="(n, i) in market.ixNews" :key="i" class="ixn" :href="n.url" target="_blank" rel="noopener noreferrer">
            <div class="ixn-t">{{ n.title }}</div>
            <div class="ixn-m">{{ n.date.length >= 16 ? n.date.slice(5, 16) : n.date }}{{ n.mediaName ? ' · ' + n.mediaName : '' }}</div>
          </a>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { IXC } from '@/data'
import * as F from '@/lib/format'
import { closeIdx, closeIxNews, openIxNews } from '@/services/history'
import { stockChgPct } from '@/services/premium'
import { market, ui } from '@/services/state'

interface SlotText {
  lastText: string
  pctText: string
  cls: string
}

function slotFmt(slot: { last: number | null; pct: number | null }): SlotText {
  const last = slot.last
  const pct = slot.pct
  const lastOk = last !== null && Number.isFinite(last)
  const pctOk = pct !== null && Number.isFinite(pct)
  return {
    lastText: lastOk ? (last as number).toFixed(2) : '—',
    pctText: pctOk ? ((pct as number) >= 0 ? '+' : '') + (pct as number).toFixed(2) + '%' : '—',
    cls: pctOk ? ((pct as number) > 0 ? 'up' : (pct as number) < 0 ? 'dn' : '') : '',
  }
}

const cfg = computed(() => (ui.ixKind ? IXC[ui.ixKind] : null))
const title = computed(() => (cfg.value ? cfg.value.name + ' · 行情' : '分时'))
const slotA = computed(() => slotFmt(market.ixSpot.a))
const slotB = computed(() => slotFmt(market.ixSpot.b))
const newsSub = computed(() => (cfg.value ? cfg.value.name + ' · 最新 6 条' : '最新 6 条'))

const holdData = computed(() => market.holdData)
const stocks = computed(() => market.holdData?.stocks || [])

const holdPeriod = computed(() => {
  const h = market.holdData
  if (!h || !h.stocks.length) return '—'
  return h.period ? '报告期 ' + h.period : '最新一期'
})

const holdMode = computed(() => {
  let extTag = ''
  for (const s of stocks.value) {
    const sq = market.stockQ[s.fc]
    if (sq && sq.extTag && !extTag) extTag = sq.extTag
  }
  const info = F.usEtInfo()
  if (!info) return ''
  if (info.state === 'regular') return '盘中'
  if (info.state === 'break' || info.state === 'closed') return '休市'
  return extTag || F.usExtTagText('', info.state)
})

function stockCls(fc: string): string {
  const pctv = stockChgPct(market.stockQ[fc])
  if (pctv === null) return 'flat'
  return pctv > 0 ? 'up' : pctv < 0 ? 'dn' : 'flat'
}

function stockChgText(fc: string): string {
  const pctv = stockChgPct(market.stockQ[fc])
  if (pctv === null) return '—'
  return (pctv > 0 ? '+' : '') + pctv.toFixed(2) + '%'
}
</script>
