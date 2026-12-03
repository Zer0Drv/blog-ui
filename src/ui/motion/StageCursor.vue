<!-- Adapted from Vue Bits TargetCursor at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See LICENSE.md. -->
<template>
  <Teleport to="body">
    <div ref="layer" class="stage-cursor" aria-hidden="true">
      <span ref="frame" class="stage-cursor__frame">
        <span v-for="corner in corners" :key="corner" class="stage-cursor__corner" :class="'stage-cursor__corner--' + corner" />
      </span>
      <span ref="marker" class="stage-cursor__marker">
        <svg class="stage-cursor__wand" viewBox="0 0 28 28" fill="none">
          <path d="m8.9 10.7 12.4 13.2 2.1-2.1-13-12.6z" fill="#351c35" stroke="#ffdf97" stroke-width="1.25" />
          <path d="m17.9 19.8 2.2-2.2" stroke="#ffdf97" stroke-width="1.8" />
          <path d="m7 1 1.55 4.45L13 7l-4.45 1.55L7 13 5.45 8.55 1 7l4.45-1.55z" fill="#fff0b9" stroke="#482c3b" />
        </svg>
      </span>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

type Spring = { position: number; velocity: number }
type Point = { x: number; y: number }

const corners = ['tl', 'tr', 'br', 'bl']
const actions = 'a[href], button, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="switch"]'
const nativeSurfaces = 'input, textarea, select, option, iframe, [contenteditable]:not([contenteditable="false"]), [data-native-cursor], [aria-disabled="true"], :disabled, [draggable="true"], video[controls]'
const layer = useTemplateRef<HTMLDivElement>('layer')
const frame = useTemplateRef<HTMLSpanElement>('frame')
const marker = useTemplateRef<HTMLSpanElement>('marker')

const centerX: Spring = { position: 0, velocity: 0 }
const centerY: Spring = { position: 0, velocity: 0 }
const halfWidth: Spring = { position: 12, velocity: 0 }
const halfHeight: Spring = { position: 12, velocity: 0 }
let preference: MediaQueryList | undefined
let hovered: Element | null = null
let action: Element | null = null
let pointer: Point | null = null
let frameRequest = 0
let previousTime = 0
let pressed = false
let pressedAt = -Infinity

// Two small integration steps keep TargetCursor's spring stable on low-refresh displays.
function spring(state: Spring, goal: number, stiffness: number, damping: number, seconds: number) {
  const step = seconds / 2
  for (let index = 0; index < 2; index++) {
    state.velocity += (stiffness * (goal - state.position) - damping * state.velocity) * step
    state.position += state.velocity * step
  }
  return Math.abs(goal - state.position) + Math.abs(state.velocity) > 0.08
}

function clearHover() {
  hovered?.removeAttribute('data-stage-cursor')
  hovered = null
  action = null
}

function hide() {
  cancelAnimationFrame(frameRequest)
  frameRequest = 0
  previousTime = 0
  pressed = false
  pressedAt = -Infinity
  pointer = null
  clearHover()
  layer.value?.classList.remove('stage-cursor--visible', 'stage-cursor--pressed', 'stage-cursor--locked')
}

function wake() {
  if (!frameRequest) frameRequest = requestAnimationFrame(draw)
}

function draw(now: number) {
  frameRequest = 0
  if (!pointer || !layer.value || !frame.value || !marker.value || !hovered?.isConnected) {
    hide()
    return
  }
  const { x, y } = pointer
  const bounds = action?.getBoundingClientRect()
  const targetX = bounds ? bounds.left + bounds.width / 2 : x
  const targetY = bounds ? bounds.top + bounds.height / 2 : y
  const pressing = pressed || now - pressedAt < 100
  const squeeze = pressing ? 0.82 : 1
  const seconds = previousTime ? Math.min(0.032, (now - previousTime) / 1000) : 1 / 60
  previousTime = now

  const followX = spring(centerX, targetX + (x - targetX) * .06, 900, 55, seconds)
  const followY = spring(centerY, targetY + (y - targetY) * .06, 900, 55, seconds)
  const expandX = spring(halfWidth, (bounds ? bounds.width / 2 + 5 : 12) * squeeze, 540, 38, seconds)
  const expandY = spring(halfHeight, (bounds ? bounds.height / 2 + 5 : 12) * squeeze, 540, 38, seconds)
  frame.value.style.transform = 'translate3d(' + (centerX.position - halfWidth.position) + 'px,' + (centerY.position - halfHeight.position) + 'px,0)'
  frame.value.style.width = halfWidth.position * 2 + 'px'
  frame.value.style.height = halfHeight.position * 2 + 'px'
  // The star at (7,7) in the SVG marks the actual click point.
  marker.value.style.transform = 'translate3d(' + (x - 7) + 'px,' + (y - 7) + 'px,0)'
  layer.value.classList.toggle('stage-cursor--locked', Boolean(bounds))
  layer.value.classList.toggle('stage-cursor--pressed', pressing)
  layer.value.classList.add('stage-cursor--visible')
  hovered.setAttribute('data-stage-cursor', '')
  if (followX || followY || expandX || expandY || (pressing && !pressed)) wake()
  else previousTime = 0
}

