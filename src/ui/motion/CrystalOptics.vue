<template>
  <canvas ref="surface" class="crystal-optics" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'
import { createCrystalStage, type StageFrame } from './crystalStage'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean; revealed?: boolean }>(), {
  progress: 0, paused: false, revealed: false
})
const surface = useTemplateRef<HTMLCanvasElement>('surface')
let dispose: (() => void) | undefined

onMounted(() => {
  const canvas = surface.value
  if (!canvas) return
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const scene: StageFrame = { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0 }
  let draw: ReturnType<typeof createCrystalStage> | undefined
  let width = 0, height = 0
  let targetX = 0, targetY = 0
  let frame = 0, last = 0
  let visible = true
  const frameDuration = 1000 / 30
  const moving = () => !props.paused && !prefersReducedMotion.value && !document.hidden && visible

  function tick(now: number) {
    frame = 0
    if (!moving()) return
    if (!last || now - last >= frameDuration - 1.5) {
      const elapsed = last ? Math.min(.08, (now - last) / 1000) : 1 / 30
      last = now
      const follow = 1 - Math.exp(-elapsed * 9)
      scene.time += elapsed
      scene.pointerX += (targetX - scene.pointerX) * follow
      scene.pointerY += (targetY - scene.pointerY) * follow
      scene.progress = props.progress
      scene.reveal += ((props.revealed ? 1 : 0) - scene.reveal) * follow
      draw?.(scene)
    }
    if (!props.revealed || scene.reveal < .999) frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    frame = last = 0
    if (document.hidden || !visible) return
    if (prefersReducedMotion.value) {
      Object.assign(scene, { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0 })
    }
    draw?.(scene)
    if (moving()) frame = requestAnimationFrame(tick)
  }
  function size() {
    if (!canvas || !ctx) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, 2300 / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    draw = createCrystalStage(ctx, width, height, resolvedTheme.value === 'dark')
    sync()
  }
  function point(event: PointerEvent) {
    if (event.pointerType === 'touch' || !moving()) return
    targetX = Math.max(-1, Math.min(1, event.clientX / Math.max(width, 1) * 2 - 1))
    targetY = Math.max(-1, Math.min(1, event.clientY / Math.max(height, 1) * 2 - 1))
  }
  function leave(event: PointerEvent) {
    if (!event.relatedTarget) targetX = targetY = 0
  }
  const listeners = new AbortController()
  const options = { signal: listeners.signal, passive: true }
  document.addEventListener('pointermove', point, options)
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
  const stopPlayback = watch([() => props.paused, prefersReducedMotion, () => props.revealed], sync)
  size()
  dispose = () => {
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
