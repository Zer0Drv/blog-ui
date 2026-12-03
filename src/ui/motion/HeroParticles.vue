<!-- Vue Bits Particles adaptation at 15416786da0a39a844c95b06e324fa8b78cd3251. See LICENSE.md. -->
<template>
  <canvas ref="canvas" class="hero-particles" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'
import { sampleTitle, type GlyphCloud } from './titleParticleMask'

const props = defineProps<{ list?: HTMLElement | null; paused?: boolean; revealed?: boolean }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const turn = Math.PI * 2
let dispose: (() => void) | undefined

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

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

interface Target {
  shape?: GlyphCloud | null
  shapeWidth?: number
  shapeHeight?: number
  arrival?: number
  solid?: string
  opening: boolean
  finale: boolean
}

function animate(surface: HTMLCanvasElement, ctx: CanvasRenderingContext2D, home: HTMLElement) {
  const sparks = {
    light: ['124,49,78', '161,102,34', '109,68,126'].map(sprite),
    dark: ['255,230,177', '236,164,121', '221,177,232'].map(sprite)
  }
  const motes = Array.from({ length: 66 }, (_, index) => ({
    x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(),
    phase: Math.random() * turn, size: Math.random(), color: index % 3
  }))
  const targets = new Map<HTMLElement, Target>()
  const visible = new Set<HTMLElement>()
  const selected = new Set<HTMLElement>()
  let width = 0, height = 0, scale = 1
  let lastTick = 0, time = 0, frame = 0
  let suspendedAt: number | undefined

  function restore(element: HTMLElement, target: Target) {
    if (target.solid === undefined) return
    element.removeAttribute('data-ink-painted')
    element.style.removeProperty('--stage-native-ink')
    target.solid = undefined
  }

  function nativeInk(element: HTMLElement, target: Target, opacity: number) {
    if (opacity >= 1) return restore(element, target)
    const solid = opacity.toFixed(3)
    if (solid === target.solid) return
    element.style.setProperty('--stage-native-ink', solid)
    element.setAttribute('data-ink-painted', '')
    target.solid = solid
  }

  const intersection = typeof IntersectionObserver === 'undefined' ? undefined :
    new IntersectionObserver(entries => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        const target = targets.get(element)
        if (!target) continue
        if (entry.isIntersecting) visible.add(element)
        else {
          visible.delete(element)
          target.arrival = undefined
          restore(element, target)
        }
      }
    }, { rootMargin: '48px 0px' })

  function collect() {
    const current = new Set(home.querySelectorAll<HTMLElement>('[data-stage-ink]'))
    for (const [element, target] of targets) {
      if (current.has(element)) continue
      restore(element, target)
      intersection?.unobserve(element)
      visible.delete(element)
      selected.delete(element)
      targets.delete(element)
    }
    for (const element of current) {
      if (targets.has(element)) continue
      targets.set(element, { opening: !!element.closest('.hero'), finale: element.dataset.stageInk === 'finale' })
      const box = element.getBoundingClientRect()
      if (!intersection || (box.bottom >= -48 && box.top <= height + 48)) visible.add(element)
      intersection?.observe(element)
    }
  }

  function invalidate() {
    for (const target of targets.values()) target.shape = undefined
  }

  function ambient(ink: HTMLCanvasElement[]) {
    const count = width < 720 ? 34 : motes.length
    for (let i = 0; i < count; i++) {
      const mote = motes[i]
      const depth = 22 / (22 - (mote.z - .5) * 12 - Math.sin(time * .27 + mote.phase))
      const x = width * (.5 + mote.x * .56 * depth) + Math.sin(time * .29 + mote.phase) * 11
      const y = height * (.5 + mote.y * .55 * depth) + Math.cos(time * .35 + mote.phase) * 14
      const size = (2.8 + mote.size * 5.2) * depth
      ctx.globalAlpha = (props.revealed ? .22 : .56) * (.77 + .23 * Math.sin(time + mote.phase))
      ctx.drawImage(ink[mote.color], x - size / 2, y - size / 2, size, size)
    }
  }

  function drawInk(element: HTMLElement, target: Target, ink: HTMLCanvasElement[], now: number) {
    if ((target.finale && !props.revealed) || selected.has(element) ||
      element.matches(':focus-within') || element.closest('a:focus-visible')) {
      restore(element, target)
      return
    }
    const box = element.getBoundingClientRect()
    if (!box.width || !box.height || box.bottom < -48 || box.top > height + 48) return
    const shapeWidth = Math.round(box.width), shapeHeight = Math.round(box.height)
    if (target.shape === undefined || shapeWidth !== target.shapeWidth || shapeHeight !== target.shapeHeight) {
      target.shapeWidth = shapeWidth
      target.shapeHeight = shapeHeight
      try { target.shape = sampleTitle(element, scale) }
      catch { target.shape = null }
    }
    const shape = target.shape
    if (!shape) return restore(element, target)
    target.arrival ??= now
    const position = (box.top + Math.min(box.height / 2, height * .16)) / height
    const entry = target.opening ? 1 : smooth(((target.finale ? 1.18 : 1.025) - position) / .26)
    const exit = smooth((position + .05) / .29)
    // Use elapsed wall time for reading, independently of the ambient animation's
    // capped simulation step. The leading strokes arrive before the loose tail.
    const elapsed = Math.min(1, (now - target.arrival) / (target.finale ? 990 : 890))
    const arrival = .11 + .89 * (1 - (1 - elapsed) ** 1.6)
    const progress = Math.min(entry, exit, arrival)
    const solid = smooth((progress - .92) / .08)
    nativeInk(element, target, solid)
    if (solid >= 1) return

    const { atlas, grains, cell, padding, scale: rasterScale } = shape
    const sway = Math.sin(time * .44)
    const direction = position < .38 ? -1 : 1
    const faded = .31 + .69 * smooth(progress / .49)
    const reachX = Math.min(width * .16, 182)
    const reachY = Math.min(height * .16, 114)
    for (let i = 0; i < grains.length; i++) {
      const grain = grains[i]
      // Stagger by both grain and column so each word coalesces over a wave.
      const column = grain.x / atlas.width
      const delay = .11 * column + .07 * (.5 + grain.wind * .5)
      const settle = .54 + .43 * column + .03 * (.5 + grain.wind * .5)
      const loose = 1 - smooth((progress - delay) / (settle - delay))
      const angle = grain.spin + (time * .34 + sway * .21) * loose
      const dx = loose * (Math.cos(angle) * reachX * (.38 + .62 * Math.abs(grain.wind)) + Math.sin(angle * 2) * 15)
      const dy = loose * (Math.sin(angle) * reachY * .76 + direction * (19 + 33 * grain.weight))
      const w = Math.min(cell, atlas.width - grain.x)
      const h = Math.min(cell, atlas.height - grain.y)
      const shrink = 1 - .86 * loose
      const x = box.left - padding + (grain.x + w * (1 - shrink) / 2) / rasterScale + dx
      const y = box.top - padding + (grain.y + h * (1 - shrink) / 2) / rasterScale + dy
      ctx.globalAlpha = (1 - solid) * faded
      ctx.drawImage(atlas, grain.x, grain.y, w, h, x, y, w * shrink / rasterScale, h * shrink / rasterScale)
      if (loose > .10 && i % 3 === 0) {
        const size = 3 + 2.7 * grain.weight
        ctx.globalAlpha = (1 - solid) * (.43 + .55 * grain.weight) * Math.sin(loose * 2.25)
        ctx.drawImage(ink[i % 3], x - size / 2, y - size / 2, size, size)
      }
    }
  }

  function paint() {
    ctx.clearRect(0, 0, width, height)
    const ink = sparks[resolvedTheme.value]
    const now = performance.now()
    ambient(ink)
    for (const element of visible) {
      const target = targets.get(element)
      if (target) drawInk(element, target, ink, now)
    }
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
      suspendedAt ??= performance.now()
      cancelAnimationFrame(frame)
      frame = lastTick = 0
      ctx.clearRect(0, 0, width, height)
      for (const [element, target] of targets) restore(element, target)
    } else if (!frame) {
      if (suspendedAt !== undefined) {
        const idle = performance.now() - suspendedAt
        for (const target of targets.values()) {
          if (target.arrival !== undefined) target.arrival += idle
        }
        suspendedAt = undefined
      }
      paint()
      frame = requestAnimationFrame(tick)
    }
  }

  function resize() {
    const box = surface.getBoundingClientRect()
    width = box.width
    height = box.height
    scale = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.25 : 1.5)
    surface.width = Math.max(1, Math.round(width * scale))
    surface.height = Math.max(1, Math.round(height * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    collect()
    invalidate()
    playback()
  }

  function selectionChange() {
    selected.clear()
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || !selection.rangeCount) return
    const range = selection.getRangeAt(0)
    for (const [element, target] of targets) {
      if (!range.intersectsNode(element)) continue
      selected.add(element)
      restore(element, target)
    }
  }

  const changes = new MutationObserver(records => {
    collect()
    for (const record of records) {
      const node = record.target
      const element = node instanceof Element ? node : node.parentElement
      const owner = element?.closest<HTMLElement>('[data-stage-ink]')
      const target = owner && targets.get(owner)
      if (target) target.shape = undefined
    }
  })
  changes.observe(home, { characterData: true, subtree: true, childList: true })
  const dimensions = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  dimensions?.observe(surface)
  const stopPlayback = watch([() => props.paused, prefersReducedMotion], playback, { flush: 'post' })
  const stopTheme = watch(resolvedTheme, invalidate, { flush: 'post' })
  const stopReveal = watch(() => props.revealed, () => {
    for (const [element, target] of targets) {
      if (!target.finale) continue
      target.arrival = undefined
      restore(element, target)
    }
    if (frame) paint()
  }, { flush: 'post' })
  document.fonts?.addEventListener('loadingdone', invalidate)
  document.addEventListener('visibilitychange', playback)
  document.addEventListener('selectionchange', selectionChange)
  if (!dimensions) window.addEventListener('resize', resize, { passive: true })
  resize()

  return () => {
    stopPlayback()
    stopTheme()
    stopReveal()
    cancelAnimationFrame(frame)
    intersection?.disconnect()
    dimensions?.disconnect()
    changes.disconnect()
    for (const [element, target] of targets) restore(element, target)
    document.fonts?.removeEventListener('loadingdone', invalidate)
    document.removeEventListener('visibilitychange', playback)
    document.removeEventListener('selectionchange', selectionChange)
    window.removeEventListener('resize', resize)
  }
}

onMounted(() => {
  const surface = canvas.value
  const ctx = surface?.getContext('2d')
  const home = surface?.closest<HTMLElement>('.home')
  if (surface && ctx && home) dispose = animate(surface, ctx, home)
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
.home [data-ink-painted] {
  opacity: var(--stage-native-ink, 1);
}
.home [data-ink-painted]:focus-within, .home a:focus-visible [data-ink-painted] {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .home [data-ink-painted] { opacity: 1; }
}
</style>
