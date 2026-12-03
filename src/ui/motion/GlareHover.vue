<!-- Adapted from Vue Bits GlareHover at 9652eeda5e6e71b0259eb31bec5af51867ab4281. See LICENSE.md. -->
<template>
  <div class="glare-hover">
    <slot />
    <span class="glare-hover__mask" aria-hidden="true"><span class="glare-hover__sheen" /></span>
  </div>
</template>

<style scoped lang="less">
.glare-hover {
  position: relative;
  isolation: isolate;

  &__mask {
    position: absolute;
    inset: 0;
    overflow: clip;
    border-radius: inherit;
    pointer-events: none;
  }

  &__sheen {
    position: absolute;
    inset: -12% -35%;
    background: linear-gradient(110deg, transparent 40%, var(--motion-glare-color, color-mix(in srgb, var(--accent) 13%, transparent)) 50%, transparent 60%);
    opacity: 0;
    transform: translateX(-68%);
  }
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .glare-hover:hover > .glare-hover__mask > .glare-hover__sheen,
  .glare-hover:focus-within > .glare-hover__mask > .glare-hover__sheen {
    animation: glare-sweep 380ms ease-out;
  }
}

@keyframes glare-sweep {
  from { opacity: 0; transform: translateX(-68%); }
  30%, 65% { opacity: 1; }
  to { opacity: 0; transform: translateX(68%); }
}
</style>
