<!-- Adapted from Vue Bits ClickSpark at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See LICENSE.md. -->
<template>
  <span ref="root" class="click-spark" @click="emitSpark">
    <slot />
    <span class="click-spark__layer" aria-hidden="true">
      <span
        v-for="burst in bursts"
        :key="burst.id"
        class="click-spark__burst"
        :style="{ left: burst.x + 'px', top: burst.y + 'px' }"
        @animationend.self="clearBurst(burst.id)"
      >
        <span v-for="index in 5" :key="index" class="click-spark__ray" :style="{ '--spark-angle': index * 72 + 'deg' }" />
      </span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { prefersReducedMotion } from '../../preferences'

const props = defineProps<{ disabled?: boolean; manual?: boolean }>()
const bursts = ref<{ id: number; x: number; y: number }[]>([])
const root = useTemplateRef<HTMLElement>('root')
let nextId = 0

watch([() => props.disabled, prefersReducedMotion], ([disabled, reduced]) => {
  if (disabled || reduced) bursts.value = []
})

function emitSpark(event: MouseEvent) {
  if (props.manual || props.disabled || prefersReducedMotion.value) return

  const container = root.value
  // A control can replace its icon before the click reaches this wrapper.
  const clicked = event.composedPath().find((part): part is Element =>
    part instanceof Element && part.matches('button, a[href], [role="button"]')
  )
  if (!container || !clicked || !container.contains(clicked) || clicked.matches(':disabled, [aria-disabled="true"]')) return

  const box = container.getBoundingClientRect()
  const target = clicked.getBoundingClientRect()
  const x = event.detail ? event.clientX : target.left + target.width / 2
  const y = event.detail ? event.clientY : target.top + target.height / 2
  addBurst(x - box.left, y - box.top)
}

function addBurst(x: number, y: number) {
  bursts.value = [...bursts.value.slice(-2), { id: ++nextId, x, y }]
}

function pulse() {
  if (!root.value || props.disabled || prefersReducedMotion.value) return
  const box = root.value.getBoundingClientRect()
  addBurst(box.width / 2, box.height / 2)
}

defineExpose({ pulse })

function clearBurst(id: number) {
  bursts.value = bursts.value.filter(burst => burst.id !== id)
}
</script>

<style scoped lang="less">
.click-spark { position: relative; display: inline-flex; }
.click-spark__layer { position: absolute; z-index: 1; inset: 0; pointer-events: none; }
.click-spark__burst { position: absolute; animation: spark-age 220ms ease-out both; }
.click-spark__ray {
  position: absolute;
  width: 4px;
  height: 1px;
  transform-origin: left center;
  background: var(--motion-spark-color, var(--accent));
  animation: spark-expansion 220ms ease-out both;
}

@keyframes spark-age {
  from { opacity: .75; }
  to { opacity: 0; }
}

@keyframes spark-expansion {
  from { transform: rotate(var(--spark-angle)) translateX(4px); }
  to { transform: rotate(var(--spark-angle)) translateX(18px); }
}

@media (prefers-reduced-motion: reduce) {
  .click-spark__layer { display: none; }
}
</style>
