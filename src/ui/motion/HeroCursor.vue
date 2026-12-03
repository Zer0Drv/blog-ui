<!-- Adapted from Vue Bits TargetCursor at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See LICENSE.md. -->
<template>
  <div ref="overlay" class="hero-cursor" aria-hidden="true">
    <span ref="frame" class="hero-cursor__frame">
      <span v-for="corner in corners" :key="corner" class="hero-cursor__corner" :class="'hero-cursor__corner--' + corner" />
    </span>
    <span ref="marker" class="hero-cursor__marker">
      <svg viewBox="0 0 16 16" class="hero-cursor__glyph" fill="none">
        <path d="M8 1.5 14.5 8 8 14.5 1.5 8 8 1.5Z" fill="#102030" stroke="currentColor" stroke-width="1.5" />
        <circle cx="8" cy="8" r="1.5" fill="currentColor" />
      </svg>
    </span>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

type Spring = { x: number; v: number }
type Point = { x: number; y: number }

const corners = ['top-left', 'top-right', 'bottom-right', 'bottom-left']
const actionSelector = 'a[href], button:not(:disabled), [role="button"]:not([aria-disabled="true"])'
const nativeCursorSelector = 'input, textarea, select, label, p, time, .hero-byline, [contenteditable]:not([contenteditable="false"]), [data-native-cursor]'
const overlay = useTemplateRef<HTMLDivElement>('overlay')
const frame = useTemplateRef<HTMLSpanElement>('frame')
const marker = useTemplateRef<HTMLSpanElement>('marker')
const centerX: Spring = { x: 0, v: 0 }
const centerY: Spring = { x: 0, v: 0 }
const halfWidth: Spring = { x: 16, v: 0 }
const halfHeight: Spring = { x: 16, v: 0 }
let host: HTMLElement | undefined
let pointerPreference: MediaQueryList | undefined
let pointer: Point | undefined
let target: Element | null = null
let frameRequest = 0
let previousTime = 0
let pressed = false
let pressedAt = -Infinity
let visible = false

// TargetCursor's two-step damped spring keeps the frame stable when a pointer locks onto a link.
function spring(state: Spring, goal: number, stiffness: number, damping: number, seconds: number) {
  const step = seconds / 2
  for (let index = 0; index < 2; index++) {
    state.v += (stiffness * (goal - state.x) - damping * state.v) * step
    state.x += state.v * step
  }
  return Math.abs(goal - state.x) + Math.abs(state.v) > 0.08
}

function hide() {
  cancelAnimationFrame(frameRequest)
  frameRequest = 0
  previousTime = 0
  pointer = undefined
  target = null
  pressed = false
  pressedAt = -Infinity
  visible = false
  overlay.value?.classList.remove('hero-cursor--visible')
  host?.removeAttribute('data-hero-cursor-active')
}

function draw(now: number) {
  frameRequest = 0
  const layer = overlay.value
  const outline = frame.value
  const glyph = marker.value
  if (!host || !pointer || !layer || !outline || !glyph) return

  const hostBounds = host.getBoundingClientRect()
  const x = pointer.x - hostBounds.left
  const y = pointer.y - hostBounds.top
  if (x < 0 || y < 0 || x > hostBounds.width || y > hostBounds.height) {
    hide()
    return
  }

  const bounds = target?.isConnected ? target.getBoundingClientRect() : null
  let goalX = x
  let goalY = y
  let width = 16
  let height = 16
  if (bounds) {
    const targetX = bounds.left - hostBounds.left + bounds.width / 2
    const targetY = bounds.top - hostBounds.top + bounds.height / 2
    goalX = targetX + (x - targetX) * 0.06
    goalY = targetY + (y - targetY) * 0.06
    width = bounds.width / 2 + 7
    height = bounds.height / 2 + 7
  }
  const pressing = pressed || now - pressedAt < 100
  const squeeze = pressing ? 0.85 : 1
  const dt = previousTime ? Math.min(0.032, (now - previousTime) / 1000) : 1 / 60
  previousTime = now

  if (!visible) {
    Object.assign(centerX, { x, v: 0 })
    Object.assign(centerY, { x: y, v: 0 })
    Object.assign(halfWidth, { x: 16, v: 0 })
    Object.assign(halfHeight, { x: 16, v: 0 })
  }

  const followX = spring(centerX, goalX, 900, 55, dt)
  const followY = spring(centerY, goalY, 900, 55, dt)
  const expandX = spring(halfWidth, width * squeeze, 540, 38, dt)
  const expandY = spring(halfHeight, height * squeeze, 540, 38, dt)
  outline.style.transform = `translate3d(${centerX.x - halfWidth.x}px, ${centerY.x - halfHeight.x}px, 0)`
  outline.style.width = `${halfWidth.x * 2}px`
  outline.style.height = `${halfHeight.x * 2}px`
  glyph.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
  layer.classList.toggle('hero-cursor--locked', Boolean(bounds))
  layer.classList.toggle('hero-cursor--pressed', pressing)

  if (!visible) {
    visible = true
    layer.classList.add('hero-cursor--visible')
    host.setAttribute('data-hero-cursor-active', '')
  }
  if (followX || followY || expandX || expandY || (pressing && !pressed)) wake()
  else previousTime = 0
}

