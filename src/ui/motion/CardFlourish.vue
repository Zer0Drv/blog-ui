<template>
  <canvas ref="canvas" class="card-flourish" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'
import { engraveDeck } from './cardDeck'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean; release?: number }>(), {
  progress: 0, paused: false, release: 0
})
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let redraw: (() => void) | undefined
let dispose: (() => void) | undefined

function ease(value: number, from: number, to: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function mix(from: number, to: number, weight: number) { return from + (to - from) * weight }

function pose(index: number, progress: number, time: number, width: number, height: number, aftermath: number) {
  const compact = width < 710
  const cardWidth = compact ? Math.min(65, Math.max(43, width * .124)) : Math.min(116, Math.max(70, width * .081))
  const travel = ease(progress, .025 + index * .015, .58 + index * .015)
  const landing = ease(progress, .70 + index * .012, .965)
  const fan = 1 - landing
  const crossing = Math.sin(Math.PI * travel)
  const indexFromMiddle = index - 1
  const endX = mix(mix(compact ? .76 : .735, compact ? .18 : .16, travel), .50, landing)
  const endY = mix(mix(compact ? .39 : .64, compact ? .35 : .54, travel) - crossing * .135, .46, landing)
  const turn = index === 2 ? 1 : 0
  const card = {
    x: width * endX + fan * (indexFromMiddle * cardWidth * (.57 + crossing * .28) + Math.sin(time * .69 + index) * 2.4),
    y: height * endY + fan * (Math.abs(indexFromMiddle) * cardWidth * .085 + Math.sin(time * .91 + index * .79) * 4.1),
    width: cardWidth * mix(1 - crossing * .1, 1.12, landing),
    roll: fan * (indexFromMiddle * .33 - .10 + crossing * (indexFromMiddle * .26 - .56) + Math.sin(time * .61 + index * 1.2) * .021),
    pitch: fan * (.07 + Math.sin(time * .64 + index) * .04 + crossing * .13),
    yaw: Math.PI * (turn + travel * 2 + landing * (turn ? 1 : 2))
      + fan * (indexFromMiddle * .085 + Math.sin(time * .57 + index) * .038),
    alpha: index === 2 ? 1 : 1 - ease(progress, .79, .935)
  }
  // Once the ace breaks the mirror the three loose cards drift to different wings.
  if (aftermath > 0) {
    const orbit = time * (.29 + index * .07) + index * 2.1
    const restX = [.14, .87, .79][index] + Math.sin(orbit) * .038
    const restY = [.34, .26, .76][index] + Math.cos(orbit * 1.2) * .045
    card.x = mix(card.x, restX * width, aftermath)
    card.y = mix(card.y, restY * height, aftermath)
    card.width *= 1 - .29 * aftermath
    card.roll += aftermath * (Math.sin(orbit) * .28 + (index - 1) * .42)
    card.yaw += aftermath * ((index - 1) * 1.15 + Math.sin(orbit) * .52)
    card.pitch += aftermath * Math.cos(orbit) * .24
    card.alpha = mix(card.alpha, index === 2 ? .72 : .53, aftermath)
  }
  return card
}

type CardPose = ReturnType<typeof pose>
type Point = { x: number; y: number }

function paintCard(ctx: CanvasRenderingContext2D, card: CardPose, face: HTMLCanvasElement, back: HTMLCanvasElement, lamp: number) {
  const cy = Math.cos(card.yaw), sy = Math.sin(card.yaw)
  const cx = Math.cos(card.pitch), sx = Math.sin(card.pitch)
  const cz = Math.cos(card.roll), sz = Math.sin(card.roll)
  const front = cy >= 0
  const texture = front ? face : back
  const focalLength = card.width * 4
  // Reverse the surface coordinates on the far side so its engraving reads correctly.
  function project(u: number, v: number): Point {
    const x = ((front ? u : 1 - u) - .5) * card.width
    const y = (v - .5) * card.width * 1.4
    const eye = focalLength / (focalLength - y * sx + x * sy * cx)
    const posedX = x * cy
    const posedY = y * cx + x * sy * sx
    return { x: card.x + eye * (posedX * cz - posedY * sz), y: card.y + eye * (posedX * sz + posedY * cz) }
  }
  const outline = new Path2D()
  const move = (u: number, v: number) => { const p = project(u, v); outline.moveTo(p.x, p.y) }
  const line = (u: number, v: number) => { const p = project(u, v); outline.lineTo(p.x, p.y) }
  const curve = (u: number, v: number, toU: number, toV: number) => {
    const control = project(u, v), end = project(toU, toV)
    outline.quadraticCurveTo(control.x, control.y, end.x, end.y)
  }
  move(.06, 0); line(.94, 0); curve(1, 0, 1, .043)
  line(1, .957); curve(1, 1, .94, 1); line(.06, 1); curve(0, 1, 0, .957)
  line(0, .043); curve(0, 0, .06, 0); outline.closePath()
  ctx.save()
  ctx.globalAlpha *= card.alpha
  ctx.save()
  ctx.translate(2.5, 5)
  ctx.fillStyle = '#1c0d2280'
  ctx.fill(outline)
  ctx.restore()
  const upper = project(.04, .04), lower = project(.91, .94)
  const edge = ctx.createLinearGradient(upper.x, upper.y, lower.x, lower.y)
  edge.addColorStop(0, '#fff1bc')
  edge.addColorStop(.27, '#986944')
  edge.addColorStop(.53, '#f5da96')
  edge.addColorStop(.70, '#77513e')
  edge.addColorStop(1, '#e1b89a')
  ctx.strokeStyle = edge
  ctx.lineWidth = 1.8 + Math.abs(sy) * 2
  ctx.stroke(outline)
  if (Math.abs(cy) > .009) {
    ctx.save()
    ctx.clip(outline)
    // Narrow affine strips approximate the varying perspective across the plane.
    // The slight overlap fills the antialiased joints during a steep turn.
    const projectedWidth = card.width * Math.abs(cy)
    const strips = Math.abs(sy) < .15 || projectedWidth < 4 ? 1 : 10
    const overlap = 1.6 * texture.width / projectedWidth
    for (let i = 0; i < strips; i++) {
      const u = i / strips
      const a = project(u, 0), b = project(u + 1 / strips, 0), d = project(u, 1)
      const gutter = Math.min(overlap, (1 - u) * texture.width - texture.width / strips)
      const pixels = texture.width / strips + Math.max(0, gutter)
      ctx.save()
      ctx.transform(b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y, a.x, a.y)
      ctx.drawImage(texture, u * texture.width, 0, pixels, texture.height, 0, 0, pixels * strips / texture.width, 1)
      ctx.restore()
    }
    const tilt = Math.abs(sy)
    // A moving reflection crosses the engraved face and tightens at grazing angles.
    const phase = .50 + .28 * Math.sin(lamp + card.yaw + card.roll + card.pitch)
    const light = ctx.createLinearGradient(upper.x, upper.y, lower.x, lower.y)
    light.addColorStop(0, 'rgba(70,35,60,.10)')
    light.addColorStop(phase - .19, 'rgba(88,56,74,.12)')
    light.addColorStop(phase - .075, 'rgba(222,195,140,.13)')
    light.addColorStop(phase, `rgba(255,250,217,${front ? .36 : .44})`)
    light.addColorStop(phase + .038, 'rgba(210,229,236,.22)')
    light.addColorStop(phase + .16, 'rgba(249,210,151,.025)')
    light.addColorStop(1, `rgba(46,24,51,${.07 + tilt * .23})`)
    ctx.fillStyle = light
    ctx.fill(outline)
    ctx.restore()
  }
  ctx.restore()
}

onMounted(() => {
  const element = canvas.value
  const ctx = element?.getContext('2d')
  if (!element || !ctx) return
  const deck = engraveDeck()
  let width = 0, height = 0, clock = 0, frame = 0, lastFrame = 0
  let progress = props.progress, aftermath = props.release
  let lamp = 0, pointerLamp = 0
  let dirty: { left: number; top: number; right: number; bottom: number } | undefined
  let visible = true

  function paint() {
    if (!ctx || !width || !height) return
    if (dirty) ctx.clearRect(dirty.left, dirty.top, dirty.right - dirty.left, dirty.bottom - dirty.top)
    dirty = undefined
    const bounds = { left: width, top: height, right: 0, bottom: 0 }
    for (let i = 0; i < 3; i++) {
      const card = pose(i, progress, clock, width, height, aftermath)
      if (card.alpha <= 0) continue
      paintCard(ctx, card, deck.faces[i], deck.back, clock * .78 + lamp + i * .41)
      const pad = card.width * 1.28 + 10
      bounds.left = Math.min(bounds.left, card.x - pad)
      bounds.top = Math.min(bounds.top, card.y - pad)
      bounds.right = Math.max(bounds.right, card.x + pad)
      bounds.bottom = Math.max(bounds.bottom, card.y + pad)
    }
    ctx.globalAlpha = 1
    dirty = bounds
  }

  function paintAt(now: number, force: boolean) {
    if (document.hidden || !visible) return
    const frozen = props.paused || prefersReducedMotion.value
    const elapsed = lastFrame ? (now - lastFrame) / 1000 : 1 / 30
    if (force || frozen || elapsed >= 1 / 30 - .001) {
      lastFrame = now
      if (!frozen) {
        const dt = Math.min(elapsed, .06)
        clock += dt
        progress = props.progress
        aftermath = props.release
        lamp = mix(lamp, pointerLamp, 1 - Math.exp(-dt * 6))
      } else if (prefersReducedMotion.value) {
        progress = 0
        aftermath = 0
      }
      paint()
    }
  }

  function tick(now: number) {
    frame = 0
    paintAt(now, false)
    if (visible && !document.hidden && !props.paused && !prefersReducedMotion.value) frame = requestAnimationFrame(tick)
  }

  function requestPaint() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function resize() {
    if (!element || !ctx) return
    const rect = element.getBoundingClientRect()
    width = Math.max(1, rect.width)
    height = Math.max(1, rect.height)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.8, 2200 / Math.max(width, height))
    element.width = Math.round(width * dpr)
    element.height = Math.round(height * dpr)
    ctx.setTransform(element.width / width, 0, 0, element.height / height, 0, 0)
    dirty = undefined
    requestPaint()
  }
  function wake() {
    cancelAnimationFrame(frame)
    lastFrame = frame = 0
    requestPaint()
  }
  redraw = wake
  const stopPose = watch([() => props.progress, () => props.release], () => {
    if (!props.paused && !prefersReducedMotion.value) paintAt(performance.now(), true)
  }, { flush: 'post' })
  function aimLamp(event: PointerEvent) {
    if (event.pointerType !== 'touch') pointerLamp = (event.clientX / width - .5) * 2.4 + event.clientY / height * .65
  }
  const sizes = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : undefined
  const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  }) : undefined
  sizes?.observe(element)
  observer?.observe(element)
  window.addEventListener('resize', resize, { passive: true })
  window.addEventListener('pointermove', aimLamp, { passive: true })
  document.addEventListener('visibilitychange', wake)
  resize()
  dispose = () => {
    stopPose()
    cancelAnimationFrame(frame)
    sizes?.disconnect()
    observer?.disconnect()
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', aimLamp)
    document.removeEventListener('visibilitychange', wake)
    redraw = undefined
  }
})

watch([() => props.paused, prefersReducedMotion], () => redraw?.())
onBeforeUnmount(() => dispose?.())
</script>

<style scoped lang="less">
.card-flourish {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
