<!-- Vue Bits Particles adaptation at 15416786da0a39a844c95b06e324fa8b78cd3251. See LICENSE.md. -->
<template>
  <canvas ref="canvas" class="hero-particles" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'

const props = defineProps<{ paused?: boolean; finaleProgress: number }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const turn = Math.PI * 2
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

function animate(surface: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const sparks = {
    light: ['124,49,78', '161,102,34', '109,68,126'].map(sprite),
    dark: ['255,230,177', '236,164,121', '221,177,232'].map(sprite)
  }
  const motes = Array.from({ length: 66 }, (_, index) => ({
    x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(),
    phase: Math.random() * turn, size: Math.random(), color: index % 3
  }))
  let width = 0, height = 0
  let lastTick = 0, time = 0, frame = 0

  function ambient(ink: HTMLCanvasElement[]) {
    const count = width < 720 ? 34 : motes.length
    const opacity = .56 - .34 * props.finaleProgress
    for (let i = 0; i < count; i++) {
      const mote = motes[i]
      const depth = 22 / (22 - (mote.z - .5) * 12 - Math.sin(time * .27 + mote.phase))
      const x = width * (.5 + mote.x * .56 * depth) + Math.sin(time * .29 + mote.phase) * 11
      const y = height * (.5 + mote.y * .55 * depth) + Math.cos(time * .35 + mote.phase) * 14
      const size = (2.8 + mote.size * 5.2) * depth
      ctx.globalAlpha = opacity * (.77 + .23 * Math.sin(time + mote.phase))
      ctx.drawImage(ink[mote.color], x - size / 2, y - size / 2, size, size)
    }
  }

  function paint() {
    ctx.clearRect(0, 0, width, height)
    ambient(sparks[resolvedTheme.value])
    ctx.globalAlpha = 1
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (lastTick && now - lastTick < 1000 / 30 - 1) return
    if (lastTick) time += Math.min(now - lastTick, 100) / 1000
    lastTick = now
    paint()
  }

  function playback() {
    if (document.hidden || prefersReducedMotion.value || props.paused || !width || !height) {
      cancelAnimationFrame(frame)
      frame = lastTick = 0
      ctx.clearRect(0, 0, width, height)
    } else if (!frame) {
      paint()
      frame = requestAnimationFrame(tick)
    }
  }

  function resize() {
    width = surface.clientWidth
    height = surface.clientHeight
    // These soft points only span a few pixels. Keep the full-resolution
    // backing stores for the engraved lines and the hard edges of the cards.
    const scale = .75
    surface.width = Math.max(1, Math.round(width * scale))
    surface.height = Math.max(1, Math.round(height * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    playback()
  }

  const dimensions = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  dimensions?.observe(surface)
  const stopPlayback = watch([() => props.paused, prefersReducedMotion], playback, { flush: 'post' })
  document.addEventListener('visibilitychange', playback)
  if (!dimensions) window.addEventListener('resize', resize, { passive: true })
  resize()

  return () => {
    stopPlayback()
    cancelAnimationFrame(frame)
    dimensions?.disconnect()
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

<style lang="less">
.hero-particles {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  @media (prefers-reduced-motion: reduce) { display: none; }
}
</style>
