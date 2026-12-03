<!-- Vue Bits TargetCursor, David Haz. Upstream spring, spin, click and hover-parallax motion.
     https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Animations/TargetCursor/TargetCursor.vue
     Local adaptations: rotated target geometry, native input handling and engraved artwork. See LICENSE.md. -->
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
        <i v-for="corner in corners" :key="corner" class="stage-cursor__corner" :class="'stage-cursor__corner--' + corner">
          <CursorElementCorner />
        </i>
      </span>
      <span ref="label" class="stage-cursor__label"></span>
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
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { measureCursorTarget } from './cursorGeometry'
import { cursorLabel } from './cursorLabel'
import CursorElementCorner from './CursorElementCorner.vue'

type Spring = { position: number; velocity: number }
type Point = { x: number; y: number }

const corners = ['tl', 'tr', 'br', 'bl']
const actions = 'a[href], button, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="switch"]'
const nativeSurfaces = 'input, textarea, select, option, iframe, [contenteditable]:not([contenteditable="false"]), [data-native-cursor], [aria-disabled="true"], :disabled, [draggable="true"], video[controls]'
const layer = useTemplateRef<HTMLDivElement>('layer')
const frame = useTemplateRef<HTMLSpanElement>('frame')
const marker = useTemplateRef<HTMLSpanElement>('marker')
const label = useTemplateRef<HTMLSpanElement>('label')
const dust = useTemplateRef<HTMLSpanElement>('dust')
const cast = useTemplateRef<HTMLSpanElement>('cast')

const centerX: Spring = { position: 0, velocity: 0 }
const centerY: Spring = { position: 0, velocity: 0 }
const idleRadius = 18
const quarterTurn = Math.PI / 2
const snapFrequency = 4.6 / .2
const snapStiffness = snapFrequency ** 2
const snapDamping = 2 * .62 * snapFrequency
const halfWidth: Spring = { position: idleRadius, velocity: 0 }
const halfHeight: Spring = { position: idleRadius, velocity: 0 }
const rotation: Spring = { position: 0, velocity: 0 }
const pressure: Spring = { position: 0, velocity: 0 }
const radius: Spring = { position: 2, velocity: 0 }
let targetRadius = '0'
let labelObserver: MutationObserver | undefined
let spinSpeed = 0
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

// Keep Target Cursor's 120 Hz spring integration on slower displays as well.
function spring(state: Spring, goal: number, stiffness: number, damping: number, seconds: number) {
  const steps = Math.max(2, Math.ceil(seconds * 120))
  const step = seconds / steps
  for (let index = 0; index < steps; index++) {
    state.velocity += (stiffness * (goal - state.position) - damping * state.velocity) * step
    state.position += state.velocity * step
  }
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
  hovered?.removeAttribute('data-stage-cursor')
  hovered = null
  action = null
  labelObserver?.disconnect()
  label.value?.removeAttribute('data-shown')
  layer.value?.removeAttribute('data-cursor-element')
  spinSpeed = 0
  layer.value?.classList.remove('stage-cursor--visible', 'stage-cursor--pressed', 'stage-cursor--locked')
}

function wake() {
  if (!frameRequest) frameRequest = requestAnimationFrame(draw)
}

function updateTargetLabel() {
  if (!label.value) return
  const text = action ? cursorLabel(action) : ''
  if (text && label.value.textContent !== text) label.value.textContent = text
  label.value.toggleAttribute('data-shown', Boolean(text))
}

function placeLabel(halfW: number, halfH: number) {
  const tag = label.value
  if (!tag?.hasAttribute('data-shown')) return
  const cos = Math.cos(rotation.position), sin = Math.sin(rotation.position)
  const cornerX = centerX.position + halfW * cos + halfH * sin
  const cornerY = centerY.position + halfW * sin - halfH * cos
  const width = tag.offsetWidth, height = tag.offsetHeight
  const right = document.documentElement.clientWidth - width - 6
  const bottom = document.documentElement.clientHeight - height - 6
  const x = cornerX + 6 <= right ? cornerX + 6 : cornerX - width - 6
  const y = cornerY - height - 6 >= 6 ? cornerY - height - 6 : cornerY + 6
  tag.style.transform = `translate3d(${Math.max(6, Math.min(x, right))}px,${Math.max(6, Math.min(y, bottom))}px,0)`
}

