<!-- Vue Bits Circular Gallery drives the arc, scroll damping and fling-to-snap.
     Native article links share the same transforms used by the cursor. See bits/circularGallery.ts. -->
<template>
  <section v-if="articles.length" class="arc-gallery" :aria-labelledby="headingId" @keydown="onKey">
    <header class="arc-header">
      <h2 :id="headingId">{{ t('public.galleryTitle') }}</h2>
      <div v-if="articles.length > 1" class="arc-controls">
        <span class="arc-count" aria-hidden="true">{{ activeIndex + 1 }} / {{ articles.length }}</span>
        <button type="button" :aria-label="t('public.previousCard')" :title="t('public.previousCard')" @click="goTo(target - 1)"><ChevronLeft :size="18" aria-hidden="true" /></button>
        <button type="button" :aria-label="t('public.nextCard')" :title="t('public.nextCard')" @click="goTo(target + 1)"><ChevronRight :size="18" aria-hidden="true" /></button>
      </div>
    </header>
    <div ref="stage" class="arc-stage" :class="{ 'arc-stage--deck': articles.length > 1 }"
      :style="{ '--card-width': cardWidth + 'px' }" @pointerdown="startDrag" @pointermove="moveDrag"
      @pointerup="endDrag" @pointercancel="cancelDrag" @lostpointercapture.self="cancelDrag"
      @pointerleave="!dragging && cancelDrag()" @click.capture="afterDrag">
      <RouterLink v-for="card in cards" :key="card.slot" :to="articlePath(card.article)" custom v-slot="{ href, navigate, isExactActive }">
        <HoloCard :href="href" class="arc-card" :light="foil" :still="still" :aria-current="isExactActive ? 'page' : undefined"
          :aria-hidden="card.echo || undefined" :class="{ 'arc-card--active': card.slot === Math.round(position) }"
          :data-card-slot="card.slot" :tabindex="card.slot === Math.round(position) ? 0 : -1"
          :style="card.style" draggable="false" @click="navigate" @dragstart.prevent>
          <template #art>
            <ArticleCardSeal v-if="showSeals && (!card.cover || failedCovers.has(card.cover))" :identity="String(card.article.id)" />
            <img v-if="card.cover && !failedCovers.has(card.cover)" :src="card.cover" alt="" draggable="false" loading="lazy" decoding="async" @error="failedCovers.add(card.cover)" />
          </template>
          <span class="arc-caption">
            <span class="arc-title">{{ card.article.title }}</span>
            <span class="arc-foot"><span>{{ card.article.author?.nickname || card.article.author?.username }}</span><ArrowUpRight :size="17" aria-hidden="true" /></span>
          </span>
        </HoloCard>
      </RouterLink>
    </div>
    <span v-if="articles.length > 1" class="sr-only" aria-live="polite" aria-atomic="true">{{ articles[activeIndex]?.title }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, useId, useTemplateRef, watch } from 'vue'
import { ArrowUpRight, ChevronLeft, ChevronRight } from '@lucide/vue'
import { t } from '../../i18n'
import type { ArticleSummary } from '../../api/types'
import { resolveUploadUrl } from '../../api/upload'
import { articlePath } from '../../utils/articleLink'
import { prefersReducedMotion } from '../../preferences'
import ArticleCardSeal from './ArticleCardSeal.vue'
import HoloCard from './bits/HoloCard.vue'
import { createHoloFoil } from './bits/holoFoil'
import { galleryArc, galleryClipping, followGallery, snapGallery, type DragSample } from './bits/circularGallery'

const props = defineProps<{ articles: ArticleSummary[]; paused?: boolean }>()
const headingId = useId()
const foil = createHoloFoil()
onBeforeUnmount(foil.dispose)
const stage = useTemplateRef<HTMLElement>('stage')
const showSeals = ref(false)
const width = ref(800)
const position = ref(0)
const target = ref(0)
const dragging = ref(false)
const failedCovers = reactive(new Set<string>())
const still = computed(() => Boolean(props.paused || prefersReducedMotion.value))
const cardWidth = computed(() => Math.min(270, width.value * .64))
const pitch = computed(() => cardWidth.value * (width.value < 600 ? .93 : 1.04))
const wrap = (index: number, length: number) => (index % length + length) % length
const activeIndex = computed(() => props.articles.length ? wrap(target.value, props.articles.length) : 0)
let frame = 0
let drag: { id: number; x: number; y: number; origin: number; samples: DragSample[] } | undefined
let blockClick = false

