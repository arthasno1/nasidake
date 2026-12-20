<template>
  <div :id="'pane' + suffix" :style="{ display: visible ? '' : 'none' }"></div>
</template>

<script setup lang="ts">
defineProps<{
  suffix: 'Com' | 'Acc'
  title: string
  alt: string
  visible: boolean
}>()
</script>