function draw(now: number) {
  frameRequest = 0
  if (!pointer || !preference?.matches || !layer.value || !frame.value || !marker.value) {
    hide()
    return
  }
  const { x, y } = pointer
  // A settling card or an opening portal can pass under a stationary mouse.
  if (!selectSurface(document.elementFromPoint(x, y))) return
  const bounds = action ? measureCursorTarget(action) : null
  const pressing = pressed || now - pressedAt < 100
  const seconds = previousTime ? Math.min(.05, (now - previousTime) / 1000) : 1 / 60
  previousTime = now

  const follow = bounds ? snapStiffness : 2200
  const damping = bounds ? snapDamping : 2 * Math.sqrt(follow)
  // TargetCursor enables parallaxOn by default: the locked frame leans 8%
  // from the target center toward the pointer. Scale that gain only on broad
  // controls, so moving across a full row still gives a continuous response.
  const lean = bounds ? Math.min(.08, 28 / Math.max(1, bounds.width, bounds.height)) : 0
  const goalX = bounds ? bounds.centerX + (x - bounds.centerX) * lean : x
  const goalY = bounds ? bounds.centerY + (y - bounds.centerY) * lean : y
  spring(centerX, goalX, follow, damping, seconds)
  spring(centerY, goalY, follow, damping, seconds)
  spring(halfWidth, bounds ? bounds.width / 2 + 6 : idleRadius, snapStiffness, snapDamping, seconds)
  spring(halfHeight, bounds ? bounds.height / 2 + 6 : idleRadius, snapStiffness, snapDamping, seconds)
  spring(pressure, pressing ? 1 : 0, 900, 40, seconds)
  if (bounds) {
    const difference = bounds.angle - rotation.position
    const shortest = Math.atan2(Math.sin(difference), Math.cos(difference))
    spring(rotation, rotation.position + shortest, snapStiffness, snapDamping, seconds)
  } else {
    // Target Cursor's default revolution takes two seconds at full speed.
    spinSpeed += (Math.PI - spinSpeed) * (1 - Math.exp(-seconds * 3))
    rotation.velocity = spinSpeed
    rotation.position += spinSpeed * seconds
  }
  const squeeze = 1 - pressure.position * .14
  const shortEdge = bounds ? Math.min(bounds.width, bounds.height) : 0
  const cssRadius = (parseFloat(targetRadius) || 0) * (targetRadius.includes('%') ? shortEdge / 100 : 1)
  spring(radius, bounds ? Math.min(shortEdge / 2, cssRadius) + 6 : 2, snapStiffness, 2 * snapFrequency, seconds)
  placeLabel(halfWidth.position * squeeze, halfHeight.position * squeeze)
  frame.value.style.borderRadius = Math.max(0, radius.position).toFixed(2) + 'px'
  frame.value.style.setProperty('--corner-size', Math.min(36, Math.max(12, radius.position)).toFixed(2) + 'px')
  frame.value.style.width = Math.max(0, halfWidth.position * 2 * squeeze) + 'px'
  frame.value.style.height = Math.max(0, halfHeight.position * 2 * squeeze) + 'px'
  frame.value.style.transform = `translate3d(${centerX.position}px,${centerY.position}px,0) translate(-50%,-50%) rotate(${rotation.position}rad)`
  // The jewel at (11,11) marks the actual click point on the wand.
  marker.value.style.transform = 'translate3d(' + (x - 11) + 'px,' + (y - 11) + 'px,0)'
  layer.value.classList.toggle('stage-cursor--locked', Boolean(bounds))
  layer.value.classList.toggle('stage-cursor--pressed', pressing)
  layer.value.classList.add('stage-cursor--visible')
  wake()
}

function selectSurface(element: Element | null) {
  if (!element || element.closest(nativeSurfaces)) {
    hide()
    return false
  }
  if (element !== hovered) {
    hovered?.removeAttribute('data-stage-cursor')
    const cursor = getComputedStyle(element).cursor
    // Keep specialized cursors such as resize handles, drag surfaces and editing tools.
    if (!['auto', 'default', 'pointer'].includes(cursor)) {
      hide()
      return false
    }
    const nextAction = element.closest(actions)
    if (nextAction && !action) {
      // The four idle corners are interchangeable. Use the closest quarter turn
      // so acquisition takes the short path, then adopt the target's own tilt.
      const quarter = Math.round((rotation.position - measureCursorTarget(nextAction).angle) / quarterTurn)
      rotation.position -= quarter * quarterTurn
      if (Math.abs(quarter) % 2) {
        const width = { ...halfWidth }
        Object.assign(halfWidth, halfHeight)
        Object.assign(halfHeight, width)
      }
      spinSpeed = 0
    }
    hovered = element
    if (nextAction !== action) {
      action = nextAction
      if (layer.value && action) {
        const kind = action.matches('a[href]:not([role="button"]), [role="link"]') ? 'leaf' : 'flame'
        // Adjacent links can exchange hover without a single idle frame.
        // Restart the growth on each new link, even after the previous vine settled.
        if (kind === 'leaf' && layer.value.dataset.cursorElement === kind) {
          for (const animation of frame.value?.getAnimations({subtree: true}) ?? []) {
            if (animation instanceof CSSAnimation && /^(sprout|trace-vine)/.test(animation.animationName)) animation.currentTime = 0
          }
        }
        layer.value.dataset.cursorElement = kind
      } else {
        layer.value?.removeAttribute('data-cursor-element')
      }
      targetRadius = action ? getComputedStyle(action).borderTopLeftRadius : '0'
      updateTargetLabel()
      labelObserver?.disconnect()
      if (action) labelObserver?.observe(action, {
        childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ['data-cursor-label', 'aria-label', 'aria-labelledby', 'title', 'alt']
      })
    }
    hovered.setAttribute('data-stage-cursor', '')
  }
  return true
}