const cards = computed(() => {
  const count = props.articles.length
  if (!count) return []
  const half = Math.max(width.value / 2, pitch.value)
  const depth = half * .24
  // Keep the outgoing card mounted until its last corner clears the crop.
  // A short deck briefly shows the same story at opposite ends of the arc.
  const reach = Math.min(count / 2 + .5, (width.value / 2 + cardWidth.value * .83) / pitch.value)
  const first = count <= 2 ? 0 : Math.ceil(position.value - reach)
  const last = count <= 2 ? count - 1 : Math.floor(position.value + reach)
  return Array.from({length: last - first + 1}, (_, i) => {
    const slot = first + i
    const article = props.articles[wrap(slot, count)]
    const distance = slot - position.value
    const x = distance * pitch.value
    const { y, angle } = galleryArc(x, half, depth)
    const scale = 1 - Math.min(1, Math.abs(distance)) * .105
    const { fraction, span } = galleryClipping(x, angle, scale, cardWidth.value, width.value)
    const seam = count <= 2 ? 1 : Math.max(0, Math.min(1, count / 2 + .5 - Math.abs(distance)))
    const cardOpacity = 1 - Math.min(1, Math.abs(distance)) * .07 - fraction * .48
    // Aim the gradient at the screen edge even as the face tilts. The inner
    // side stays sharp and the outer strip softens as more of it leaves view.
    const feather = Math.min(span * .30, width.value * .09)
    return {slot, article, echo: count > 2 && (distance >= count / 2 || distance < -count / 2), cover: resolveUploadUrl(article.cover), style: {
      transform: `translateX(-50%) translate3d(${x}px, ${y}px, 0) rotate(${angle}rad) scale(${scale})`,
      opacity: cardOpacity * seam,
      visibility: (seam === 0 || fraction >= 1 ? 'hidden' : 'visible') as 'hidden' | 'visible',
      '--rim-angle': (x < 0 ? 90 : 270) - angle * 180 / Math.PI + 'deg',
      '--rim-blur': Math.min(3.8, fraction * 9).toFixed(2) + 'px',
      '--rim-clear': (100 * (fraction + feather / span)).toFixed(2) + '%',
      '--rim-solid': (fraction * 100).toFixed(2) + '%',
      '--rim-display': fraction > 0 && fraction < 1 ? 'block' : 'none',
      zIndex: Math.round(100 - Math.abs(distance) * 10)
    }}
  })
})

watch(stage, (element, _, cleanup) => {
  if (!element) return
  if (!showSeals.value && typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        showSeals.value = true
        observer.disconnect()
      }
    }, { rootMargin: '100% 0px' })
    observer.observe(element)
    cleanup(() => observer.disconnect())
  } else {
    showSeals.value = true
  }
  const resize = () => { width.value = Math.max(1, element.clientWidth) }
  resize()
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    cleanup(() => observer.disconnect())
  } else {
    window.addEventListener('resize', resize)
    cleanup(() => window.removeEventListener('resize', resize))
  }
}, {flush:'post'})

function stopFlight() { cancelAnimationFrame(frame); frame = 0 }

function goTo(slot: number) {
  if (!props.articles.length) return
  if (props.articles.length <= 2) slot = wrap(slot, props.articles.length)
  stopFlight()
  target.value = slot
  if (still.value || Math.abs(slot - position.value) > 2.5) { position.value = slot; return }
  let last = performance.now()
  function settle(now: number) {
    const spacing = pitch.value
    const goal = slot * spacing
    const next = followGallery(position.value * spacing, goal, (now - last) / 1000, .25)
    last = now
    position.value = next === goal ? slot : next / spacing
    frame = next === goal ? 0 : requestAnimationFrame(settle)
  }
  frame = requestAnimationFrame(settle)
}

function startDrag(e: PointerEvent) {
  blockClick = false
  if (e.button || !e.isPrimary || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || props.articles.length < 2) return
  stopFlight()
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, origin:position.value, samples:[{ x: e.clientX, t: performance.now() }]}
}

function moveDrag(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y
  if (!dragging.value) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return
    if (Math.abs(dy) > Math.abs(dx)) { cancelDrag(); return }
    dragging.value = true
    stage.value?.setPointerCapture(e.pointerId)
  }
  const next = drag.origin - dx / pitch.value
  position.value = props.articles.length === 2 ? Math.max(0, Math.min(1, next)) : next
  drag.samples.push({x: e.clientX, t: performance.now()})
  if (drag.samples.length > 6) drag.samples.shift()
}

function endDrag(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const slot = dragging.value ? snapGallery(position.value * pitch.value, pitch.value, drag.samples, performance.now()) : target.value
  const landing = props.articles.length === 2 ? Math.max(0, Math.min(1, slot)) : slot
  blockClick = dragging.value
  drag = undefined
  dragging.value = false
  if (stage.value?.hasPointerCapture(e.pointerId)) stage.value.releasePointerCapture(e.pointerId)
  goTo(landing)
}

function cancelDrag() {
  if (!drag) return
  const landing = dragging.value ? Math.round(position.value) : target.value
  drag = undefined
  dragging.value = false
  goTo(landing)
}

