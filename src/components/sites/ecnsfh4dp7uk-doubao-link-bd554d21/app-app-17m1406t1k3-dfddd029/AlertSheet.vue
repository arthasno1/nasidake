<template>
  <div id="alSheet" class="sheet" :class="{ on: ui.sheet === 'alert' }" @focusin="onFocusIn">
    <div class="sh-hd">
      <div>
        <div class="sh-t">价格提醒</div>
        <div class="sh-s">盘中每 5 秒判定一次，触发时弹窗提醒</div>
      </div>
      <div class="sh-x" id="alClose" @click="alCloseSheet">×</div>
    </div>
    <div class="sh-bd">
      <div id="alRules">
        <div v-if="!market.alerts.length" class="al-empty">还没有规则，点下面的按钮添加</div>
        <div v-for="(r, i) in market.alerts" :key="r.id" class="alcard" :data-id="r.id">
          <div class="ac-hd">
            <span class="ac-n">{{ i + 1 }}</span>
            <span class="ac-t">{{ r.t === 'diff' ? '两只基金的溢价差' : '单只基金溢价率' }}</span>
            <label class="sw"><input type="checkbox" class="ac-sw" v-model="r.on" @change="alSaveCfg" /><span></span></label>
            <button class="ac-del" :data-del="r.id" @click="alDelRule(r.id)">×</button>
          </div>
          <template v-if="r.t === 'diff'">
            <div class="alform aldiff" :class="{ dis: !r.on }">
              <select class="ac-c1" :value="r.c1 || market.watch[0] || ''" @change="onCodeChange(r, 'c1', $event)">
                <option v-for="c in market.watch" :key="c" :value="c">{{ alName(c) }} {{ c }}</option>
              </select>
              <span class="almo">−</span>
              <select class="ac-c2" :value="r.c2 || market.watch[1] || market.watch[0] || ''" @change="onCodeChange(r, 'c2', $event)">
                <option v-for="c in market.watch" :key="c" :value="c">{{ alName(c) }} {{ c }}</option>
              </select>
            </div>
            <div class="alform alcond2" :class="{ dis: !r.on }">
              <span class="opwrap">
                <select class="ac-op" :value="r.dir || 'ge'" @change="onDirChange(r, $event)">
                  <option value="ge">大于</option>
                  <option value="le">小于</option>
                </select>
              </span>
              <input
                class="ac-th"
                type="number"
                inputmode="decimal"
                step="0.01"
                min="-100"
                max="100"
                placeholder="请输入"
                :value="r.th"
                @input="onThInput(r, $event)"
                @blur="onThBlur(r, $event)"
              />
              <span class="alunit">%</span>
            </div>
          </template>
          <template v-else>
            <div class="alform alinline" :class="{ dis: !r.on }">
              <select class="ac-c1" :value="r.c1 || market.watch[0] || ''" @change="onCodeChange(r, 'c1', $event)">
                <option v-for="c in market.watch" :key="c" :value="c">{{ alName(c) }} {{ c }}</option>
              </select>
              <span class="opwrap">
                <select class="ac-op" :value="r.dir || 'ge'" @change="onDirChange(r, $event)">
                  <option value="ge">大于</option>
                  <option value="le">小于</option>
                </select>
              </span>
              <input
                class="ac-th"
                type="number"
                inputmode="decimal"
                step="0.01"
                min="-100"
                max="100"
                placeholder="请输入"
                :value="r.th"
                @input="onThInput(r, $event)"
                @blur="onThBlur(r, $event)"
              />
              <span class="alunit">%</span>
            </div>
          </template>
        </div>
      </div>
      <div class="aladdwrap">
        <button class="aladd" id="alAddOne" type="button" :disabled="full" @click="alAddRule('one')">＋ 单只基金</button>
        <button class="aladd" id="alAddDiff" type="button" :disabled="full" @click="alAddRule('diff')">＋ 两只溢价差</button>
      </div>
      <div class="alnote">每条规则右侧开关可临时停用；最多 5 条。没有实时溢价率的（如 LOF）自动改用净值溢价率。</div>
      <button class="alsave" id="alSave" type="button" @click="alSave">保存</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { ALMAX } from '@/data'
import { alAddRule, alCloseSheet, alDelRule, alName, alSave, alSaveCfg } from '@/services/alerts'
import { market, ui } from '@/services/state'
import type { AlertRule } from '@/types/market'

const full = computed(() => market.alerts.length >= ALMAX)

function onCodeChange(r: AlertRule, field: 'c1' | 'c2', ev: Event): void {
  const v = (ev.target as HTMLSelectElement).value || ''
  r[field] = v
  alSaveCfg()
}

function onDirChange(r: AlertRule, ev: Event): void {
  const v = (ev.target as HTMLSelectElement).value === 'le' ? 'le' : 'ge'
  r.dir = v
  alSaveCfg()
}

function onThInput(r: AlertRule, ev: Event): void {
  const el = ev.target as HTMLInputElement
  const v = el.value
  if (v === '') return
  const m = v.replace(/^(-?\d*)(\.\d{0,2})?.*$/, (_all, a: string, b?: string) => a + (b || ''))
  const f = parseFloat(m)
  let out = m
  if (!isNaN(f)) {
    if (f > 100) out = '100'
    else if (f < -100) out = '-100'
  }
  if (out !== v) el.value = out
  void r
}

function onThBlur(r: AlertRule, ev: Event): void {
  const el = ev.target as HTMLInputElement
  const f = parseFloat(el.value)
  if (isNaN(f)) {
    el.value = ''
    r.th = ''
    return
  }
  const c = Math.max(-100, Math.min(100, f))
  el.value = String(Math.round(c * 100) / 100)
  r.th = el.value
}

function onFocusIn(ev: Event): void {
  const t = ev.target as HTMLElement | null
  if (!t || !t.tagName) return
  if (t.tagName !== 'INPUT' && t.tagName !== 'SELECT') return
  setTimeout(() => {
    try {
      t.scrollIntoView({ block: 'center', behavior: 'smooth' })
    } catch {
      t.scrollIntoView()
    }
  }, 260)
}
</script>
