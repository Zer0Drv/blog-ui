<template>
  <svg ref="surface" class="crystal-optics" aria-hidden="true" focusable="false"
       viewBox="0 0 1408 600" preserveAspectRatio="none">
    <defs>
      <linearGradient :id="id('brass')" x1="0" y1="1" x2="1" y2="0" gradientUnits="objectBoundingBox">
        <stop stop-color="#a76c51" stop-opacity=".3" />
        <stop offset=".31" stop-color="#f5cfa7" />
        <stop offset=".47" stop-color="#c78858" stop-opacity=".45" />
        <stop offset=".76" stop-color="#ffe8bf" />
        <stop offset="1" stop-color="#b97848" stop-opacity=".65" />
      </linearGradient>
      <linearGradient :id="id('beam')" gradientUnits="userSpaceOnUse" x1="1002" y1="165" x2="730" y2="380">
        <stop stop-color="#fff2c9" stop-opacity=".8" />
        <stop offset=".25" stop-color="#efb7de" stop-opacity=".44" />
        <stop offset=".66" stop-color="#d7a4ee" stop-opacity=".18" />
        <stop offset="1" stop-color="#c797e2" stop-opacity="0" />
      </linearGradient>
      <linearGradient :id="id('flare')" x2="0" y2="1">
        <stop stop-color="#fff0cc" stop-opacity="0" />
        <stop offset=".38" stop-color="#ffdeba" stop-opacity=".9" />
        <stop offset=".48" stop-color="#f0d8ff" stop-opacity=".6" />
        <stop offset="1" stop-color="#bf91cb" stop-opacity="0" />
      </linearGradient>
      <linearGradient :id="id('edge')" x2="1" y2=".7">
        <stop stop-color="#fce6ce" /><stop offset=".32" stop-color="#a986b8" />
        <stop offset=".61" stop-color="#ffead2" /><stop offset="1" stop-color="#aa809c" />
      </linearGradient>
      <clipPath :id="id('stone-cut')"><path :d="cut" /></clipPath>
      <clipPath :id="id('core-cut')">
        <path d="M1026 61 1087 145 1088 369 1027 478 970 371 970 147Z" />
      </clipPath>
      <g :id="id('crystal')">
        <path :d="cut" fill="#7a5375" />
        <image :href="stageTexture" x="-256" y="-65" width="352" height="150"
               :clip-path="url('stone-cut')" />
        <path d="M-2-24 6-10 2 12-11 2Z" fill="#f6d5f5" opacity=".27" />
        <path d="M-2-24 12-8 6-10Z" fill="#fff2e3" opacity=".72" />
        <path d="M6-10 12-8 10 9-1 25 2 12Z" fill="#744475" opacity=".55" />
        <path d="M-11 2 2 12-1 25Z" fill="#ffc58c" opacity=".46" />
        <path d="M-2-24 6-10 2 12-1 25M-11 2 2 12 10 9M6-10 12-8"
              fill="none" :stroke="url('edge')" stroke-width=".65" opacity=".84" />
        <path d="m-7-3 6 6-3 3 8 3m-4-24 3 5-2 4 5 3" fill="none" stroke="#efd6f4"
              stroke-width=".5" opacity=".65" />
        <path :d="cut" fill="none" :stroke="url('edge')" stroke-width=".9" />
      </g>
    </defs>

    <g class="optics-rays">
      <g ref="rays">
        <path d="M992 155 711 366 706 394Z M992 155 742 408 770 398Z"
              :fill="url('beam')" opacity=".55" />
        <path d="M992 155 721 382 744 370Z M992 155 780 352 794 346Z"
              :fill="url('beam')" opacity=".7" />
        <path d="m992 155-226 201m226-201L736 377" :stroke="url('beam')" fill="none" stroke-width="1" />
      </g>
      <g ref="glint" :clip-path="url('core-cut')">
        <path d="m972 145 17 11 37-95-31 111-11 158-10 44Z" :fill="url('flare')" opacity=".65" />
        <path d="m1043 129 42 16-1 221-9-193Z" :fill="url('flare')" opacity=".45" />
        <path d="m978 359 21 18 29 98-44-82Z" :fill="url('flare')" opacity=".65" />
        <path d="m974 300 65-59 45-62m-110 146 69-70 41-53" fill="none"
              stroke="#f6d7f9" stroke-width="1.15" opacity=".7" />
      </g>
    </g>

    <g class="optics-sigil" transform="translate(1019 258) scale(1 .955)"
       fill="none" :stroke="url('brass')">
      <g ref="outerRing" class="optics-sigil__outer">
        <path :d="outerTicks" stroke-width="1.1" />
        <circle r="260" stroke-width="1" stroke-dasharray="52 88 2 8 2 174" opacity=".85" />
        <g v-for="bearing in 8" :key="bearing" :transform="`rotate(${bearing * 45})`">
          <path d="m0-255 3.2 5.3-3.2 5.3-3.2-5.3Z" stroke-width="1.1" />
          <circle cy="-250" r=".95" fill="#ffdd9f" stroke="none" />
        </g>
      </g>
      <g ref="innerRing" class="optics-sigil__inner">
        <path :d="innerTicks" stroke-width=".9" />
        <circle r="195" stroke-width="1" stroke-dasharray="107 90 3 13" />
        <g v-for="bearing in 6" :key="bearing" :transform="`rotate(${bearing * 60 + 16})`">
          <path d="m-6-193 6-6 6 6m-6-5v7" stroke-width="1.1" />
        </g>
      </g>
    </g>

    <g v-for="stone in stones" :key="stone.x" :transform="`translate(${stone.x} ${stone.y})`">
      <g class="optics-prism" :opacity="stone.opacity">
        <g :transform="`rotate(${stone.angle}) scale(${stone.size})`">
          <use :href="`#${id('crystal')}`" />
          <path class="optics-prism__flash" d="M-2-24 6-10 2 12-5-3Z"
                fill="#fff2e8" opacity=".16" />
        </g>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue'
