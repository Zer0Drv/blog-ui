<template>
  <svg class="cursor-foliage" viewBox="-12 -14 68 58" aria-hidden="true">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path class="cursor-vine-stem" pathLength="100" d="M0 33C-2 23 6 19 3 12S2 2 9 1C20-1 29 5 50-2"/>
      <path class="cursor-vine-stem cursor-vine-twig" pathLength="100" d="M3 17Q-2 13-6 9M15 1Q18-3 22-5M28 2Q32 5 35 5"/>
    </g>
    <g class="cursor-leaf leaf-near">
      <path d="M2 20C-5 19-8 14-8 9C-2 11 3 14 2 20Z"/>
      <path class="leaf-vein" d="M1 19-6 12"/>
    </g>
    <g class="cursor-leaf leaf-middle">
      <path d="M15 1C16-6 22-10 28-11C26-4 20 0 15 1Z"/>
      <path class="leaf-vein" d="m16 0 9-8"/>
    </g>
    <g class="cursor-leaf leaf-far">
      <path d="M29 2C34-.5 41 3 44 8C37 9 32 7 29 2Z"/>
      <path class="leaf-vein" d="m31 3 10 4"/>
    </g>
    <path class="cursor-bud" d="M44 0Q49-6 54-5Q51 0 44 0Z"/>
  </svg>
  <svg class="cursor-fire" viewBox="-25 -34 48 52" aria-hidden="true">
    <g transform="rotate(-27 1 3)">
      <g class="cursor-fire-tongue">
        <path class="fire-rim" d="M0 9C-11 9-16 1-12-8C-10-3-8-3-7-2C-10-13-2-18-4-29C3-25 8-17 6-7C9-9 10-13 10-16C17-6 14 6 5 8Z"/>
        <path class="fire-gold" d="M1 8C-7 8-11 2-8-5C-7-2-5-1-4-1C-5-10 1-14 1-19C5-15 6-8 4-3C7-4 8-8 8-9C11-2 9 5 4 7Z"/>
        <path class="fire-core" d="M2 7C-3 7-5 4-4 0C-3 2-2 1-1 0C0-4 3-6 3-10C7-4 7 3 2 7Z"/>
      </g>
      <path class="cursor-fire-ember" d="m-9-14 2-4 1 4-2 3Z"/>
      <path class="cursor-fire-ember ember-late" d="m9-18 1-3 1 2-1 3Z"/>
    </g>
  </svg>
</template>

<style scoped lang="less">
.cursor-foliage, .cursor-fire {
  position: absolute;
  display: block;
  overflow: visible;
  pointer-events: none;
  opacity: 0;
  transform: scale(.23);
  transition: transform 160ms ease-in, opacity 130ms ease-in;
}
.cursor-foliage { width: 68px; height: 58px; left: -12px; top: -14px; transform-origin: 12px 14px; }
.cursor-fire { width: 38px; height: 41px; left: -19px; top: -23px; transform-origin: 19px 23px; }
.cursor-vine-stem {
  stroke: var(--vine-stem);
  stroke-width: 1.8;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  transition: stroke-dashoffset 160ms ease-in;
}
.cursor-vine-twig { stroke-width: 1.1; }
.cursor-leaf, .cursor-bud {
  fill: var(--leaf-fill);
  stroke: var(--leaf-line);
  stroke-width: .7;
  transform-box: fill-box;
  transform-origin: left center;
  transform: scale(.05);
  transition: transform 140ms ease-in;
}
.leaf-near { transform-origin: right bottom; }
.leaf-middle { transform-origin: left bottom; }
.leaf-vein { fill: none; stroke: var(--leaf-line); stroke-width: .75; }
.cursor-bud { fill: var(--leaf-tip); }
.stage-cursor[data-cursor-element='leaf'] .cursor-foliage,
.stage-cursor[data-cursor-element='flame'] .cursor-fire {
  opacity: 1;
  transform: scale(1);
  transition: transform 260ms cubic-bezier(.2,.9,.28,1.12), opacity 120ms ease-out;
}
.stage-cursor[data-cursor-element='leaf'] .cursor-vine-stem {
  stroke-dashoffset: 0;
  animation: trace-vine 420ms cubic-bezier(.24,.7,.3,1) both;
}
.stage-cursor[data-cursor-element='leaf'] .cursor-leaf,
.stage-cursor[data-cursor-element='leaf'] .cursor-bud {
  transform: scale(1);
  animation: sprout 270ms cubic-bezier(.2,.7,.2,1.25) var(--bud-delay, 60ms) both;
}
.leaf-middle { --bud-delay: 105ms; }
.leaf-far { --bud-delay: 170ms; }
.cursor-bud { --bud-delay: 235ms; }
.fire-rim { fill: var(--flame-rim); stroke: var(--flame-outline); stroke-width: .8; }
.fire-gold { fill: var(--flame-gold); }
.fire-core, .cursor-fire-ember { fill: var(--flame-core); }
.cursor-fire-ember { opacity: 0; }
.cursor-fire-tongue { transform-box: fill-box; transform-origin: 50% 96%; }
.stage-cursor[data-cursor-element='flame'] .cursor-fire-tongue {
  animation: tongue 570ms ease-in-out var(--flame-delay, 0s) infinite alternate;
}
.stage-cursor[data-cursor-element='flame'] .cursor-fire-ember {
  animation: ember 850ms ease-out var(--flame-delay, 0s) infinite;
}
.stage-cursor[data-cursor-element='flame'] .ember-late { animation-delay: calc(var(--flame-delay, 0s) - 430ms); }
@keyframes trace-vine { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
@keyframes sprout { from { transform: scale(.05); } to { transform: scale(1); } }
@keyframes tongue {
  0% { transform: scale(.91,.8) skewX(-6deg); }
  55% { transform: scale(1.04,1.03) skewX(4deg); }
  100% { transform: scale(.88,1.12) skewX(-3deg); }
}
@keyframes ember {
  0% { opacity: 0; transform: translate(0, 3px); }
  24% { opacity: 1; }
  100% { opacity: 0; transform: translate(-2px,-7px); }
}
@media (prefers-reduced-motion: reduce) {
  .cursor-fire, .cursor-foliage { display: none; }
}
</style>
