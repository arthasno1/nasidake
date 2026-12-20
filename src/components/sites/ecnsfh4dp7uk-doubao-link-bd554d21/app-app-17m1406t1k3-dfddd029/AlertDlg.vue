<template>
  <div id="alDlg" class="dlg" :class="{ on: ui.alDlgOpen }">
    <div class="dlgbox">
      <div id="alDlgT" class="dlgt">{{ ui.alDlgTitle }}</div>
      <div id="alDlgD" class="dlgd" v-html="linesHtml"></div>
      <div class="dlga"><button class="dlgb pri" id="alDlgOk" type="button" @click="ui.alDlgOpen = false">知道了</button></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { ui } from '@/services/state'

const linesHtml = computed(() => ui.alDlgLines.join('<br>'))
</script>