import stageTexture from '../../assets/crystal-sanctum.webp'
import { prefersReducedMotion } from '../../preferences'

const props = withDefaults(defineProps<{ paused?: boolean; progress?: number }>(), { paused: false, progress: 0 })
const surface = useTemplateRef<SVGSVGElement>('surface')
const rays = useTemplateRef<SVGGElement>('rays')
const glint = useTemplateRef<SVGGElement>('glint')
const outerRing = useTemplateRef<SVGGElement>('outerRing')
const innerRing = useTemplateRef<SVGGElement>('innerRing')
const prefix = useId()
const id = (name: string) => `optics-${prefix}-${name}`
const url = (name: string) => `url(#${id(name)})`
const cut = 'M-2-24 12-8 10 9-1 25-11 2-9-12Z'
const stones = [
  { x: 813, y: 193, angle: -42, size: .60, depth: .65, opacity: .82 },
  { x: 1140, y: 79, angle: 26, size: .49, depth: .8, opacity: .73 },
  { x: 1239, y: 409, angle: -42, size: .86, depth: 1.4, opacity: .94 },
  { x: 939, y: 487, angle: 21, size: .37, depth: 1.1, opacity: .72 }
]

function dialTicks(count: number, radius: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * Math.PI * 2 / count
    const depth = i % 6 === 0 ? 7 : i % 3 === 0 ? 4.4 : 2.5
    const point = (r: number) => `${(Math.sin(angle) * r).toFixed(2)} ${(-Math.cos(angle) * r).toFixed(2)}`
    return `M${point(radius)}L${point(radius - depth)}`
  }).join('')
}
const outerTicks = dialTicks(144, 267)
const innerTicks = dialTicks(60, 189)
let hero: HTMLElement | null = null
let projection: HTMLElement | null = null
let fragments: Array<{ group: SVGGElement; flash: SVGPathElement | null }> = []
let observer: IntersectionObserver | undefined
let visible = false
let frame = 0
let lastDraw = 0
let elapsed = 0
let pointer: { x: number; y: number } | null = null
let x = 0
let y = 0
let previousX = 0
let previousY = 0
let measure = true
let rect: DOMRect | undefined