function afterDrag(e: MouseEvent) {
  if (blockClick && e.detail > 0) {
    e.preventDefault()
    e.stopPropagation()
    blockClick = false
  }
}

async function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || props.articles.length < 2) return
  let slot: number
  if (e.key === 'ArrowRight') slot = target.value + 1
  else if (e.key === 'ArrowLeft') slot = target.value - 1
  else if (e.key === 'Home') slot = 0
  else if (e.key === 'End') slot = props.articles.length - 1
  else return
  e.preventDefault()
  goTo(slot)
  if (e.target instanceof Element && e.target.closest('.arc-card')) {
    slot = target.value
    // A Home/End jump can land outside the small window of mounted links.
    if (!cards.value.some(card => card.slot === slot)) {
      stopFlight()
      position.value = slot
    }
    await nextTick()
    stage.value?.querySelector<HTMLElement>(`[data-card-slot="${slot}"]`)?.focus({preventScroll:true})
  }
}

watch(() => props.articles.map(a => a.id), (ids, previous) => {
  const id = previous.length ? previous[wrap(target.value, previous.length)] : undefined
  stopFlight()
  drag = undefined
  dragging.value = false
  position.value = target.value = Math.max(0, ids.findIndex(value => value === id))
})
watch(still, frozen => { if (frozen) { stopFlight(); position.value = target.value } })
onBeforeUnmount(stopFlight)
</script>

<style scoped lang="less">
.arc-gallery { max-width: 1100px; min-width: 0; margin-inline: auto; scroll-margin-block-start: calc(var(--stage-header-height) + 20px); }
.arc-header { display: flex; align-items: baseline; justify-content: space-between; gap: 20px; }
.arc-header h2 { margin: 0; color: var(--text); font: 600 clamp(1.65rem, 3.25vw, 3rem)/1.17 var(--font-display); letter-spacing: -.035em; }
.arc-controls { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.arc-count { margin-inline-end: 8px; color: var(--muted); font: .75rem var(--font-mono); white-space: nowrap; }
.arc-controls button {
  display: grid; place-items: center; width: 44px; height: 44px; color: var(--text);
  border: 1px solid var(--control-border); border-radius: 50%; background: var(--surface);
  &:hover { color: var(--accent); border-color: var(--accent); }
}
.arc-stage {
  position: relative; isolation: isolate; margin-block-start: clamp(14px, 3vw, 36px);
  height: calc(var(--card-width) * 1.3 + clamp(72px, 13vw, 160px)); overflow: clip; touch-action: pan-y pinch-zoom;
  user-select: none;
}
.arc-stage--deck {
  --edge-fade: clamp(24px, 6%, 70px);
  mask-image: linear-gradient(90deg, transparent, #000 var(--edge-fade), #000 calc(100% - var(--edge-fade)), transparent);
}
.arc-card {
  position: absolute; left: 50%; top: 12px; display: flex; flex-direction: column;
  width: var(--card-width); height: calc(var(--card-width) * 1.3); box-sizing: border-box;
  padding: 6px; border: 1px solid var(--metal); border-radius: 9px; text-decoration: none;
  transform-origin: 50% 52%; color: var(--text); background: var(--surface);
  box-shadow: 0 9px 18px rgb(19 10 24 / 23%), inset 0 0 0 2px var(--surface), inset 0 0 0 3px var(--border);
  &::after {
    content: ''; display: var(--rim-display); position: absolute; inset: 0; z-index: 4; border-radius: inherit; pointer-events: none;
    backdrop-filter: blur(var(--rim-blur));
    mask-image: linear-gradient(var(--rim-angle), #000 var(--rim-solid), transparent var(--rim-clear));
  }
  &--active { box-shadow: 0 12px 24px rgb(19 10 24 / 27%), inset 0 0 0 2px var(--surface), inset 0 0 0 3px var(--metal); }
  &:hover .arc-title, &:focus-visible .arc-title { text-decoration: underline; text-underline-offset: .15em; }
}
.arc-card :deep(.holo-card__art) > :is(canvas, img) {
  display: block; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
}
.arc-caption { position: relative; z-index: 2; pointer-events: none; display: flex; flex-direction: column; min-height: 39%; padding: clamp(10px, 1.4vw, 17px); gap: 7px; }
.arc-title {
  display: -webkit-box; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  overflow-wrap: anywhere; color: var(--text); font: 600 clamp(1.15rem, 2.4vw, 1.65rem)/1.2 var(--font-display);
}
.arc-foot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: .7rem; font-size: .78rem; color: var(--text); }
.arc-foot span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.arc-foot svg { color: var(--accent); flex-shrink: 0; }
@media (max-width: 620px) {
  .arc-controls { gap: 4px; }
  .arc-count { margin-inline-end: 2px; }
  .arc-stage { height: calc(var(--card-width) * 1.3 + 67px); }
}
</style>
