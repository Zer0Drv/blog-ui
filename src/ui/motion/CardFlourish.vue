<template>
  <div class="card-flourish" :style="phaseStyles" aria-hidden="true">
    <div class="card-flourish__fan">
      <div class="stage-card stage-card--queen">
        <div class="stage-card__face">
          <span class="stage-card__index">Q<small>♥︎</small></span>
          <span class="stage-card__royal">♛</span>
          <span class="stage-card__index stage-card__index--bottom">Q<small>♥︎</small></span>
        </div>
      </div>
      <div class="stage-card stage-card--middle">
        <div class="stage-card__face">
          <span class="stage-card__index">A<small>♦︎</small></span>
          <span class="stage-card__royal">♦︎</span>
          <span class="stage-card__index stage-card__index--bottom">A<small>♦︎</small></span>
        </div>
      </div>
      <div class="stage-card stage-card--ace">
        <div class="stage-card__turn">
          <div class="stage-card__face stage-card__face--front">
            <span class="stage-card__index">A<small>♠︎</small></span>
            <span class="stage-card__pip">♠︎</span>
            <span class="stage-card__index stage-card__index--bottom">A<small>♠︎</small></span>
          </div>
          <div class="stage-card__face stage-card__face--back">
            <span class="stage-card__engraving"><i>✦</i></span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { prefersReducedMotion } from '../../preferences'

const props = withDefaults(defineProps<{ progress?: number; paused?: boolean }>(), { progress: 0, paused: false })

const progress = computed<number>(previous => {
  if (prefersReducedMotion.value) return 0
  if (props.paused) return previous ?? 0
  return props.progress
})

function phase(value: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

const phaseStyles = computed(() => {
  const t = progress.value
  const gather = phase(t, 0, 0.52)
  return {
    '--spread': 1 - gather,
    '--card-scale': 1 + gather * 0.24,
    '--stack-opacity': 1 - phase(t, 0.48, 0.58),
    '--turn-angle': (180 * (1 - phase(t, 0.52, 0.80))) + 'deg',
    '--fan-opacity': 1 - phase(t, 0.84, 0.96)
  }
})
</script>

<style scoped lang="less">
.card-flourish {
  --card-width: clamp(72px, 7.4vw, 116px);
  --start-x: 16%;
  --start-y: 22%;
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: clip;
  pointer-events: none;
  user-select: none;
}
.card-flourish__fan {
  position: absolute;
  inset: 0;
  opacity: var(--fan-opacity);
  transform: translate3d(calc(var(--start-x) * var(--spread)), calc(var(--start-y) * var(--spread)), 0);
}
.stage-card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--card-width);
  aspect-ratio: 5 / 7;
  font-family: Georgia, "Times New Roman", serif;
  line-height: 1;
  transform-origin: 50% calc(50% + 35% * var(--spread));
  transform: translate(-50%, -50%) translateX(calc(var(--offset) * var(--spread)))
    rotate(calc(var(--angle) * var(--spread))) scale(var(--card-scale));
}
.stage-card--queen {
  --angle: -26deg;
  --offset: calc(-.62 * var(--card-width));
  color: #8c2845;
  opacity: var(--stack-opacity);
}
.stage-card--middle { --angle: -4deg; --offset: 0px; color: #8c2845; opacity: var(--stack-opacity); }
.stage-card--ace { --angle: 18deg; --offset: calc(.52 * var(--card-width)); color: #322330; }
.stage-card__turn {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform: perspective(680px) rotateY(var(--turn-angle));
}
.stage-card__face {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid #d5b37b;
  border-radius: calc(var(--card-width) * .075);
  background: linear-gradient(135deg, #fff6de, #f2e6cc 59%, #dac39a);
  box-shadow: 1px 2px 0 #8f714f, 0 8px 17px #0f041459;
  backface-visibility: hidden;

  &::before { content: ''; position: absolute; inset: 5%; border: 1px solid #b48e5370; border-radius: 4%; }
}
.stage-card__face--front { transform: rotateY(0deg); }
.stage-card__face--back {
  border: 3px solid #eeddbb;
  background: #50263f;
  transform: rotateY(180deg);
  &::before { inset: 4%; border: 1px solid #cda66b; }
}
.stage-card__index {
  position: absolute;
  top: 6%;
  left: 8%;
  display: grid;
  justify-items: center;
  font-size: calc(var(--card-width) * .195);
  font-weight: 600;
  small { font-size: .7em; }
}
.stage-card__index--bottom { inset: auto 8% 6% auto; transform: rotate(180deg); }
.stage-card__pip, .stage-card__royal {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  font-size: calc(var(--card-width) * .74);
}
.stage-card__pip::after {
  content: '✦';
  position: absolute;
  top: 48%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #f3ddac;
  font-size: calc(var(--card-width) * .14);
}
.stage-card__royal { font-size: calc(var(--card-width) * .59); }
.stage-card__engraving {
  position: absolute;
  inset: 9%;
  display: grid;
  place-items: center;
  border: 1px solid #c19a68;
  background: repeating-linear-gradient(40deg, transparent 0 5px, #e2bd762c 5px 6px),
    repeating-linear-gradient(-40deg, transparent 0 5px, #e2bd762c 5px 6px);
  &::before, &::after {
    content: '';
    position: absolute;
    inset: 8% 19%;
    border: 1px solid #d8ac6d;
    border-radius: 50%;
    transform: rotate(30deg);
  }
  &::after { transform: rotate(-30deg); }
  i {
    display: grid;
    place-items: center;
    width: 64%;
    aspect-ratio: 1;
    border: 1px solid #e0bf8e;
    border-radius: 50%;
    color: #f6d89c;
    background: #49213d;
    font-size: calc(var(--card-width) * .28);
    font-style: normal;
  }
}
@media (max-width: 900px) {
  .card-flourish { --card-width: clamp(60px, 8.4vw, 75px); --start-x: 28%; --start-y: 13%; }
}
@media (max-width: 710px) {
  .card-flourish { --card-width: clamp(42px, 12vw, 65px); --start-x: 32%; --start-y: -14%; }
}
</style>
