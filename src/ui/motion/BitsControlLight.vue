<!-- Vue Bits SpecularButton and CurvedInput, shared by native, router and portalled controls. See bits/controlOptics.ts. -->
<template>
  <Teleport to="body">
    <svg v-if="frame" class="bits-control-light" aria-hidden="true" focusable="false"
      :width="frame.width" :height="frame.height"
      :style="{ left: frame.left + 'px', top: frame.top + 'px', color: frame.metal }"
      :data-bits-control="frame.field ? 'curved-input' : 'specular-button'">
      <defs>
        <radialGradient :id="id" gradientUnits="userSpaceOnUse" :cx="frame.light.x" :cy="frame.light.y" :r="frame.spread">
          <stop stop-color="currentColor" />
          <stop offset=".4" stop-color="currentColor" stop-opacity=".84" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0" />
        </radialGradient>
      </defs>
      <path v-if="frame.field" :d="frame.arc" fill="none" stroke="currentColor" stroke-width="1.35" />
      <rect v-else x="1" y="1" :width="Math.max(0, frame.width-2)" :height="Math.max(0, frame.height-2)"
        :rx="frame.radius" fill="none" :stroke="'url(#' + id + ')'" stroke-width="1.8" />
    </svg>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useId } from 'vue'
import { curvedFieldLine, specularPoint } from './bits/controlOptics'

const id = useId()
const buttons = 'button,summary,.ui-button,.hero-link,[role="button"],[role="tab"],input:is([type="submit"],[type="reset"],[type="button"])'
const fields = 'textarea,[role="textbox"],[contenteditable="true"],input:not([type="hidden"],[type="checkbox"],[type="radio"],[type="range"],[type="submit"],[type="button"],[type="reset"])'
const selector = buttons + ',' + fields
type Frame = { width: number; height: number; left: number; top: number; radius: number; metal: string
  field: boolean; arc: string; light: { x: number; y: number }; spread: number }
const frame = shallowRef<Frame>()
let dispose: (() => void) | undefined
onMounted(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let pointer: { x: number; y: number } | null = null
  let pending = 0
  let observed: HTMLElement | null = null
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined
  function find(node: Element | null) {
    const el = node?.closest<HTMLElement>(selector)
    return el && !el.matches(':disabled,[aria-disabled="true"]') ? el : null
  }
  function paint() {
    pending = 0
    const hovered = pointer ? find(document.elementFromPoint(pointer.x, pointer.y)) : null
    const focused = find(document.activeElement)
    const el = hovered || (focused?.matches(':focus-visible,' + fields) ? focused : null)
    if (observed !== el) {
      observer?.disconnect()
      observed = el
      if (el) observer?.observe(el)
    }
    if (!el || document.hidden) { frame.value = undefined; return }
    const { width, height, left, top } = el.getBoundingClientRect()
    if (width < 2 || height < 2 || left + width <= 0 || top + height <= 0 || top >= innerHeight || left >= innerWidth) {
      frame.value = undefined
      return
    }
    const css = getComputedStyle(el)
    const radius = Math.min(parseFloat(css.borderTopLeftRadius) || 0, height / 2, width / 2)
    const field = el.matches(fields)
    const follow = hovered && pointer && !reduced.matches
    const light = specularPoint(width, height, radius, follow ? pointer!.x-left : width*.23, follow ? pointer!.y-top : 0)
    frame.value = { width, height, left, top, radius, field, light, spread: Math.min(100, Math.max(28, width*.6)),
      arc: field ? curvedFieldLine(width, height) : '', metal: css.getPropertyValue('--metal').trim() }
  }
  function schedule() { if (!pending) pending = requestAnimationFrame(paint) }
  const abort = new AbortController()
  const options = { capture: true, passive: true, signal: abort.signal }
  function move(e: PointerEvent) {
    const next = e.pointerType !== 'touch' && find(e.target instanceof Element ? e.target : null)
    if (!pointer && !next) return
    pointer = next ? { x: e.clientX, y: e.clientY } : null
    schedule()
  }
  document.addEventListener('pointerover', move, options)
  document.addEventListener('pointermove', move, options)
  document.addEventListener('pointerout', e => {
    if (!e.relatedTarget) { pointer = null; schedule() }
  }, options)
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { pointer = null; schedule() } }, options)
  document.addEventListener('focusin', schedule, options)
  document.addEventListener('focusout', schedule, options)
  document.addEventListener('scroll', schedule, options)
  document.addEventListener('visibilitychange', schedule, options)
  window.addEventListener('resize', schedule, options)
  reduced.addEventListener('change', schedule, options)
  dispose = () => { abort.abort(); observer?.disconnect(); cancelAnimationFrame(pending) }
})
onBeforeUnmount(() => dispose?.())
</script>

<style scoped>
.bits-control-light { position: fixed; z-index: 120; pointer-events: none; overflow: hidden; }
@media (forced-colors: active) { .bits-control-light { display: none; } }
</style>
