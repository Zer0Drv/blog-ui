<!-- Vue Bits GlideSelect (David Haz), 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16, Micro/GlideSelect. See ../LICENSE.md. -->
<template>
  <div ref="menu" class="glide-menu" :class="{ 'glide-menu--grid': grid }" @pointerover="follow" @focusin="follow">
    <span ref="pill" class="glide-menu__pill" aria-hidden="true" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

const menu = useTemplateRef<HTMLDivElement>('menu')
const pill = useTemplateRef<HTMLSpanElement>('pill')
const props = defineProps<{ grid?: boolean }>()
const rows = '[role="option"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]'
function highlight(row: HTMLElement | null) {
  if (!row || !pill.value || !menu.value || row.hasAttribute('data-disabled')) return
  // GlideSelect translates a single highlight between rows. Measured rows also fit wrapped titles.
  if (props.grid) {
    const cell = row.getBoundingClientRect()
    const grid = menu.value.getBoundingClientRect()
    pill.value.style.width = row.offsetWidth + 'px'
    pill.value.style.transform = `translate(${cell.left - grid.left}px, ${cell.top - grid.top}px)`
  } else {
    pill.value.style.transform = `translateY(${row.offsetTop}px)`
  }
  pill.value.style.height = row.offsetHeight + 'px'
  pill.value.style.opacity = '1'
}
function follow(event: Event) {
  if (event.target instanceof Element) highlight(event.target.closest<HTMLElement>(props.grid ? '[data-date]' : rows))
}
onMounted(() => highlight(menu.value?.querySelector<HTMLElement>('[data-highlighted],[data-state="checked"],[data-selected],[data-focused]') ?? null))
</script>

<style scoped lang="less">
.glide-menu { position: relative; isolation: isolate; }
.glide-menu__pill {
  position: absolute; z-index: -1; inset: 0 0 auto; opacity: 0;
  pointer-events: none; border-radius: calc(var(--radius) - 4px);
  background: linear-gradient(105deg, color-mix(in srgb, var(--metal) 22%, var(--surface)), var(--accent-soft));
  box-shadow: inset 2px 0 var(--metal);
  transition: transform 220ms cubic-bezier(.23,1,.32,1), height 150ms ease, opacity 150ms ease;
}
@media (prefers-reduced-motion: reduce) { .glide-menu__pill { transition: none; } }
.glide-menu--grid .glide-menu__pill { right: auto; }
</style>
