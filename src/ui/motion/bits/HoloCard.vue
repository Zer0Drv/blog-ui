<!-- Vue Bits HoloCard (David Haz), gold/rainbow foil. See ../LICENSE.md.
     https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/HoloCard/HoloCard.vue -->
<template>
  <a ref="card" class="holo-card" @pointerenter="move" @pointermove="move" @pointerdown="press"
    @pointerup="release" @pointerleave="leave" @pointercancel="leave" @focus="focus" @blur="leave">
    <span class="holo-card__art">
      <slot name="art" />
      <span ref="foil" class="holo-card__foil" aria-hidden="true" />
    </span>
    <slot />
  </a>
</template>

<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from 'vue'
import type { createHoloFoil } from './holoFoil'

const props = defineProps<{ light: ReturnType<typeof createHoloFoil>; still: boolean }>()
const card = useTemplateRef<HTMLAnchorElement>('card')
const foil = useTemplateRef<HTMLElement>('foil')
let engaged = false
let touchDown = false

function shine(x: number, y: number) {
  if (!foil.value) return
  engaged = true
  props.light.show(foil.value, props.still ? .38 : x, props.still ? .3 : y, props.still || touchDown)
}
function move(event: PointerEvent) {
  const root = card.value
  if (!root || !event.isPrimary || (event.pointerType === 'touch' && !touchDown)) return
  // The art lets pointer events reach the link, keeping the coordinates local
  // even on the tilted cards at either end of the gallery.
  shine(Math.min(1, Math.max(0, event.offsetX / root.clientWidth)), Math.min(1, Math.max(0, event.offsetY / root.clientHeight)))
}
function press(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  touchDown = event.pointerType === 'touch'
  move(event)
}
function release(event: PointerEvent) {
  if (event.pointerType !== 'mouse') leave()
}
function leave() {
  touchDown = false
  engaged = false
  if (foil.value) props.light.hide(foil.value)
}
function focus() {
  if (card.value?.matches(':focus-visible')) shine(.38, .3)
}
watch(() => props.still, () => { if (engaged) shine(.38, .3) })
onBeforeUnmount(leave)
</script>

<style scoped>
.holo-card { isolation: isolate; }
.holo-card__art {
  position: relative; isolation: isolate; display: block; flex: 1 1 auto; min-height: 0; overflow: hidden;
  border: 1px solid var(--metal); border-radius: 4px 4px 0 0; background: var(--surface-raised); pointer-events: none;
}
.holo-card__foil {
  --holo-x: 38%;
  --holo-y: 30%;
  position: absolute; inset: 0; pointer-events: none; mix-blend-mode: screen; opacity: .18;
  background: linear-gradient(119deg, transparent 18%, #8871ba 31%, #4aa8ab 42%, #d4b577 54%, #b45b78 62%, transparent 78%);
  background-size: 240% 180%; background-position: var(--holo-x) var(--holo-y);
  transition: opacity .16s ease-out;
}
.holo-card:focus-visible .holo-card__foil, .holo-card:active .holo-card__foil { opacity: .72; }
@media (hover: hover) { .holo-card:hover .holo-card__foil { opacity: .72; } }
.holo-card__foil :deep(canvas) { display: block; width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) { .holo-card__foil { transition: none; } }
</style>
