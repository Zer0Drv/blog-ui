<template>
  <span ref="root" class="motion-text" :class="'motion-text--' + mode" :data-playing="playing || undefined" @pointerenter="onHover">
    <span class="motion-text__source">{{ text }}</span>
    <span v-if="playing" :key="text" class="motion-text__effect" aria-hidden="true">
      <EchoText v-if="mode === 'echo'" :text="text" mode="entrance" direction="diagonal" :echoes="3" :offset="7"
        :lag=".18" :blur="0" :duration="590" :click-burst="false" tint="var(--accent)"
        font-size="inherit" font-weight="inherit" />
      <DecryptedText v-else :text="text" animate-on="view" characters="✧✴⋄✦✶⌁"
        :speed="30" :sequential="text.length <= 16" :max-iterations="13" scramble-color="var(--accent)" />
    </span>
  </span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'
import EchoText from './bits/EchoText.vue'
import DecryptedText from './bits/DecryptedText.vue'

const props = withDefaults(defineProps<{ mode: 'echo' | 'decrypt'; text: string; paused?: boolean }>(), { paused: false })
const root = useTemplateRef<HTMLSpanElement>('root')
const playing = ref(false)
let timer: number | undefined
let observer: IntersectionObserver | undefined
let focusHost: Element | null = null
let inView = false
let entered = false

function finish() {
  window.clearTimeout(timer)
  playing.value = false
}

function play() {
  if (props.paused || prefersReducedMotion.value || document.hidden || playing.value || !props.text.trim()) return
  if (props.mode === 'decrypt' && props.text.length > 200) return
  playing.value = true
  timer = window.setTimeout(finish, props.mode === 'echo' ? 880 : 580)
}

function onHover(event: PointerEvent) {
  if (event.pointerType === 'mouse') play()
}

function visibilityChanged() { if (document.hidden) finish() }

onMounted(() => {
  const el = root.value
  if (!el) return
  focusHost = el.closest('a[href],button,[tabindex],summary') ?? el
  focusHost.addEventListener('focusin', play)
  document.addEventListener('visibilitychange', visibilityChanged)
  if (typeof IntersectionObserver !== 'function') return
  observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    if (!inView) finish()
    else if (!entered) {
      entered = true
      play()
    }
  }, { threshold: 0.15 })
  observer.observe(el)
})

watch([() => props.text, () => props.mode], () => {
  finish()
  entered = inView
  if (inView) play()
})
watch([() => props.paused, prefersReducedMotion], finish)
onBeforeUnmount(() => {
  finish()
  observer?.disconnect()
  focusHost?.removeEventListener('focusin', play)
  document.removeEventListener('visibilitychange', visibilityChanged)
})
</script>

<style scoped lang="less">
.motion-text { position: relative; display: inline-block; max-inline-size: 100%; vertical-align: baseline; }
.motion-text[data-playing] .motion-text__source { opacity: 0; }
.motion-text__effect {
  position: absolute; inset: 0; pointer-events: none; user-select: none;

  :deep(.echo-text), :deep(.whitespace-pre-wrap) {
    display: block; line-height: inherit; letter-spacing: inherit; white-space: inherit;
  }
  // Preserve the native line breaks of the original text in each scrambling frame.
  :deep(.whitespace-nowrap) { white-space: inherit; }
  :deep(.relative.inline-block) { display: inline; }
}
@media (prefers-reduced-motion: reduce), (forced-colors: active) {
  .motion-text__effect { display: none; }
  .motion-text[data-playing] .motion-text__source { opacity: 1; }
}
</style>