function wake() {
  if (!frameRequest) frameRequest = requestAnimationFrame(draw)
}

function track(element: Element | null) {
  if (!element || !host?.contains(element) || element.closest(nativeCursorSelector) || window.getSelection()?.isCollapsed === false) {
    hide()
    return
  }
  target = element.closest(actionSelector)
  wake()
}

function move(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !pointerPreference?.matches) {
    hide()
    return
  }
  pointer = { x: event.clientX, y: event.clientY }
  track(event.target instanceof Element ? event.target : null)
}

function press(event: PointerEvent) {
  move(event)
  if (pointer && event.button === 0) {
    pressed = true
    pressedAt = performance.now()
  }
}

function release() {
  pressed = false
  if (pointer) wake()
}

function refreshTarget() {
  if (pointer) track(document.elementFromPoint(pointer.x, pointer.y))
}

function preserveSelection() {
  if (pointer && window.getSelection()?.isCollapsed === false) hide()
}

onMounted(() => {
  host = overlay.value?.parentElement ?? undefined
  if (!host?.classList.contains('hero')) return
  pointerPreference = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
  pointerPreference.addEventListener('change', hide)
  host.addEventListener('pointermove', move, { passive: true })
  host.addEventListener('pointerdown', press, { passive: true })
  host.addEventListener('pointerleave', hide)
  window.addEventListener('pointerup', release, { passive: true })
  window.addEventListener('pointercancel', hide)
  window.addEventListener('keydown', hide)
  window.addEventListener('blur', hide)
  window.addEventListener('scroll', refreshTarget, { passive: true, capture: true })
  document.addEventListener('selectionchange', preserveSelection)
  document.addEventListener('visibilitychange', hide)
})

onBeforeUnmount(() => {
  hide()
  pointerPreference?.removeEventListener('change', hide)
  host?.removeEventListener('pointermove', move)
  host?.removeEventListener('pointerdown', press)
  host?.removeEventListener('pointerleave', hide)
  window.removeEventListener('pointerup', release)
  window.removeEventListener('pointercancel', hide)
  window.removeEventListener('keydown', hide)
  window.removeEventListener('blur', hide)
  window.removeEventListener('scroll', refreshTarget, true)
  document.removeEventListener('selectionchange', preserveSelection)
  document.removeEventListener('visibilitychange', hide)
})
</script>

<style scoped lang="less">
.hero-cursor {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: none;
  color: #e7f3ff;
  pointer-events: none;
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  :global(.hero[data-hero-cursor-active]),
  :global(.hero[data-hero-cursor-active] :is(a, button, [role='button'])) { cursor: none; }
  .hero-cursor--visible { display: block; }
}

.hero-cursor__frame, .hero-cursor__marker { position: absolute; top: 0; left: 0; }
.hero-cursor__marker { width: 13px; height: 13px; }
.hero-cursor__glyph { display: block; width: 100%; height: 100%; filter: drop-shadow(0 0 5px #9bdcff90); transition: transform 150ms ease; }
.hero-cursor__corner {
  position: absolute;
  width: 8px;
  height: 8px;
  border-style: solid;
  border-color: currentColor;
  filter: drop-shadow(0 0 5px #80c9feab);
}
.hero-cursor__corner--top-left { top: 0; left: 0; border-width: 1px 0 0 1px; border-radius: 2px 0 0; }
.hero-cursor__corner--top-right { top: 0; right: 0; border-width: 1px 1px 0 0; border-radius: 0 2px 0 0; }
.hero-cursor__corner--bottom-right { right: 0; bottom: 0; border-width: 0 1px 1px 0; border-radius: 0 0 2px; }
.hero-cursor__corner--bottom-left { bottom: 0; left: 0; border-width: 0 0 1px 1px; border-radius: 0 0 0 2px; }
.hero-cursor--locked { color: #9fe9ff; }
.hero-cursor--pressed .hero-cursor__glyph { transform: scale(0.65); }
</style>