function render(seconds = 0) {
  if (measure) {
    rect = hero?.getBoundingClientRect()
    measure = false
  }
  const targetX = pointer && rect?.width ? Math.max(-1, Math.min(1, (pointer.x - rect.left) / rect.width * 2 - 1)) : 0
  const targetY = pointer && rect?.height ? Math.max(-1, Math.min(1, (pointer.y - rect.top) / rect.height * 2 - 1)) : 0
  const settle = 1 - Math.exp(-9 * seconds)
  x += (targetX - x) * settle
  y += (targetY - y) * settle
  const progress = Math.max(0, Math.min(1, props.progress))
  if (Math.abs(x - previousX) + Math.abs(y - previousY) > .0005) {
    projection?.style.setProperty('--stage-pan-x', `${(x * 4).toFixed(2)}px`)
    projection?.style.setProperty('--stage-pan-y', `${(y * 3).toFixed(2)}px`)
    previousX = x
    previousY = y
  }
  outerRing.value?.setAttribute('transform', `rotate(${(elapsed * 2.5 + progress * 118 + x * 5).toFixed(2)})`)
  innerRing.value?.setAttribute('transform', `rotate(${(-elapsed * 4.5 - progress * 152 - x * 8).toFixed(2)})`)
  const phase = elapsed * .59
  const rayAngle = Math.sin(phase) * 4 + x * 16 - y * 5 + progress * 23
  rays.value?.setAttribute('transform', `rotate(${rayAngle.toFixed(2)} 992 155)`)
  rays.value?.setAttribute('opacity', (.48 + Math.sin(phase + y) * .12 + progress * .24).toFixed(3))
  glint.value?.setAttribute('opacity', (.57 + Math.sin(phase * 1.35 + x * 1.8 + progress * 7) * .33).toFixed(3))
  fragments.forEach(({ group, flash }, index) => {
    const { depth } = stones[index]
    const arc = phase * (.68 + depth * .36) + index * 2.13
    const dx = (Math.sin(arc) * 4 + x * 10 + Math.sin(progress * 3.5 + index) * progress * 23) * depth
    const dy = (Math.cos(arc * .87) * 7 + y * 8 - progress * 26) * depth
    const angle = Math.sin(arc) * 8 + x * 14 + progress * (index % 2 ? 54 : -48)
    const breadth = .84 + Math.cos(arc + x + progress * 4) * .16
    group.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${breadth.toFixed(3)} 1)`)
    flash?.setAttribute('opacity', (.05 + .35 * Math.max(0, Math.cos(arc + x - y + progress * 4)) ** 3).toFixed(3))
  })
}

function animate(now: number) {
  frame = 0
  if (!lastDraw || now - lastDraw >= 1000 / 30 - 1) {
    const delta = lastDraw ? Math.min(.06, (now - lastDraw) / 1000) : 0
    elapsed += delta
    render(delta)
    lastDraw = now
  }
  frame = requestAnimationFrame(animate)
}

function syncPlayback() {
  if (hero && visible && !document.hidden && !props.paused && !prefersReducedMotion.value) {
    if (!frame) {
      lastDraw = 0
      measure = true
      frame = requestAnimationFrame(animate)
    }
  } else {
    cancelAnimationFrame(frame)
    frame = 0
  }
}
function onPointer(event: PointerEvent) {
  if (event.pointerType !== 'touch') pointer = { x: event.clientX, y: event.clientY }
}
function releasePointer() { pointer = null }
function onViewportChange() { measure = true }

onMounted(() => {
  hero = surface.value?.closest<HTMLElement>('.hero') ?? null
  projection = surface.value?.closest<HTMLElement>('.hero-projection') ?? null
  if (!hero || !surface.value) return
  fragments = [...surface.value.querySelectorAll<SVGGElement>('.optics-prism')].map(group =>
    ({ group, flash: group.querySelector<SVGPathElement>('.optics-prism__flash') }))
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      syncPlayback()
    })
    observer.observe(hero)
  } else {
    visible = true
  }
  hero.addEventListener('pointermove', onPointer, { passive: true })
  hero.addEventListener('pointerleave', releasePointer)
  window.addEventListener('resize', onViewportChange, { passive: true })
  window.addEventListener('scroll', onViewportChange, { passive: true })
  document.addEventListener('visibilitychange', syncPlayback)
  syncPlayback()
})
watch([() => props.paused, prefersReducedMotion], syncPlayback)
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
  hero?.removeEventListener('pointermove', onPointer)
  hero?.removeEventListener('pointerleave', releasePointer)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange)
  document.removeEventListener('visibilitychange', syncPlayback)
  projection?.style.removeProperty('--stage-pan-x')
  projection?.style.removeProperty('--stage-pan-y')
})
</script>

<style scoped lang="less">
.crystal-optics {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
}
.optics-sigil { opacity: .82; }
.optics-rays { mix-blend-mode: screen; }
</style>
