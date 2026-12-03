import { nextTick, ref, watch, type Ref } from 'vue'
import { prefersReducedMotion } from '../preferences'

export function useStageSequence(
  home: Readonly<Ref<HTMLElement | null>>,
  hasFinale: Readonly<Ref<boolean>>,
  paused: Readonly<Ref<boolean>>
) {
  const progress = ref(0)
  const revealed = ref(false)
  const readingVeil = ref(0)

  watch([home, hasFinale, paused, prefersReducedMotion], ([element, finale, stopped, reduced], _, onCleanup) => {
    if (!element) return
    const scene = element
    const page = document.scrollingElement ?? document.documentElement
    const footer = scene.closest('.site-layout')?.querySelector<HTMLElement>('.site-footer')
    const header = scene.closest('.site-layout')?.querySelector<HTMLElement>('.site-bar')
    let alive = true
    let frame = 0
    let revealFrame = 0
    let lastFrame = 0
    let travel = 0
    let listTop = 0
    let listBottom = 0
    let target = 0
    let charging = false
    let armed = true
    const still = stopped || reduced

    function remaining() {
      return Math.max(0, travel - Math.max(0, window.scrollY))
    }

    function shadeReadingArea() {
      const height = window.innerHeight
      const y = window.scrollY
      readingVeil.value = listBottom > listTop
        ? Math.max(0, Math.min(1, (y + height - listTop) / (height * .48), (listBottom - y) / (height * .45)))
        : 0
    }

    function syncGeometry() {
      const headerHeight = header?.offsetHeight ?? 0
      const footerHeight = footer?.offsetHeight ?? 0
      scene.style.setProperty('--stage-header-height', headerHeight + 'px')
      scene.style.setProperty('--stage-footer-height', footerHeight + 'px')
      travel = Math.max(0, page.scrollHeight - page.clientHeight)
      const list = scene.querySelector('#article-index')?.getBoundingClientRect()
      listTop = list ? list.top + window.scrollY : 0
      listBottom = list ? list.bottom + window.scrollY : 0
      shadeReadingArea()
      target = travel ? 1 - Math.min(travel, remaining()) / travel : 0
      if (!stopped && !frame) progress.value = target
      onScroll()
    }

    function cancelCharge() {
      if (!charging) return
      charging = false
      armed = true
      window.dispatchEvent(new Event('blog:mirror-cancel'))
    }

    function showStory() {
      if (!charging) return
      charging = false
      revealed.value = alive && finale && remaining() <= 3
      armed = !revealed.value
    }

    function finish() {
      revealFrame = 0
      if (!alive || !finale || !armed || !travel || remaining() > 3) return
      armed = false
      if (!still && !document.hidden) {
        charging = true
        const unhandled = window.dispatchEvent(new CustomEvent('blog:mirror-transition', {
          cancelable: true,
          detail: { clientX: page.clientWidth / 2, clientY: window.innerHeight * .46 }
        }))
        if (unhandled) showStory()
      } else {
        revealed.value = true
      }
    }

    function advance(time: number) {
      frame = 0
      const dt = lastFrame ? Math.min(48, time - lastFrame) : 16
      lastFrame = time
      const eased = progress.value + (target - progress.value) * (1 - Math.exp(-dt / 40))
      progress.value = Math.abs(target - eased) < .0007 ? target : eased
      if (progress.value !== target) {
        frame = requestAnimationFrame(advance)
      } else {
        lastFrame = 0
        if (finale && armed && !revealFrame && remaining() <= 3) {
          // Let the procedural layers paint the face-up ace before copying their pixels.
          void nextTick(() => {
            if (alive && !revealFrame) revealFrame = requestAnimationFrame(() => { revealFrame = requestAnimationFrame(finish) })
          })
        }
      }
    }

    function onScroll() {
      shadeReadingArea()
      if (!travel) return
      const distance = remaining()
      if (distance > 3) cancelCharge()
      if (distance > Math.min(150, window.innerHeight * .18)) {
        if (revealed.value) window.dispatchEvent(new Event('blog:mirror-cancel'))
        revealed.value = false
        armed = true
      }
      target = 1 - Math.min(travel, distance) / travel
      if (still) {
        if (!stopped) progress.value = target
        if (distance <= 3) finish()
        return
      }
      if (!frame) frame = requestAnimationFrame(advance)
    }

    if (!finale) revealed.value = false
    armed = !revealed.value
    window.addEventListener('blog:mirror-impact', showStory)
    window.addEventListener('blog:mirror-interrupted', showStory)
    syncGeometry()
    const size = typeof ResizeObserver === 'function' ? new ResizeObserver(syncGeometry) : undefined
    size?.observe(scene)
    if (footer) size?.observe(footer)
    if (header) size?.observe(header)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', syncGeometry)
    window.addEventListener('pageshow', syncGeometry)
    onCleanup(() => {
      alive = false
      cancelCharge()
      if (revealed.value) window.dispatchEvent(new Event('blog:mirror-cancel'))
      cancelAnimationFrame(frame)
      cancelAnimationFrame(revealFrame)
      size?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', syncGeometry)
      window.removeEventListener('pageshow', syncGeometry)
      window.removeEventListener('blog:mirror-impact', showStory)
      window.removeEventListener('blog:mirror-interrupted', showStory)
    })
  }, { flush: 'post', immediate: true })

  return { progress, revealed, readingVeil }
}
