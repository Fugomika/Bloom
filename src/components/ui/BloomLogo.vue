<script setup>
defineProps({
  size: { type: [Number, String], default: 32 },
})
</script>

<template>
  <img src="/favicon.svg" :width="size" :height="size" alt="" />
</template>
