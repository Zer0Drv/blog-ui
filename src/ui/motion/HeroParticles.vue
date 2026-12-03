<!-- Vue Bits Particles adaptation at 15416786da0a39a844c95b06e324fa8b78cd3251. See LICENSE.md. -->
<template>
  <canvas ref="canvas" class="hero-particles" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'

const props = defineProps<{ paused?: boolean }>()
const particleCount = 88
const mobileParticleCount = 38
const palette = ['255,232,179', '241,178,119', '223,173,222']
const cameraDistance = 22
const fullTurn = Math.PI * 2
const frameInterval = 1000 / 30 - 1
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let dispose: (() => void) | undefined

function makeGlow(color: string) {
  const sprite = document.createElement('canvas')
  sprite.width = 32
  sprite.height = 32
  const context = sprite.getContext('2d')
  if (!context) return sprite
  const glow = context.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, `rgba(${color},1)`)
  glow.addColorStop(0.22, `rgba(${color},0.85)`)
  glow.addColorStop(0.45, `rgba(${color},0.29)`)
  glow.addColorStop(1, `rgba(${color},0)`)
  context.fillStyle = glow
  context.fillRect(0, 0, 32, 32)
  return sprite
}

onMounted(() => {
  const surface = canvas.value
  const context = surface?.getContext('2d')
  if (!surface || !context) return
  const glows = palette.map(makeGlow)
  const particles = Array.from({ length: particleCount }, (_, index) => ({
    x: Math.random() * 2.24 - 1.12,
    y: Math.random() * 2.24 - 1.12,
    z: Math.random() * 18 - 9,
    a: Math.random(),
    b: Math.random(),
    c: Math.random(),
    d: Math.random(),
    glow: glows[index % glows.length]
  }))
  let width = 0
  let height = 0
  let frame = 0
  let lastFrame = 0
  let time = 0
  let inView = typeof IntersectionObserver === 'undefined'

  function render() {
    if (!context) return
    context.clearRect(0, 0, width, height)
    const count = width < 720 ? mobileParticleCount : particleCount
    for (let index = 0; index < count; index++) {
      const { x, y, z, a, b, c, d, glow } = particles[index]
      // Port the Vue Bits perspective and independently seeded three-axis bob to Canvas2D.
      const bobX = Math.sin(time * c + fullTurn * d) * (0.1 + 1.4 * a)
      const bobY = Math.sin(time * b + fullTurn * a) * (0.1 + 1.4 * d)
      const bobZ = Math.sin(time * d + fullTurn * b) * (0.1 + 1.4 * c)
      const depth = cameraDistance / (cameraDistance - z - bobZ)
      const column = width / 2 + (x * width / 2 + bobX * 13) * depth
      const row = height / 2 + (y * height / 2 + bobY * 13) * depth
      const diameter = (4 + a * 5) * depth
      const twinkle = 0.77 + 0.23 * Math.sin(time * (1 + b * 4) + fullTurn * c)
      context.globalAlpha = (0.36 + d * 0.54) * twinkle
      context.drawImage(glow, column - diameter / 2, row - diameter / 2, diameter, diameter)
    }
    context.globalAlpha = 1
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (lastFrame && now - lastFrame < frameInterval) return
    if (lastFrame) time += Math.min(now - lastFrame, 50) * 0.0015
    lastFrame = now
    render()
  }

  function updatePlayback() {
    if (inView && !document.hidden && !props.paused && !prefersReducedMotion.value && width && height) {
      if (!frame) frame = requestAnimationFrame(tick)
      return
    }
    cancelAnimationFrame(frame)
    frame = 0
    lastFrame = 0
  }

  function resize() {
    if (!surface || !context) return
    const bounds = surface.getBoundingClientRect()
    width = bounds.width
    height = bounds.height
    const ratio = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.25 : 1.5)
    surface.width = Math.max(1, Math.round(width * ratio))
    surface.height = Math.max(1, Math.round(height * ratio))
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (props.paused && width && height) render()
    updatePlayback()
  }

  const intersection = typeof IntersectionObserver === 'undefined' ? undefined :
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      updatePlayback()
    })
  const dimensions = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  intersection?.observe(surface)
  if (dimensions) dimensions.observe(surface)
  else window.addEventListener('resize', resize, { passive: true })
  document.addEventListener('visibilitychange', updatePlayback)
  const stopWatching = watch([prefersReducedMotion, () => props.paused], updatePlayback)
  resize()

  dispose = () => {
    cancelAnimationFrame(frame)
    intersection?.disconnect()
    dimensions?.disconnect()
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', updatePlayback)
    stopWatching()
  }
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
