<template>
  <router-view />
  <FeedbackHost />
  <MirrorTransition />
  <StageCursor />
  <BitsControlLight />
</template>

<script setup lang="ts">
import MirrorTransition from './ui/motion/MirrorTransition.vue'
import StageCursor from './ui/motion/StageCursor.vue'
import BitsControlLight from './ui/motion/BitsControlLight.vue'
import FeedbackHost from './ui/FeedbackHost.vue'
</script>
