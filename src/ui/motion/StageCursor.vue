<!-- Adapted from Vue Bits TargetCursor at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See LICENSE.md. -->
<template>
  <Teleport to="body">
    <div ref="layer" class="stage-cursor" aria-hidden="true">
      <span ref="dust" class="stage-cursor__dust">
        <i v-for="n in 6" :key="n" class="stage-cursor__spark" />
      </span>
      <span ref="cast" class="stage-cursor__cast">
        <svg viewBox="0 0 50 50" fill="none" stroke="currentColor">
          <circle cx="25" cy="25" r="15" stroke-dasharray="23 8.42" />
          <path d="m25 2 2.6 8-2.6 4-2.6-4z m0 46 2.6-8-2.6-4-2.6 4z M2 25l8 2.6 4-2.6-4-2.6z m46 0-8 2.6-4-2.6 4-2.6z"/>
        </svg>
      </span>
      <span ref="frame" class="stage-cursor__frame">
        <svg v-for="corner in corners" :key="corner" class="stage-cursor__corner" :class="'stage-cursor__corner--' + corner" viewBox="0 0 16 16" fill="none">
          <path d="M1.5 14V5l3.5-3.5h9M4.5 10V6l1.5-1.5h4" stroke="currentColor" stroke-width="1.25"/>
          <path d="m3 1 2 2-2 2-2-2z" fill="#fff8cf"/>
        </svg>
      </span>
      <span ref="marker" class="stage-cursor__marker">
        <svg class="stage-cursor__wand" viewBox="0 0 36 36" fill="none">
          <g class="stage-cursor__dial" stroke="#f3c782" stroke-width="1">
            <path d="M2 11a9 9 0 0 1 9-9m9 9a9 9 0 0 1-9 9"/>
            <path d="M1 11h3m7-10v3m7 7h3m-10 7v3"/>
          </g>
          <path d="m13.2 15.2 14.1 15 3-3L15.1 13z" fill="#42253e" stroke="#ffdf97" stroke-width="1.3"/>
          <path d="m22.4 24.1 2-2m3.9 6.4 3 3" stroke="#ffdf97" stroke-width="1.7"/>
          <path d="m11 3.8 2.2 5 5 2.2-5 2.2-2.2 5-2.2-5-5-2.2 5-2.2z" fill="#fff2bf" stroke="#44283d"/>
          <path d="m11 8.7 2.2 2.3-2.2 2.3L8.8 11z" fill="#965077"/>
        </svg>
      </span>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { inject, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { routerKey } from 'vue-router'

type Spring = { position: number; velocity: number }
type Point = { x: number; y: number }

const corners = ['tl', 'tr', 'br', 'bl']
const actions = 'a[href], button, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="switch"]'
const nativeSurfaces = 'input, textarea, select, option, iframe, [contenteditable]:not([contenteditable="false"]), [data-native-cursor], [aria-disabled="true"], :disabled, [draggable="true"], video[controls]'
const layer = useTemplateRef<HTMLDivElement>('layer')
const frame = useTemplateRef<HTMLSpanElement>('frame')
const marker = useTemplateRef<HTMLSpanElement>('marker')
const dust = useTemplateRef<HTMLSpanElement>('dust')
const cast = useTemplateRef<HTMLSpanElement>('cast')
const router = inject(routerKey, null)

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
let trailIndex = 0
let trailPoint: Point | null = null
let trailAt = 0
let unregisterRoute: (() => void) | undefined

function castAt(point: Point) {
  const seal = cast.value
  if (!seal?.animate) return
  seal.style.left = point.x + 'px'
  seal.style.top = point.y + 'px'
  seal.getAnimations().forEach(animation => animation.cancel())
  seal.animate([
    { transform: 'translate(-50%,-50%) scale(.25) rotate(-25deg)', opacity: .88 },
    { transform: 'translate(-50%,-50%) scale(1.13) rotate(12deg)', opacity: 0 }
  ], { duration: 410, easing: 'cubic-bezier(.16,.68,.26,1)' })
}

function leaveSpark(x: number, y: number) {
  const previous = trailPoint
  if (!previous) { trailPoint = { x, y }; return }
  const now = performance.now()
  const dx = x - previous.x, dy = y - previous.y
  const distance = Math.hypot(dx, dy)
  if (now - trailAt < 30 || distance < 12) return
  trailAt = now
  trailPoint = { x, y }
  const stars = dust.value?.children
  if (!stars?.length || distance > 160) return
  const spark = stars[trailIndex++ % stars.length] as HTMLElement
  if (!spark.animate) return
  spark.style.left = x - dx / distance * 11 + 'px'
  spark.style.top = y - dy / distance * 11 + 'px'
  spark.getAnimations().forEach(animation => animation.cancel())
  spark.animate([
    { opacity: .78, transform: 'translate(-50%,-50%) scale(1) rotate(0)' },
    { opacity: 0, transform: 'translate(-50%,2px) scale(.22) rotate(38deg)' }
  ], { duration: 245, easing: 'ease-out' })
}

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
  // Prevent a click imprint resurfacing when the pointer leaves a native input.
  if (pointer) layer.value?.getAnimations?.({ subtree: true }).forEach(animation => animation.cancel())
  pointer = null
  trailPoint = null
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
  // The jewel at (11,11) marks the actual click point on the wand.
  marker.value.style.transform = 'translate3d(' + (x - 11) + 'px,' + (y - 11) + 'px,0)'
  layer.value.classList.toggle('stage-cursor--locked', Boolean(bounds))
  layer.value.classList.toggle('stage-cursor--pressed', pressing)
  layer.value.classList.add('stage-cursor--visible')
  if (!hovered.hasAttribute('data-stage-cursor')) hovered.setAttribute('data-stage-cursor', '')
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
  leaveSpark(x, y)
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
    castAt(pointer)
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
  unregisterRoute = router?.afterEach(() => { void nextTick(refreshTarget) })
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
  unregisterRoute?.()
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

.stage-cursor__frame, .stage-cursor__marker, .stage-cursor__dust { position: absolute; top: 0; left: 0; }
.stage-cursor__marker { width: 36px; height: 36px; }
.stage-cursor__spark {
  position: absolute;
  width: 7px;
  height: 7px;
  opacity: 0;
  background-color: #ebbb74;
  clip-path: polygon(50% 0, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0 50%, 37% 37%);
  &:nth-child(2n) { width: 5px; height: 5px; background-color: #c78daf; }
}
.stage-cursor__cast {
  position: absolute;
  width: 50px;
  height: 50px;
  opacity: 0;
  color: #ffe0a3;
  filter: drop-shadow(0 1px 1px #372037);
  svg { width: 100%; height: 100%; }
}
.stage-cursor__wand {
  display: block;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 1px 1px #1c101f) drop-shadow(0 0 3px #c89d58a0);
  transform-origin: 11px 11px;
  transition: transform 110ms ease-out;
}
.stage-cursor__dial {
  opacity: .5;
  transform-origin: 11px 11px;
  transition: transform 340ms cubic-bezier(.2,.75,.18,1), opacity 180ms;
}
.stage-cursor--locked .stage-cursor__dial { transform: rotate(75deg); opacity: 1; }

.stage-cursor__corner {
  position: absolute;
  box-sizing: border-box;
  width: 8px;
  height: 8px;
  color: #f6d799;
  filter: drop-shadow(0 0 1px #21131e) drop-shadow(0 1px 1px #21131e);
}
.stage-cursor__corner--tl { inset: 0 auto auto 0; }
.stage-cursor__corner--tr { inset: 0 0 auto auto; transform: scaleX(-1); }
.stage-cursor__corner--br { inset: auto 0 0 auto; transform: rotate(180deg); }
.stage-cursor__corner--bl { inset: auto auto 0 0; transform: scaleY(-1); }
.stage-cursor--locked .stage-cursor__corner { width: 14px; height: 14px; }
.stage-cursor--pressed .stage-cursor__wand { transform: rotate(-13deg) scale(.8); }
</style>
