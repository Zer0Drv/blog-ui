<!-- Vue Bits SpotlightCard, Copyright (c) 2025 David Haz. See ../LICENSE.md.
     https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/SpotlightCard/SpotlightCard.vue
     The deck uses the circular spotlight, masked edge and press flare on a native article link. -->
<template>
  <a ref="card" class="spotlight-card" :style="stops" @pointerenter="move" @pointermove="move"
    @pointerleave="leave" @pointerdown="press" @pointerup="release" @pointercancel="leave"
    @focus="focus" @blur="blur">
    <slot />
    <span class="spotlight-card__light" aria-hidden="true" />
    <span class="spotlight-card__edge" aria-hidden="true" />
  </a>
</template>

<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from 'vue'

const props = defineProps<{ still?: boolean }>()
const card = useTemplateRef<HTMLAnchorElement>('card')

// Vue Bits samples a softened Gaussian for the fill and a softer falloff for the foil rim.
function falloff(softness: number) {
  const core = (1 - softness) ** 1.5 * .85
  const stops = ['var(--spotlight-color) 0%']
  for (let i = 0; i <= 14; i++) {
    const t = core + (1 - core) * i / 14
    const g = (t - core) / (1 - core)
    const smooth = 1 - g * g * (3 - 2 * g)
    const glow = Math.exp(-4.6 * g * g) * (1 - g ** 6)
    const alpha = (smooth + (glow - smooth) * softness) * 100
    stops.push(`color-mix(in srgb, var(--spotlight-color) ${alpha.toFixed(2)}%, transparent) ${(t * 100).toFixed(2)}%`)
  }
  return stops.join(', ')
}

const stops = { '--spotlight-fill': falloff(.7), '--spotlight-edge': falloff(1) }
const state = { x: 0, y: 0, presence: 0, flare: 0 }
const pointer = { x: 0, y: 0, active: false, pressed: false }
let focused = false
let frame = 0
let last = 0

function tick(now: number) {
  frame = 0
  const root = card.value
  if (!root) return
  const dt = Math.min(.05, Math.max(.001, (now - last) / 1000))
  last = now
  const presence = Number(pointer.active || focused)
  const flare = Number(pointer.pressed && !props.still)
  const centered = props.still || !pointer.active
  const x = centered ? root.clientWidth / 2 : pointer.x
  const y = centered ? root.clientHeight * .42 : pointer.y
  const follow = props.still || state.presence < .02 ? 1 : 1 - Math.exp(-dt / .075)
  const fade = props.still ? 1 : 1 - Math.exp(-dt / (presence > state.presence ? .1 : .32))
  state.x += (x - state.x) * follow
  state.y += (y - state.y) * follow
  state.presence += (presence - state.presence) * fade
  state.flare += (flare - state.flare) * (props.still ? 1 : 1 - Math.exp(-dt / (flare ? .05 : .28)))
  if (Math.abs(state.presence - presence) < .002) state.presence = presence
  if (Math.abs(state.flare - flare) < .002) state.flare = flare

  const boost = 1 + .7 * state.flare
  root.style.setProperty('--spotlight-x', `${state.x.toFixed(1)}px`)
  root.style.setProperty('--spotlight-y', `${state.y.toFixed(1)}px`)
  root.style.setProperty('--spotlight-size', `${(128 * (1 + .2 * state.flare)).toFixed(1)}px`)
  root.style.setProperty('--spotlight-presence', `${Math.min(1.5, state.presence * boost)}`)
  if (Math.abs(x - state.x) > .1 || Math.abs(y - state.y) > .1 || state.presence !== presence || state.flare !== flare) {
    frame = requestAnimationFrame(tick)
  }
}

function wake() {
  if (!frame) {
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
}

function move(event: PointerEvent) {
  if (!event.isPrimary || (event.pointerType === 'touch' && !pointer.pressed)) return
  // The deck's decorative children pass hits to the link. offsetX/Y stay local
  // even when the arc rotates or scales the card under the pointer.
  pointer.x = event.offsetX
  pointer.y = event.offsetY
  pointer.active = true
  wake()
}

function press(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  pointer.pressed = true
  move(event)
}

function release(event: PointerEvent) {
  pointer.pressed = false
  if (event.pointerType !== 'mouse') pointer.active = false
  wake()
}

function leave() {
  pointer.active = false
  pointer.pressed = false
  wake()
}

function focus() {
  focused = Boolean(card.value?.matches(':focus-visible'))
  wake()
}

function blur() {
  focused = false
  wake()
}

watch(() => props.still, () => { if (state.presence || pointer.active || focused) wake() })
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<style scoped>
.spotlight-card {
  --spotlight-color: #ffda96;
  --spotlight-strength: .23;
  isolation: isolate;
}
:root[data-theme='light'] .spotlight-card { --spotlight-color: #f6c26b; --spotlight-strength: .29; }
.spotlight-card__light, .spotlight-card__edge {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(circle var(--spotlight-size, 128px) at var(--spotlight-x, 50%) var(--spotlight-y, 42%), var(--spotlight-fill));
}
.spotlight-card__light { z-index: 1; opacity: calc(var(--spotlight-presence, 0) * var(--spotlight-strength)); }
.spotlight-card__edge {
  z-index: 3;
  padding: 2px;
  opacity: calc(var(--spotlight-presence, 0) * .9);
  background: radial-gradient(circle calc(var(--spotlight-size, 128px) * .6) at var(--spotlight-x, 50%) var(--spotlight-y, 42%), var(--spotlight-edge));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
</style>
