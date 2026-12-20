<template>
  <div id="toast" class="toast" :class="{ on: ui.toastOn }">{{ ui.toastMsg }}</div>
</template>

<script setup lang="ts">
import { ui } from '@/services/state'
</script>
