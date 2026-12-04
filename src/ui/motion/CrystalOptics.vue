<template>
  <canvas ref="surface" class="crystal-optics" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'
import { createCrystalStage, type StageFrame } from './crystalStage'
import { advanceRipples, spawnRipple } from './summoningCircle'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean; release?: number; finaleProgress?: number }>(), {
  progress: 0, paused: false, release: 0, finaleProgress: 0
})
const surface = useTemplateRef<HTMLCanvasElement>('surface')
let dispose: (() => void) | undefined

onMounted(() => {
  const canvas = surface.value
  if (!canvas) return
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const scene: StageFrame = { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0, finaleProgress: 0, wakes: [] }
  let draw: ReturnType<typeof createCrystalStage> | undefined
  let width = 0, height = 0
  let dark: boolean | undefined
  let targetX = 0, targetY = 0
  let lastRipplePoint: { x: number; y: number } | undefined
  let frame = 0, last = 0
  let visible = true
  const frameDuration = 1000 / 30
  const moving = () => !props.paused && !prefersReducedMotion.value && !document.hidden && visible

  function paintAt(now: number, force: boolean) {
    if (!moving()) return
    if (force || !last || now - last >= frameDuration - 1.5) {
      const elapsed = last ? Math.min(.08, (now - last) / 1000) : 1 / 30
      last = now
      const follow = 1 - Math.exp(-elapsed * 9)
      scene.time += elapsed
      scene.pointerX += (targetX - scene.pointerX) * follow
      scene.pointerY += (targetY - scene.pointerY) * follow
      scene.progress = props.progress
      scene.reveal = props.release
      scene.finaleProgress = props.finaleProgress
      advanceRipples(scene.wakes, elapsed)
      draw?.(scene)
    }
  }
  function tick(now: number) {
    frame = 0
    if (!moving()) return
    paintAt(now, false)
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    frame = last = 0
    if (document.hidden || !visible) return
    if (prefersReducedMotion.value) {
      lastRipplePoint = undefined
      Object.assign(scene, { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0, finaleProgress: 0, wakes: [] })
    }
    draw?.(scene)
    if (moving()) frame = requestAnimationFrame(tick)
  }
  function size() {
    if (!canvas || !ctx) return
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, 2300 / Math.max(w, h))
    const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr))
    const nextDark = resolvedTheme.value === 'dark'
    if (w === width && h === height && dark === nextDark && pw === canvas.width && ph === canvas.height) return
    width = w
    height = h
    dark = nextDark
    canvas.width = pw
    canvas.height = ph
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    draw = createCrystalStage(ctx, width, height, nextDark)
    sync()
  }
  function point(event: PointerEvent) {
    if (!moving() || !canvas) return
    const bounds = canvas.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * width / (bounds.width || width)
    const y = (event.clientY - bounds.top) * height / (bounds.height || height)
    targetX = Math.max(-1, Math.min(1, x / Math.max(width, 1) * 2 - 1))
    targetY = Math.max(-1, Math.min(1, y / Math.max(height, 1) * 2 - 1))
    const press = event.type === 'pointerdown'
    if (press || !lastRipplePoint || Math.abs(x - lastRipplePoint.x) > 15 || Math.abs(y - lastRipplePoint.y) > 15) {
      if (scene.wakes.length === 12) scene.wakes.shift()
      scene.wakes.push(spawnRipple(x, y, press ? 1.5 : 1))
      lastRipplePoint = { x, y }
    }
  }
  function releasePointer() {
    lastRipplePoint = undefined
    targetX = targetY = 0
  }
  function leave(event: PointerEvent) {
    if (!event.relatedTarget) releasePointer()
  }
  const listeners = new AbortController()
  const options = { signal: listeners.signal, passive: true }
  document.addEventListener('pointermove', point, options)
  document.addEventListener('pointerdown', point, options)
  document.addEventListener('pointerup', event => { if (event.pointerType === 'touch') releasePointer() }, options)
  document.addEventListener('pointercancel', releasePointer, options)
  document.addEventListener('pointerout', leave, options)
  document.addEventListener('visibilitychange', sync, options)
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : undefined
  observer?.observe(canvas)
  if (!observer) window.addEventListener('resize', size, options)
  const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
    const next = Boolean(entry?.isIntersecting)
    if (next !== visible) { visible = next; sync() }
  }) : undefined
  intersection?.observe(canvas)
  const stopAppearance = watch(resolvedTheme, size)
  // The ambient loop samples ordinary scrolling. Draw a scrubbed finale pose
  // synchronously so the mirror captures the current crystal at impact.
  const stopPose = watch(() => props.finaleProgress, () => paintAt(performance.now(), true), { flush: 'post' })
  const stopPlayback = watch([() => props.paused, prefersReducedMotion], sync)
  size()
  dispose = () => {
    stopPose()
    listeners.abort()
    observer?.disconnect()
    intersection?.disconnect()
    stopAppearance()
    stopPlayback()
    cancelAnimationFrame(frame)
  }
})
onUnmounted(() => dispose?.())
</script>

<style scoped>
.crystal-optics { position: absolute; inset: 0; display: block; width: 100%; height: 100%; pointer-events: none; }
</style>