function track(element: Element | null, x: number, y: number) {
  if (!selectSurface(element)) return
  if (!pointer) {
    Object.assign(centerX, { position: x, velocity: 0 })
    Object.assign(centerY, { position: y, velocity: 0 })
    Object.assign(halfWidth, { position: idleRadius, velocity: 0 })
    Object.assign(halfHeight, { position: idleRadius, velocity: 0 })
    Object.assign(rotation, { position: 0, velocity: 0 })
    Object.assign(pressure, { position: 0, velocity: 0 })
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

function selectionChanged() {
  if (pressed && window.getSelection()?.isCollapsed === false) hide()
}

let listeners: AbortController | undefined
onMounted(() => {
  if (!window.matchMedia) return
  preference = window.matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)')
  labelObserver = new MutationObserver(updateTargetLabel)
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
  document.addEventListener('selectionchange', selectionChanged, options)
  document.addEventListener('visibilitychange', hide, options)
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
  --vine-stem: #997223;
  --leaf-fill: #4e854d;
  --leaf-line: #e2c76f;
  --leaf-tip: #aabb54;
  --flame-rim: #c44a17;
  --flame-outline: #854125;
  --flame-gold: #f9a134;
  --flame-core: #fff0a3;
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: none;
  overflow: hidden;
  pointer-events: none;
}
[data-theme='dark'] .stage-cursor {
  --vine-stem: #e6c36e; --leaf-fill: #82b96d; --leaf-line: #f1dfa3; --leaf-tip: #d9d976;
  --flame-rim: #e36637; --flame-outline: #ec9b58; --flame-gold: #ffc150; --flame-core: #fff1b3;
}

@media (any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) {
  :global([data-stage-cursor]) { cursor: none !important; }
  .stage-cursor--visible { display: block; }
}

.stage-cursor__frame, .stage-cursor__marker, .stage-cursor__dust { position: absolute; top: 0; left: 0; }
.stage-cursor__frame::before {
  content: ''; position: absolute; inset: 0; border: 1px solid #e7c992; border-radius: inherit;
  opacity: 0; transition: opacity 140ms ease-out;
}
.stage-cursor--locked .stage-cursor__frame::before { opacity: .32; }
.stage-cursor[data-cursor-element='leaf'] .stage-cursor__frame::before { border-color: var(--vine-stem); }
.stage-cursor[data-cursor-element='flame'] .stage-cursor__frame::before { border-color: var(--flame-gold); }
.stage-cursor__label {
  position: absolute; top: 0; left: 0; pointer-events: none; user-select: none;
  width: max-content; max-width: min(26rem, calc(100% - 12px));
  padding: 4px 9px; border: 1px solid var(--metal, #bd975c); border-radius: 4px;
  background: var(--surface, #211a23); color: var(--text, #faf0dc);
  box-shadow: 0 2px 8px #21131e38; font: 600 .78rem/1.4 var(--font-body, sans-serif);
  overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 3; overflow: hidden;
  opacity: 0; visibility: hidden; transition: opacity 140ms ease-out, visibility 0s linear 140ms;
  &[data-shown] { opacity: 1; visibility: visible; transition-delay: 0s; }
}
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
  width: var(--corner-size, 12px);
  height: var(--corner-size, 12px);
  border: solid currentColor;
  border-width: 2px 0 0 2px;
  border-top-left-radius: inherit;
  color: #f6d799;
  filter: drop-shadow(0 0 1px #21131e) drop-shadow(0 1px 1px #21131e);
  transition: border-color 170ms ease-out;
}
.stage-cursor[data-cursor-element='leaf'] .stage-cursor__corner { border-color: color-mix(in srgb, var(--vine-stem) 42%, transparent); }
.stage-cursor[data-cursor-element='flame'] .stage-cursor__corner { border-color: color-mix(in srgb, var(--flame-rim) 50%, transparent); }
.stage-cursor__corner--tl { inset: 0 auto auto 0; }
.stage-cursor__corner--tr { inset: 0 0 auto auto; transform: scaleX(-1); --flame-delay: -290ms; }
.stage-cursor__corner--br { inset: auto 0 0 auto; transform: rotate(180deg); --flame-delay: -120ms; }
.stage-cursor__corner--bl { inset: auto auto 0 0; transform: scaleY(-1); --flame-delay: -410ms; }
.stage-cursor--pressed .stage-cursor__wand { transform: rotate(-13deg) scale(.8); }
</style>
