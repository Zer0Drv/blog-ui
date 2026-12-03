import { nextTick, ref, watch, type Ref } from 'vue'

const fracturePoint = 0.84

export function useStageSequence(track: Readonly<Ref<HTMLElement | null>>, animated: Readonly<Ref<boolean>>, paused: Readonly<Ref<boolean>>) {
  const progress = ref(0)

  watch([track, animated], ([element, enabled], _, onCleanup) => {
    progress.value = 0
    if (!element || !enabled) return
    const stage = element.querySelector<HTMLElement>('.hero')
    if (!stage) return
    const header = element.closest('.site-layout')?.querySelector('.site-bar')
    let pin = 0
    let travel = 0
    let frame = 0
    let target = 0
    let lastFrame = 0
    let inputTime = -Infinity
    let armed = false

    function measure() {
      if (!element || !stage) return 0
      travel = Math.max(1, element.offsetHeight - stage.offsetHeight)
      return Math.min(1, Math.max(0, (pin - element.getBoundingClientRect().top) / travel))
    }

    function syncGeometry() {
      if (!element) return
      pin = header?.getBoundingClientRect().height ?? 0
      element.style.setProperty('--pin-offset', pin + 'px')
      target = measure()
      if (!paused.value) progress.value = target
      armed = target < 0.5
    }

    function advance(now: number) {
      frame = 0
      if (!stage || paused.value) return
      const old = progress.value
      const dt = lastFrame ? Math.min(48, now - lastFrame) : 16
      lastFrame = now
      const eased = old + (target - old) * (1 - Math.exp(-dt / 52))
      const next = Math.abs(target - eased) < 0.001 ? target : eased
      progress.value = next
      if (next < 0.5) armed = true
      if (next >= fracturePoint && old < fracturePoint) {
        const box = stage.getBoundingClientRect()
        const clientY = box.top + box.height / 2
        if (armed && now - inputTime < 2000 && clientY > pin && clientY < window.innerHeight) {
          // Flush the face-up card before sampling the stage for its glass fragments.
          void nextTick(() => {
            if (stage.isConnected && !paused.value && enabled && progress.value >= fracturePoint) {
              window.dispatchEvent(new CustomEvent('blog:mirror-transition', {
                detail: { clientX: box.left + box.width / 2, clientY }
              }))
            }
          })
        }
        armed = false
      }
      if (next !== target) frame = requestAnimationFrame(advance)
      else lastFrame = 0
    }

    function onScroll() {
      if (!element || paused.value) return
      target = Math.min(1, Math.max(0, (pin - element.getBoundingClientRect().top) / travel))
      if (!frame && target !== progress.value) frame = requestAnimationFrame(advance)
    }

    function recordInput() { inputTime = performance.now() }
    function onWheel(e: WheelEvent) { if (e.deltaY > 0) recordInput() }
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return
      if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key)) recordInput()
    }
    function onScrollbar(e: PointerEvent) {
      if (e.pointerType === 'mouse' && e.clientX >= document.documentElement.clientWidth) recordInput()
    }

    syncGeometry()
    const dimensions = typeof ResizeObserver === 'function' ? new ResizeObserver(syncGeometry) : undefined
    dimensions?.observe(stage)
    if (header) dimensions?.observe(header)
    const listeners = new AbortController()
    const options = { signal: listeners.signal, passive: true }
    window.addEventListener('scroll', onScroll, options)
    window.addEventListener('wheel', onWheel, options)
    window.addEventListener('touchmove', recordInput, options)
    window.addEventListener('keydown', onKey, options)
    window.addEventListener('pointerdown', onScrollbar, options)
    window.addEventListener('pageshow', syncGeometry, options)
    window.addEventListener('resize', syncGeometry, options)
    const stopPause = watch(paused, () => {
      cancelAnimationFrame(frame)
      frame = lastFrame = 0
      inputTime = -Infinity
      syncGeometry()
    })
    onCleanup(() => {
      cancelAnimationFrame(frame)
      listeners.abort()
      dimensions?.disconnect()
      stopPause()
      element.style.removeProperty('--pin-offset')
    })
  }, { flush: 'post', immediate: true })

  return progress
}
