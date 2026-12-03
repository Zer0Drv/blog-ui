<template>
  <canvas ref="surface" class="mirror-transition" width="1" height="1" hidden aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'

type Point = { x: number; y: number }
type Reflection = { canvas: HTMLCanvasElement; left: number; top: number; width: number; height: number }

// Each ray joins the impact point to an edge. The uneven inner ring splits the
// mirror into small central splinters and larger panes around the perimeter.
const rays = [
  [0.16, 0, 0.27], [0.63, 0, 0.43], [1, 0, 0.30], [1, 0.48, 0.36], [1, 1, 0.22],
  [0.68, 1, 0.41], [0.24, 1, 0.30], [0, 1, 0.47], [0, 0.42, 0.32], [0, 0, 0.18]
] as const
const duration = 730
const surface = useTemplateRef<HTMLCanvasElement>('surface')
const router = useRouter()
let frame = 0
let reflection: Reflection | undefined
let removeRouteHook: (() => void) | undefined

function fracture(width: number, height: number, impact: Point) {
  const edges = rays.map(([x, y]) => ({ x: x * width, y: y * height }))
  const ring = rays.map(([, , distance], i) => ({
    x: impact.x + (edges[i].x - impact.x) * distance,
    y: impact.y + (edges[i].y - impact.y) * distance
  }))

  const faces: Point[][] = []
  for (let i = 0; i < edges.length; i++) {
    const next = (i + 1) % edges.length
    faces.push([impact, ring[i], ring[next]])
    if (i % 3 === 0) {
      faces.push([ring[i], edges[i], edges[next]], [ring[i], edges[next], ring[next]])
    } else {
      faces.push([ring[i], edges[i], edges[next], ring[next]])
    }
  }

  return faces.map((vertices, index) => {
    const x = vertices.reduce((sum, vertex) => sum + vertex.x, 0) / vertices.length
    const y = vertices.reduce((sum, vertex) => sum + vertex.y, 0) / vertices.length
    const path = new Path2D()
    vertices.forEach((vertex, i) => {
      if (i === 0) path.moveTo(vertex.x - x, vertex.y - y)
      else path.lineTo(vertex.x - x, vertex.y - y)
    })
    path.closePath()
    const span = Math.max(...vertices.map(vertex => Math.abs(vertex.x - x) + Math.abs(vertex.y - y)), 48)
    return {
      x, y, path, span,
      driftX: (x - impact.x) * 1.5,
      driftY: (y - impact.y) * 1.5 + height * 0.18,
      spin: (index % 2 ? -1 : 1) * (0.18 + (index % 6) * 0.08),
      delay: 0.08 + (index % 5) * 0.024
    }
  })
}

function captureHero(viewWidth: number, viewHeight: number, scale: number): Reflection | undefined {
  const video = document.querySelector<HTMLVideoElement>('.hero video.hero-stage')
  if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) return
  const hero = video.closest('.hero')!.getBoundingClientRect()
  const media = video.getBoundingClientRect()
  const left = Math.max(0, media.left, hero.left)
  const top = Math.max(0, media.top, hero.top)
  const width = Math.min(viewWidth, media.right, hero.right) - left
  const height = Math.min(viewHeight, media.bottom, hero.bottom) - top
  if (width <= 0 || height <= 0) return

  const canvas = document.createElement('canvas')
  const resolution = Math.min(scale, video.videoWidth / media.width, video.videoHeight / media.height)
  canvas.width = Math.max(1, Math.ceil(width * resolution))
  canvas.height = Math.max(1, Math.ceil(height * resolution))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  try {
    // The banner fills its projected box, including its responsive crop and parallax transform.
    ctx.drawImage(video, (left - media.left) / media.width * video.videoWidth,
      (top - media.top) / media.height * video.videoHeight, width / media.width * video.videoWidth,
      height / media.height * video.videoHeight, 0, 0, canvas.width, canvas.height)
    return { canvas, left, top, width, height }
  } catch {
    return
  }
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  if (reflection) {
    reflection.canvas.width = reflection.canvas.height = 1
    reflection = undefined
  }
  if (surface.value && !surface.value.hidden) {
    surface.value.hidden = true
    surface.value.width = surface.value.height = 1
  }
}

