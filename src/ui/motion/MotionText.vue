<!-- Adapted from the Vue Bits EchoText and DecryptedText components at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See LICENSE.md. -->
<template>
  <span ref="root" class="motion-text" :class="'motion-text--' + mode" :data-playing="playing || undefined" @pointerenter="onHover">
    <span class="motion-text__source">{{ text }}</span>
    <template v-if="playing && mode === 'echo'">
      <span v-for="depth in 3" :key="depth" aria-hidden="true" class="motion-text__echo" :style="{ '--depth': depth }">{{ text }}</span>
    </template>
    <span v-if="playing && mode === 'decrypt'" class="motion-text__cipher" aria-hidden="true">
      <span v-for="(cell, index) in cells" :key="index" :data-rune="cell.rune">{{ cell.char }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'

const props = withDefaults(defineProps<{ mode: 'echo' | 'decrypt'; text: string; paused?: boolean }>(), { paused: false })
const root = useTemplateRef<HTMLSpanElement>('root')
const playing = ref(false)
const tick = ref(0)
const steps = 13
const runes = ['✧', '✴', '⋄', '✦', '✶', '⌁']
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
const characters = computed(() => segmenter
  ? Array.from(segmenter.segment(props.text), entry => entry.segment)
  : Array.from(props.text))
const cells = computed(() => {
  const chars = characters.value
  const revealed = Math.floor(chars.length * tick.value / steps)
  return chars.map((char, index) => ({
    char,
    rune: index >= revealed && /[\p{L}\p{N}]/u.test(char) ? runes[(index * 11 + tick.value * 5) % runes.length] : undefined
  }))
})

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
  if (!props.text.trim() || props.paused || prefersReducedMotion.value || document.hidden || playing.value) return
  if (props.mode === 'decrypt' && characters.value.length > 200) return
  tick.value = 0
  playing.value = true
  if (props.mode === 'echo') {
    timer = window.setTimeout(finish, 880)
    return
  }
  function advance() {
    if (++tick.value >= steps) finish()
    else timer = window.setTimeout(advance, 44)
  }
  timer = window.setTimeout(advance, 44)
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
.motion-text {
  position: relative;
  display: inline-block;
  max-inline-size: 100%;
  vertical-align: baseline;
}
.motion-text__source { position: relative; z-index: 1; }
.motion-text__echo, .motion-text__cipher {
  position: absolute;
  inset: 0;
  pointer-events: none;
  user-select: none;
}
.motion-text__echo {
  opacity: 0;
  color: var(--accent, currentColor);
  animation: motion-text-echo calc(430ms + var(--depth) * 140ms) cubic-bezier(.18,.68,.19,1) both;
}
.motion-text__echo:nth-of-type(3) { color: currentColor; }
@keyframes motion-text-echo {
  0% { opacity: 0; transform: translate(calc(.14em * var(--depth)), calc(-.075em * var(--depth))); }
  16% { opacity: calc(.57 - var(--depth) * .09); }
  100% { opacity: 0; transform: translate(0, 0); }
}
.motion-text--decrypt[data-playing] .motion-text__source { opacity: 0; }
.motion-text__cipher span[data-rune] {
  position: relative;
  color: transparent;
  &::after {
    position: absolute;
    inset-inline: 0;
    top: 0;
    overflow: hidden;
    content: attr(data-rune);
    color: var(--accent, #a16a3e);
    text-align: center;
    font-size: .77em;
  }
}
@media (prefers-reduced-motion: reduce), (forced-colors: active) {
  .motion-text__echo, .motion-text__cipher { display: none; }
  .motion-text--decrypt[data-playing] .motion-text__source { opacity: 1; }
}
</style>
