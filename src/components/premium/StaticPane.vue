<template>
  <div :id="'pane' + suffix" :style="{ display: visible ? '' : 'none' }"></div>
</template>

<script setup lang="ts">
defineProps<{
  /** 面板标识：Com / Acc */
  suffix: 'Com' | 'Acc'
  /** 是否显示 */
  visible: boolean
}>()
</script>
