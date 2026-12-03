import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { prefersReducedMotion } from '../preferences'
import { mirrorImpactAt } from '../ui/motion/mirrorTimeline'

function fraction(value: number) {
  return Math.max(0, Math.min(1, value))
}

export function useStageSequence(
  home: Readonly<Ref<HTMLElement | null>>,
  hasFinale: Readonly<Ref<boolean>>,
  paused: Readonly<Ref<boolean>>
) {
  const progress = ref(0)
  const finaleProgress = ref(0)
  const readingVeil = ref(0)
  const revealed = computed(() => hasFinale.value && finaleProgress.value >= mirrorImpactAt)
  const release = computed(() => {
    const t = fraction((finaleProgress.value - mirrorImpactAt) / (1 - mirrorImpactAt))
    return t * t * (3 - 2 * t)
  })

  watch([home, hasFinale, paused, prefersReducedMotion], ([element, finale, stopped, reduced], _, onCleanup) => {
    if (!element) return
    const scene = element
    const header = scene.closest('.site-layout')?.querySelector<HTMLElement>('.site-bar')
    const track = finale ? scene.querySelector<HTMLElement>('.stage-finale') : null
    const seat = track?.querySelector<HTMLElement>('.finale-frame')
    const list = scene.querySelector<HTMLElement>('#article-index')
    const still = stopped || reduced
    let runwayStart = 0, runwayLength = 1, listTop = 0, listBottom = 0
    let holds: { start: number; length: number }[] = []
    let cameraTravel = 1
    let previous: number | undefined
    let active = true

    function cameraDistance(scroll: number) {
      let distance = scroll
      for (const hold of holds) {
        if (scroll <= hold.start) break
        distance -= Math.min(scroll - hold.start, hold.length)
      }
      return distance
    }

    function read(force = false) {
      const y = window.scrollY
      const height = window.innerHeight
      readingVeil.value = listBottom > listTop
        ? fraction(Math.min((y + height - listTop) / (height * .48), (listBottom - y) / (height * .45)))
        : 0
      if (!stopped) progress.value = fraction(cameraDistance(y) / cameraTravel)
      // CSS layout may land between two scrollable pixels at either end of the pin.
      const distance = y - runwayStart
      let position = 0
      if (track && distance > 1) {
        position = distance >= runwayLength - 1 ? 1 : distance / runwayLength
      }
      finaleProgress.value = position
      if (track && !still && !document.hidden && (force || position !== previous)) {
        previous = position
        // Capture the art after Vue has placed the cards and seal at this scroll position.
        void nextTick(() => {
          if (active && previous === position) {
            window.dispatchEvent(new CustomEvent('blog:mirror-scrub', { detail: { progress: position } }))
          }
        })
      }
    }

    function measure() {
      const bar = header?.offsetHeight ?? 0
      scene.style.setProperty('--stage-header-height', bar + 'px')
      const y = window.scrollY
      const listBounds = scene.querySelector('#article-index')?.getBoundingClientRect()
      listTop = listBounds ? listBounds.top + y : 0
      listBottom = listBounds ? listBounds.bottom + y : 0
      if (track && seat) {
        const bounds = track.getBoundingClientRect()
        runwayStart = bounds.top + y - bar
        runwayLength = Math.max(1, bounds.height - seat.getBoundingClientRect().height)
      } else {
        const page = document.scrollingElement ?? document.documentElement
        runwayStart = Math.max(1, page.scrollHeight - page.clientHeight)
      }
      // Pause the camera's journey for the same physical distance as the sticky story.
      // Foil, refraction and ripples continue moving independently of that journey.
      holds = []
      for (const row of scene.querySelectorAll<HTMLElement>('[data-reading-track] > .article-row')) {
        const style = getComputedStyle(row)
        if (style.position !== 'sticky' || !row.parentElement) continue
        const bounds = row.parentElement.getBoundingClientRect()
        const length = bounds.height - row.getBoundingClientRect().height
        if (length > 0) holds.push({ start: bounds.top + y - parseFloat(style.top), length })
      }
      cameraTravel = Math.max(1, cameraDistance(runwayStart))
      read(true)
    }

    function onScroll() {
      read()
    }
    function resume() {
      if (!document.hidden) measure()
    }

    measure()
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined
    for (const part of [scene, header, list, track, seat]) if (part) sizes?.observe(part)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    window.addEventListener('pageshow', measure)
    document.addEventListener('visibilitychange', resume)
    onCleanup(() => {
      active = false
      sizes?.disconnect()
      window.dispatchEvent(new Event('blog:mirror-cancel'))
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pageshow', measure)
      document.removeEventListener('visibilitychange', resume)
    })
  }, { flush: 'post', immediate: true })

  return { progress, finaleProgress, release, revealed, readingVeil }
}
