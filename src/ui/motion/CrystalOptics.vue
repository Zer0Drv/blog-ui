<template>
  <canvas ref="surface" class="crystal-optics" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'
import { createCrystalStage, type StageFrame } from './crystalStage'
import type { MistWake } from './summoningCircle'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean; release?: number }>(), {
  progress: 0, paused: false, release: 0
})
const surface = useTemplateRef<HTMLCanvasElement>('surface')
let dispose: (() => void) | undefined

onMounted(() => {
  const canvas = surface.value
  if (!canvas) return
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const scene: StageFrame = { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0, wakes: [] }
  let draw: ReturnType<typeof createCrystalStage> | undefined
  let width = 0, height = 0
  let targetX = 0, targetY = 0
  let cursor: MistWake | undefined
  let lastPoint = 0, lastWake = 0
  const trail: MistWake[] = []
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
      for (const wake of trail) wake.strength *= Math.exp(-elapsed * 2.4)
      while (trail.length && trail[0].strength < .035) trail.shift()
      scene.wakes = cursor ? [...trail, cursor] : trail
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
      cursor = undefined
      trail.length = 0
      Object.assign(scene, { time: 0, progress: 0, pointerX: 0, pointerY: 0, reveal: 0, wakes: [] })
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
    if (!moving() || !canvas) return
    const bounds = canvas.getBoundingClientRect()
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top
    targetX = Math.max(-1, Math.min(1, x / Math.max(width, 1) * 2 - 1))
    targetY = Math.max(-1, Math.min(1, y / Math.max(height, 1) * 2 - 1))
    const dx = cursor ? x - cursor.x : 0, dy = cursor ? y - cursor.y : 0
    const distance = Math.hypot(dx, dy)
    const speed = Math.min(1.6, distance / Math.max(8, event.timeStamp - lastPoint))
    const next = { x, y, dx: dx / (distance || 1), dy: dy / (distance || 1), strength: .78 }
    if (cursor && speed > .09 && event.timeStamp - lastWake > 48 && distance < Math.max(width, height) * .3) {
      if (trail.length === 4) trail.shift()
      trail.push({ ...next, strength: Math.min(.98, speed * .8) })
      lastWake = event.timeStamp
    }
    cursor = next
    lastPoint = event.timeStamp
  }
  function releasePointer() {
    if (cursor) {
      if (trail.length === 4) trail.shift()
      trail.push({ ...cursor })
    }
    cursor = undefined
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
  const stopPose = watch([() => props.progress, () => props.release], () => paintAt(performance.now(), true), { flush: 'post' })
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
