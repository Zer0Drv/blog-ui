<!-- Vue Bits Particles adaptation at 15416786da0a39a844c95b06e324fa8b78cd3251. See LICENSE.md. -->
<template>
  <canvas ref="canvas" class="hero-particles" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'
import { sampleTitle } from './titleParticleMask'

const props = defineProps<{ list?: HTMLElement | null; paused?: boolean; revealed?: boolean }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const turn = Math.PI * 2
const cadence = 1000 / 30 - 1
let dispose: (() => void) | undefined

function sprite(color: string) {
  const glow = document.createElement('canvas')
  glow.width = glow.height = 24
  const ctx = glow.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(12, 12, 0, 12, 12, 12)
    gradient.addColorStop(0, `rgba(${color},1)`)
    gradient.addColorStop(.22, `rgba(${color},.94)`)
    gradient.addColorStop(.46, `rgba(${color},.34)`)
    gradient.addColorStop(1, `rgba(${color},0)`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 24, 24)
  }
  return glow
}

function smooth(value: number) {
  const u = Math.max(0, Math.min(1, value))
  return u * u * (3 - 2 * u)
}

function animate(surface: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const sparks = {
    light: ['124,49,78', '161,102,34', '109,68,126'].map(sprite),
    dark: ['255,230,177', '236,164,121', '221,177,232'].map(sprite)
  }
  const dust = Array.from({ length: 640 }, (_, index) => ({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    z: Math.random(),
    phase: Math.random() * turn,
    size: Math.random(),
    color: index % 3
  }))
  const mask = document.createElement('canvas')
  const shapes = new WeakMap<HTMLElement, ReturnType<typeof sampleTitle>>()
  const visible = new Set<HTMLElement>()
  let width = 0
  let height = 0
  let lastTick = 0
  let time = 0
  let frame = 0

  const intersection = typeof IntersectionObserver === 'undefined' ? undefined :
    new IntersectionObserver(entries => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        if (entry.isIntersecting) visible.add(element)
        else visible.delete(element)
      }
    }, { rootMargin: '32px 0px' })

  function collectTitles() {
    intersection?.disconnect()
    visible.clear()
    const targets = props.list?.querySelectorAll<HTMLElement>('.row-title-text, .index-heading :is(h1,h2)') ?? []
    for (const target of targets) {
      shapes.delete(target)
      if (intersection) intersection.observe(target)
      else visible.add(target)
    }
  }

  function ambient(ink: HTMLCanvasElement[]) {
    const count = width < 720 ? 34 : 66
    for (let i = 0; i < count; i++) {
      const mote = dust[i]
      // Retain the perspective and independent three-axis bob of Vue Bits Particles.
      const depth = 22 / (22 - (mote.z - .5) * 12 - Math.sin(time * .27 + mote.phase))
      const x = width * (.5 + mote.x * .56 * depth) + Math.sin(time * .29 + mote.phase) * 11
      const y = height * (.5 + mote.y * .55 * depth) + Math.cos(time * .35 + mote.phase) * 14
      const size = (2.8 + mote.size * 5.2) * depth
      ctx.globalAlpha = (props.revealed ? .22 : .56) * (.77 + .23 * Math.sin(time + mote.phase))
      ctx.drawImage(ink[mote.color], x - size / 2, y - size / 2, size, size)
    }
  }

  function drawTitle(element: HTMLElement, ink: HTMLCanvasElement[]) {
    const box = element.getBoundingClientRect()
    const position = (box.top + Math.min(box.height, 60) / 2) / height
    if (position < .04 || position > 1.03 || !box.width) return
    let shape = shapes.get(element)
    if (!shape) {
      shape = sampleTitle(element, mask, width < 720 ? 360 : 600)
      shapes.set(element, shape)
    }
    // The hand scrolls through each title's loose cloud, then its legible gold-leaf edge.
    const gather = smooth((1 - position) / .38) * smooth((position - .06) / .35)
    const loose = 1 - gather
    const fade = smooth((1.03 - position) / .16) * smooth((position - .04) / .17)
    const flecks = Math.ceil(shape.length * (.27 + .73 * gather))
    const winding = (1 - position) * 1.75
    const driftY = Math.max(-1, Math.min(1, (position - .5) * 6))
    const reachX = Math.min(width * .13, 110)
    const reachY = Math.min(height * .13, 88)
    const glint = .5 + .5 * Math.sin(time * .47 + position * 3)
    for (let i = 0; i < flecks; i++) {
      const index = Math.floor(i * shape.length / flecks)
      const point = shape[index]
      const grain = dust[(index * 37 + shape.length) % dust.length]
      const phase = grain.phase + time * (.36 + grain.z * .26)
      const sway = Math.sin(phase + winding)
      const swell = Math.cos(phase + winding)
      const x = box.left + point.x + loose * (grain.x * reachX + sway * 20) + sway * .85
      const y = box.top + point.y + loose * (grain.y * reachY + driftY * 31 + swell * 11) + swell * .9
      const bright = Math.max(0, 1 - Math.abs(point.x / box.width - glint) * 8)
      const size = 2.9 + grain.size * 2.6 + bright * 2 + loose * .7
      ctx.globalAlpha = fade * (.25 + .58 * gather + .12 * bright) * (.73 + .27 * grain.z)
      ctx.drawImage(ink[grain.color], x - size / 2, y - size / 2, size, size)
    }
  }

  function paint() {
    ctx.clearRect(0, 0, width, height)
    const ink = sparks[resolvedTheme.value]
    ambient(ink)
    if (!props.revealed) for (const title of visible) drawTitle(title, ink)
    ctx.globalAlpha = 1
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (lastTick && now - lastTick < cadence) return
    if (lastTick) time += Math.min(now - lastTick, 60) / 1000
    lastTick = now
    paint()
  }

  function playback() {
    if (document.hidden || prefersReducedMotion.value || props.paused || !width || !height) {
      cancelAnimationFrame(frame)
      frame = lastTick = 0
      return
    }
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function resize() {
    const box = surface.getBoundingClientRect()
    width = box.width
    height = box.height
    const dpr = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.25 : 1.5)
    surface.width = Math.max(1, Math.round(width * dpr))
    surface.height = Math.max(1, Math.round(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    collectTitles()
    if (width && height && !prefersReducedMotion.value && !document.hidden) paint()
    playback()
  }

  const listChanges = new MutationObserver(collectTitles)
  const dimensions = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  const listSize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(collectTitles)
  dimensions?.observe(surface)
  const stopList = watch(() => props.list, list => {
    listChanges.disconnect()
    listSize?.disconnect()
    if (list) {
      listChanges.observe(list, { childList: true, subtree: true, characterData: true })
      listSize?.observe(list)
    }
    collectTitles()
  }, { immediate: true, flush: 'post' })
  const stopPlayback = watch([() => props.paused, prefersReducedMotion], playback)
  const stopTheme = watch(resolvedTheme, () => {
    if (!document.hidden && !prefersReducedMotion.value && width && height) paint()
  })
  document.fonts?.addEventListener('loadingdone', collectTitles)
  document.addEventListener('visibilitychange', playback)
  if (!dimensions) window.addEventListener('resize', resize, { passive: true })
  resize()

  return () => {
    stopList()
    stopPlayback()
    stopTheme()
    cancelAnimationFrame(frame)
    intersection?.disconnect()
    dimensions?.disconnect()
    listSize?.disconnect()
    listChanges.disconnect()
    document.fonts?.removeEventListener('loadingdone', collectTitles)
    document.removeEventListener('visibilitychange', playback)
    window.removeEventListener('resize', resize)
  }
}

onMounted(() => {
  const surface = canvas.value
  const ctx = surface?.getContext('2d')
  if (surface && ctx) dispose = animate(surface, ctx)
})
onBeforeUnmount(() => dispose?.())
</script>

<style scoped lang="less">
.hero-particles {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  @media (prefers-reduced-motion: reduce) { display: none; }
}
</style>