function track(element: Element | null, x: number, y: number) {
  if (!element || element.closest(nativeSurfaces)) {
    hide()
    return
  }
  if (element !== hovered) {
    clearHover()
    const cursor = getComputedStyle(element).cursor
    // Keep specialized cursors such as resize handles, drag surfaces and editing tools.
    if (!['auto', 'default', 'pointer'].includes(cursor)) {
      hide()
      return
    }
    hovered = element
    action = element.closest(actions)
  }
  if (!pointer) {
    Object.assign(centerX, { position: x, velocity: 0 })
    Object.assign(centerY, { position: y, velocity: 0 })
    Object.assign(halfWidth, { position: 12, velocity: 0 })
    Object.assign(halfHeight, { position: 12, velocity: 0 })
  }
  pointer = { x, y }
  wake()
}

function move(event: PointerEvent) {
  const selecting = (event.buttons & 1) !== 0 && window.getSelection()?.isCollapsed === false
  if (event.pointerType !== 'mouse' || !preference?.matches || selecting) {
    hide()
    return
  }
  track(event.target instanceof Element ? event.target : null, event.clientX, event.clientY)
}

function over(event: PointerEvent) {
  if (pointer) move(event)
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

function leave(event: PointerEvent) {
  if (!event.relatedTarget) hide()
}

function refreshTarget() {
  if (pointer) track(document.elementFromPoint(pointer.x, pointer.y), pointer.x, pointer.y)
}

function selectionChanged() {
  if (pressed && window.getSelection()?.isCollapsed === false) hide()
}

let listeners: AbortController | undefined
onMounted(() => {
  if (!window.matchMedia) return
  preference = window.matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)')
  listeners = new window.AbortController()
  const options = { signal: listeners.signal, passive: true, capture: true }
  preference.addEventListener('change', hide)
  document.addEventListener('pointermove', move, options)
  document.addEventListener('pointerover', over, options)
  document.addEventListener('pointerdown', press, options)
  document.addEventListener('pointerup', release, options)
  document.addEventListener('pointerout', leave, options)
  document.addEventListener('pointercancel', hide, options)
  document.addEventListener('keydown', hide, options)
  document.addEventListener('scroll', refreshTarget, options)
  document.addEventListener('selectionchange', selectionChanged, options)
  document.addEventListener('visibilitychange', hide, options)
  window.addEventListener('resize', refreshTarget, options)
  window.addEventListener('blur', hide, { signal: listeners.signal })
})

onBeforeUnmount(() => {
  listeners?.abort()
  preference?.removeEventListener('change', hide)
  hide()
})
</script>

<style scoped lang="less">
.stage-cursor {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: none;
  overflow: hidden;
  pointer-events: none;
}

@media (any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) {
  :global([data-stage-cursor]) { cursor: none !important; }
  .stage-cursor--visible { display: block; }
}

.stage-cursor__frame, .stage-cursor__marker { position: absolute; top: 0; left: 0; }
.stage-cursor__marker { width: 28px; height: 28px; }
.stage-cursor__wand {
  display: block;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 1px 1px #1c101f) drop-shadow(0 0 3px #c89d58a0);
  transform-origin: 7px 7px;
  transition: transform 110ms ease-out;
}

.stage-cursor__corner {
  position: absolute;
  box-sizing: border-box;
  width: 6px;
  height: 6px;
  color: #ffe4a6;
  border-style: solid;
  filter: drop-shadow(0 1px 1px #21131e);
}
.stage-cursor__corner--tl { inset: 0 auto auto 0; border-width: 1px 0 0 1px; }
.stage-cursor__corner--tr { inset: 0 0 auto auto; border-width: 1px 1px 0 0; }
.stage-cursor__corner--br { inset: auto 0 0 auto; border-width: 0 1px 1px 0; }
.stage-cursor__corner--bl { inset: auto auto 0 0; border-width: 0 0 1px 1px; }
.stage-cursor--locked .stage-cursor__corner { width: 9px; height: 9px; }
.stage-cursor--pressed .stage-cursor__wand { transform: rotate(-13deg) scale(.8); }
</style>
