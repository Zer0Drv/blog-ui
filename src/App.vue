<template>
  <router-view />
  <FeedbackHost />
  <MirrorTransition />
  <StageCursor />
</template>

<script setup lang="ts">
import MirrorTransition from './ui/motion/MirrorTransition.vue'
import StageCursor from './ui/motion/StageCursor.vue'
import FeedbackHost from './ui/FeedbackHost.vue'
</script>
