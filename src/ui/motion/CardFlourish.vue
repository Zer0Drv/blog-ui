<template>
  <canvas ref="canvas" class="card-flourish" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'
import { engraveDeck } from './cardDeck'
import { mirrorCamera, mirrorHit, mirrorImpactAt, mirrorShardsAt } from './mirrorTimeline'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean; release?: number; finaleProgress?: number }>(), {
  progress: 0, paused: false, release: 0, finaleProgress: 0
})
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let redraw: (() => void) | undefined
let dispose: (() => void) | undefined

function ease(value: number, from: number, to: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function mix(from: number, to: number, weight: number) { return from + (to - from) * weight }

function pose(index: number, progress: number, time: number, width: number, height: number, aftermath: number, finale: number, rightEdge: number) {
  const compact = width < 710
  const cardWidth = compact ? Math.min(65, Math.max(43, width * .124)) : Math.min(116, Math.max(70, width * .081))
  const travel = ease(progress, .025 + index * .015, .58 + index * .015)
  const landing = ease(progress, .70 + index * .012, .965)
  const fan = 1 - landing
  const crossing = Math.sin(Math.PI * travel)
  const indexFromMiddle = index - 1
  const endX = mix(mix(compact ? .76 : .735, compact ? .18 : .16, travel), mirrorHit.x, landing)
  const endY = mix(mix(compact ? .39 : .64, compact ? .35 : .54, travel) - crossing * .135, mirrorHit.y, landing)
  const card = {
    x: width * endX + fan * (indexFromMiddle * cardWidth * (.57 + crossing * .28) + Math.sin(time * .69 + index) * 2.4),
    y: height * endY + fan * (Math.abs(indexFromMiddle) * cardWidth * .085 + Math.sin(time * .91 + index * .79) * 4.1),
    width: cardWidth * mix(1 - crossing * .1, 1.12, landing),
    roll: fan * (indexFromMiddle * .33 - .10 + crossing * (indexFromMiddle * .26 - .56) + Math.sin(time * .61 + index * 1.2) * .021),
    pitch: fan * (.07 + Math.sin(time * .64 + index) * .04 + crossing * .13),
    // The sealed card rocks onto its edge. Only the other two turn face up in transit.
    yaw: (index === 2 ? Math.PI + crossing * 1.20 : Math.PI * 2 * (travel + landing))
      + fan * (indexFromMiddle * .085 + Math.sin(time * .57 + index) * .038),
    split: 0,
    alpha: index === 2 ? 1 : 1 - ease(progress, .79, .935)
  }
  if (index === 2 && finale > 0) {
    // Pay out the full half-diagonal beyond the viewport before the throw.
    // The hold is real travel beyond the canvas. No opacity or card-face swap
    // hides the card; the projected back stays turned toward the reader.
    const pull = ease(finale, .23, .55)
    const flightTime = Math.max(0, Math.min(1, (finale - .65) / (mirrorImpactAt - .65)))
    const launch = 1 - (1 - flightTime) ** 1.75
    const wind = pull * (1 - launch)
    const face = ease(finale, .66, .701)
    const afterContact = Math.max(0, finale - mirrorImpactAt)
    const recoil = Math.exp(-29 * afterContact) * Math.sin(afterContact * 109)
    const flying = ease(finale, mirrorImpactAt, .80)
    const tremor = wind * Math.sin(finale * 207) * (compact ? 1.8 : 3.8)
    const parkedX = rightEdge + 2 * card.width + 24
    card.x += (parkedX - card.x) * wind - width * .06 * flying + tremor
    card.y += height * (.33 * wind - .047 * flying) + recoil * 6
    card.width *= 1 + .54 * ease(finale, .02, .23) + .22 * wind - .49 * launch
    card.yaw += Math.PI * face + .23 * wind - .58 * flying
    card.pitch += -.25 * wind + recoil * .19
    card.roll += -.24 * face - .70 * wind + launch * .55 - .92 * flying
    card.split = ease(finale, .26, .52) * (1 - ease(finale, .79, .89)) * (1.5 + 2.2 * Math.abs(Math.sin(finale * 94))) + Math.abs(recoil) * 3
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

function paintCard(ctx: CanvasRenderingContext2D, card: CardPose, face: HTMLCanvasElement, back: HTMLCanvasElement, lamp: number, width: number, height: number) {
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
  const corners = [project(0, 0), project(1, 0), project(1, 1), project(0, 1)]
  const pad = 8 + card.split
  const bounds = {
    left: Math.min(...corners.map(p => p.x)) - pad, right: Math.max(...corners.map(p => p.x)) + pad,
    top: Math.min(...corners.map(p => p.y)) - pad, bottom: Math.max(...corners.map(p => p.y)) + pad
  }
  if (bounds.left >= width || bounds.right <= 0 || bounds.top >= height || bounds.bottom <= 0) return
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
  if (card.split > .04) {
    // Give the card its own separated register, along the diagonal of the throw.
    ctx.save()
    ctx.translate(-card.split, card.split * .52)
    ctx.strokeStyle = '#ed548aac'
    ctx.lineWidth = 2.8
    ctx.stroke(outline)
    ctx.translate(card.split * 2, -card.split * 1.04)
    ctx.strokeStyle = '#71e3eeca'
    ctx.stroke(outline)
    ctx.restore()
  }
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
    // Vue Bits HoloCard.vue, gold preset. Evaluate the shader's half-vector
    // sheen and metal sweep at the center of our projected, engraved card.
    // https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/HoloCard/HoloCard.vue
    const lampX = Math.sin(lamp) * .55, lampY = Math.cos(lamp * .69) * .77
    const lampLength = Math.hypot(lampX, lampY, .9)
    const lx = lampX / lampLength, ly = lampY / lampLength, lz = .9 / lampLength
    const side = front ? 1 : -1
    const normalZ = side * cx * cy
    const normalX = side * (cz * sy + sz * sx * cy)
    const normalY = side * (sz * sy - cz * sx * cy)
    const halfway = Math.max(0, (lx * normalX + ly * normalY + (1 + lz) * normalZ) / Math.hypot(lx, ly, 1 + lz))
    const sheen = halfway ** 10, shine = halfway ** 80
    // Project incident light and eye direction onto the two texture axes.
    const sweepX = ((lx * cz + ly * sz) * cy + (-lx * sz + ly * cz) * sy * sx - (1 + lz) * sy * cx) * side
    const sweepY = (ly * cz - lx * sz) * cx + (1 + lz) * sx
    const goldPhase = .3 * (sweepX * Math.cos(.9) + sweepY * Math.sin(.9)) + .8 * sweepX + .6 * sweepY + .08
    const phase = .5 + .28 * Math.cos(goldPhase * Math.PI + 1.3)
    const light = ctx.createLinearGradient(upper.x, upper.y, lower.x, lower.y)
    light.addColorStop(0, 'rgba(70,35,60,.10)')
    light.addColorStop(phase - .19, 'rgba(88,56,74,.12)')
    light.addColorStop(phase - .075, 'rgba(222,195,140,.13)')
    light.addColorStop(phase, `rgba(255,250,217,${(front ? .26 : .34) + sheen * .07 + shine * .30})`)
    light.addColorStop(phase + .038, 'rgba(210,229,236,.22)')
    light.addColorStop(phase + .16, 'rgba(249,210,151,.025)')
    light.addColorStop(1, `rgba(46,24,51,${.07 + tilt * .23})`)
    ctx.fillStyle = light
    ctx.fill(outline)
    ctx.restore()
  }
  ctx.restore()
  return bounds
}

onMounted(() => {
  const element = canvas.value
  const brush = element?.getContext('2d')
  if (!element || !brush) return
  const ctx = brush
  const surface = element
  const deck = engraveDeck()
  let width = 0, height = 0, clock = 0, frame = 0, lastFrame = 0
  let progress = props.progress, aftermath = props.release, finale = props.finaleProgress
  let lamp = 0, pointerLamp = 0
  let dirty: { left: number; top: number; right: number; bottom: number } | undefined
  let visible = true

  function paint() {
    if (!ctx || !width || !height) return
    if (dirty) ctx.clearRect(dirty.left, dirty.top, dirty.right - dirty.left, dirty.bottom - dirty.top)
    dirty = undefined
    const bounds = { left: width, top: height, right: 0, bottom: 0 }
    const camera = mirrorCamera(finale, width, height)
    const rightEdge = (width - camera.x) / camera.scale
    for (let i = 0; i < 3; i++) {
      const card = pose(i, progress, clock, width, height, aftermath, finale, rightEdge)
      if (card.alpha <= 0) continue
      const light = clock * .78 + lamp + i * .41
      function draw(sample: CardPose) {
        sample.x = sample.x * camera.scale + camera.x
        sample.y = sample.y * camera.scale + camera.y
        sample.width *= camera.scale
        const quad = paintCard(ctx, sample, deck.faces[i], deck.back, light, width, height)
        if (!quad) return false
        bounds.left = Math.min(bounds.left, quad.left)
        bounds.top = Math.min(bounds.top, quad.top)
        bounds.right = Math.max(bounds.right, quad.right)
        bounds.bottom = Math.max(bounds.bottom, quad.bottom)
        return true
      }
      if (i === 2) {
        const phase = finale <= 0 ? 'travel' : finale < .23 ? 'back' : finale < .55 ? 'windup'
          : finale < .65 ? 'offscreen' : finale < mirrorImpactAt ? 'throw' : finale < mirrorShardsAt ? 'impact' : 'released'
        const face = Math.cos(card.yaw) >= 0 ? 'front' : 'back'
        if (surface.dataset.acePhase !== phase) surface.dataset.acePhase = phase
        if (surface.dataset.aceFace !== face) surface.dataset.aceFace = face
        if (phase === 'throw' && finale > .685) {
          for (const delay of [.021, .010]) {
            const echo = pose(i, progress, clock, width, height, 0, Math.max(.65, finale - delay), rightEdge)
            echo.alpha *= (1 - delay * 32) * ease(finale, .65, .72) * .36
            if (echo.alpha > .005) draw(echo)
          }
        }
      }
      const shown = draw(card)
      if (i === 2 && surface.dataset.aceOnScreen !== String(shown)) surface.dataset.aceOnScreen = String(shown)
    }
    ctx.globalAlpha = 1
    dirty = bounds.right > bounds.left ? bounds : undefined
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
        finale = props.finaleProgress
        lamp = mix(lamp, pointerLamp, 1 - Math.exp(-dt * 6))
      } else if (prefersReducedMotion.value) {
        progress = 0
        aftermath = 0
        finale = 0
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
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.8, 2200 / Math.max(w, h))
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr)
    if (width === w && height === h && element.width === pw && element.height === ph) return
    width = w
    height = h
    element.width = pw
    element.height = ph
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
  const stopPose = watch(() => props.finaleProgress, () => {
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