function play(event?: Event) {
  const canvas = surface.value
  if (!canvas || frame || document.hidden || prefersReducedMotion.value) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const width = window.innerWidth
  const height = window.innerHeight
  const scale = Math.min(window.devicePixelRatio || 1, 1.5, 2300 / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  canvas.hidden = false
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  const detail = event instanceof CustomEvent ? event.detail : undefined
  const impact = Number.isFinite(detail?.clientX) && Number.isFinite(detail?.clientY)
    ? { x: Math.max(0, Math.min(width, detail.clientX)), y: Math.max(0, Math.min(height, detail.clientY)) }
    : { x: width * 0.55, y: height * 0.44 }
  const shards = fracture(width, height, impact)
  if (event) reflection = captureHero(width, height, scale)
  const dark = resolvedTheme.value === 'dark'
  const start = performance.now()

  function draw(time: number) {
    if (!ctx) return
    const phase = Math.max(0, (time - start) / duration)
    if (phase >= 1) { stop(); return }
    ctx.clearRect(0, 0, width, height)
    for (const shard of shards) {
      const progress = Math.max(0, (phase - shard.delay) / (1 - shard.delay))
      const flight = progress * progress
      ctx.save()
      ctx.globalAlpha = Math.min(1, phase / 0.10) * (1 - progress * progress)
      ctx.translate(shard.x + shard.driftX * flight, shard.y + shard.driftY * flight)
      ctx.rotate(shard.spin * progress)
      ctx.scale(Math.cos(progress * 1.45), 1 + flight * 0.13)

      if (reflection) {
        ctx.save()
        ctx.clip(shard.path)
        ctx.drawImage(reflection.canvas, reflection.left - shard.x, reflection.top - shard.y,
          reflection.width, reflection.height)
        ctx.restore()
      }

      const shift = (progress * 1.3 + shard.spin / 2) * shard.span
      const sheen = ctx.createLinearGradient(-shard.span + shift, -shard.span / 2, shard.span + shift, shard.span / 2)
      sheen.addColorStop(0, dark ? '#261d4160' : '#21163458')
      sheen.addColorStop(0.40, '#75629265')
      sheen.addColorStop(0.48, '#d7dae994')
      sheen.addColorStop(0.51, '#e8d4ae8a')
      sheen.addColorStop(0.59, '#665a803f')
      sheen.addColorStop(1, dark ? '#242e4d70' : '#41365269')
      ctx.fillStyle = sheen
      ctx.fill(shard.path)
      ctx.strokeStyle = '#211a3680'
      ctx.lineWidth = 2.6
      ctx.stroke(shard.path)
      ctx.strokeStyle = '#eee0c5bb'
      ctx.lineWidth = 0.9
      ctx.stroke(shard.path)
      ctx.restore()
    }
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
}

function onVisibilityChange() { if (document.hidden) stop() }

onMounted(() => {
  removeRouteHook = router.afterEach((to, from, failure) => {
    if (!failure && from.matched.length && to.path !== from.path) play()
  })
  window.addEventListener('blog:mirror-transition', play)
  window.addEventListener('resize', stop)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

watch(prefersReducedMotion, reduced => { if (reduced) stop() })

onBeforeUnmount(() => {
  removeRouteHook?.()
  window.removeEventListener('blog:mirror-transition', play)
  window.removeEventListener('resize', stop)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  stop()
})
</script>

<style scoped lang="less">
.mirror-transition {
  position: fixed;
  inset: 0;
  z-index: 76;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.mirror-transition[hidden] { display: none; }
@media (prefers-reduced-motion: reduce) {
  .mirror-transition { display: none; }
}
</style>
