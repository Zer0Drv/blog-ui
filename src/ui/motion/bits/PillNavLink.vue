<!-- Vue Bits PillNav, fill variant. David Haz, MIT + Commons Clause (../LICENSE.md).
     https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/PillNav/PillNav.vue -->
<template>
  <RouterLink :to="to" class="pill-nav__item" :class="{ 'pill-nav__item--row': row }">
    <span ref="fill" class="pill-nav__fill" aria-hidden="true" />
    <span class="pill-nav__face">{{ label }}</span>
    <span class="pill-nav__face-alt" :data-label="label" aria-hidden="true" />
  </RouterLink>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{ to: RouteLocationRaw; label: string; row?: boolean }>()

const fill = useTemplateRef<HTMLSpanElement>('fill')
let observer: ResizeObserver | undefined

onMounted(() => {
  const item = fill.value?.parentElement
  if (!item) return
  // PillNav grows its circle from the bottom midpoint to cover the two far corners.
  const measure = () => {
    const reach = Math.ceil(2 * Math.hypot(item.offsetWidth / 2, item.offsetHeight)) + 2
    item.style.setProperty('--pn-fill', `${reach}px`)
  }
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(item)
  }
})
onUnmounted(() => observer?.disconnect())
</script>

<style scoped lang="less">
.pill-nav__item {
  --pn-pad-x: clamp(12px, 1.25vw, 19px);
  --pn-fill-paint: linear-gradient(125deg, color-mix(in srgb, var(--accent) 89%, var(--metal)), var(--accent));
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 6px var(--pn-pad-x);
  border-radius: 999px;
  color: var(--muted);
  font: 600 .88rem/1.35 var(--font-body);
  text-decoration: none;
  white-space: nowrap;

  &:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  &[aria-current='page']::after {
    content: '';
    position: absolute;
    bottom: 4px;
    width: 3px;
    height: 3px;
    background: var(--accent-contrast);
    transform: rotate(45deg);
  }
}
.pill-nav__item--row {
  --pn-pad-x: 13px;
  display: flex;
  justify-content: flex-start;
  color: var(--text);
  white-space: normal;
  overflow-wrap: anywhere;
  border-radius: 7px;
  text-align: start;

  &[aria-current='page']::after { inset: auto 10px auto auto; }
  .pill-nav__face, .pill-nav__face-alt { padding-inline-end: 12px; }
}
.pill-nav__fill {
  position: absolute;
  top: 100%;
  left: 50%;
  z-index: -1;
  width: var(--pn-fill, 220%);
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--pn-fill-paint);
  transform: translate(-50%, -50%) scale(0);
  transition: transform .36s cubic-bezier(.4, 0, .2, 1);
  pointer-events: none;
}
.pill-nav__face, .pill-nav__face-alt {
  transition: transform .36s cubic-bezier(.22, 1, .36, 1);
  pointer-events: none;
}
.pill-nav__face-alt {
  position: absolute;
  inset: 0;
  margin-inline: var(--pn-pad-x);
  display: flex;
  align-items: center;
  justify-content: inherit;
  color: var(--accent-contrast);
  transform: translateY(100%);
  &::before { content: attr(data-label); }
}
.pill-on() {
  .pill-nav__fill { transform: translate(-50%, -50%) scale(1); transition: transform .55s cubic-bezier(.22, 1, .36, 1); }
  .pill-nav__face { transform: translateY(calc(-100% - 1rem)); }
  .pill-nav__face-alt { transform: translateY(0); }
}
.pill-nav__item:is([aria-current='page'], :focus-visible) { .pill-on(); }
@media (hover: hover) { .pill-nav__item:hover { .pill-on(); } }
@media (prefers-reduced-motion: reduce) {
  .pill-nav__item :is(.pill-nav__fill, .pill-nav__face, .pill-nav__face-alt) { transition: none !important; }
}
@media (forced-colors: active) {
  .pill-nav__item[aria-current='page'] { outline: 1px solid Highlight; outline-offset: -1px; }
}
</style>
