<template>
  <div id="dlg" class="dlg" :class="{ on: ui.confirm.open }" @click="onOverlay">
    <div class="dlgbox">
      <div id="dlgT" class="dlgt">{{ ui.confirm.title }}</div>
      <div id="dlgD" class="dlgd">{{ ui.confirm.desc }}</div>
      <div class="dlga">
        <button class="dlgb" id="dlgNo" type="button" @click="closeConfirm">取消</button>
        <button class="dlgb pri" id="dlgYes" type="button" @click="confirmYes">{{ ui.confirm.okText }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ui } from '@/services/state'
import { closeConfirm, confirmYes } from '@/services/ui'

function onOverlay(e: MouseEvent): void {
  if (e.target === e.currentTarget) closeConfirm()
}
</script>
