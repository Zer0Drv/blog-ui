interface ReadingStop {
  row: HTMLElement
  seat: number
  height: number
  long: boolean
  top: number
  bottom: number
  hold: number
  presence?: number
}

// Measure when layout changes. Scrolling only updates state from these document coordinates.
export function measureReadingStops(scene: HTMLElement, viewport: number, scroll: number): ReadingStop[] {
  const before = Math.min(136, Math.max(96, viewport * .14))
  const after = Math.max(28, viewport * .08)
  const rows = scene.querySelectorAll<HTMLElement>('[data-reading-track] > .article-row')
  const stops = Array.from(rows, row => {
    const height = row.getBoundingClientRect().height
    const seat = Math.max(before, Math.min(viewport * .31, viewport - after - height))
    return { row, height, seat, long: viewport - after - height < before, top: 0, bottom: 0, hold: 0 }
  })
  // Long articles release their sticky spacing. Apply all changes before reading track positions.
  for (const { row, seat, long } of stops) {
    row.parentElement!.toggleAttribute('data-reading-long', long)
    row.style.setProperty('--reading-seat', seat.toFixed(2) + 'px')
  }
  for (const stop of stops) {
    const track = stop.row.parentElement!.getBoundingClientRect()
    stop.top = track.top + scroll
    stop.bottom = track.bottom + scroll
    if (!stop.long && getComputedStyle(stop.row).position === 'sticky') {
      stop.hold = Math.max(0, track.height - stop.height)
    }
  }
  return stops
}

export function updateReadingStops(stops: ReadingStop[], scroll: number, viewport: number) {
  for (const stop of stops) {
    const top = stop.top - scroll
    const release = stop.bottom - scroll - (stop.long ? Math.min(stop.height, viewport * .28) : stop.height)
    let state = 'held'
    let progress = 1
    if (top > stop.seat + 1) {
      state = 'arriving'
      progress = (viewport * .96 - top) / (viewport * .96 - stop.seat)
    } else if (release < stop.seat - 1) {
      state = 'leaving'
      const tail = Math.min(stop.height * .3, viewport * .12)
      progress = (release + tail) / (stop.seat + tail)
    }
    progress = Math.max(0, Math.min(1, progress))
    const presence = Number((progress * progress * (3 - 2 * progress)).toFixed(3))
    if (stop.row.dataset.readingState !== state) stop.row.dataset.readingState = state
    if (stop.presence !== presence) {
      stop.row.style.setProperty('--reading-presence', String(presence))
      stop.presence = presence
    }
  }
}
