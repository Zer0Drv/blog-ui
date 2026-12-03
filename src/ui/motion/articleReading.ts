type NodeState = 'arriving' | 'held' | 'leaving'

interface ReadingNode {
  track: HTMLElement
  article: HTMLElement
  height: number
  seat: number
  long: boolean
  presence: number
}

// The scroll container remains the document. A track supplies the space a
// sticky article can occupy, then releases it as the following article arrives.
export function observeArticles(home: HTMLElement) {
  const nodes = new Map<HTMLElement, ReadingNode>()
  let lastScroll = NaN
  let viewport = 0

  function measure(node: ReadingNode) {
    const h = node.article.getBoundingClientRect().height
    const before = Math.min(136, Math.max(96, viewport * .14))
    const after = Math.max(28, viewport * .08)
    node.height = h
    node.seat = Math.max(before, Math.min(viewport * .31, viewport - after - h))
    node.long = viewport - after - h < before
    node.track.toggleAttribute('data-reading-long', node.long)
    node.article.style.setProperty('--reading-seat', node.seat.toFixed(2) + 'px')
    lastScroll = NaN
  }

  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(entries => {
    for (const entry of entries) {
      const node = nodes.get(entry.target as HTMLElement)
      if (node) measure(node)
    }
  })

  function collect() {
    const articles = new Set(home.querySelectorAll<HTMLElement>('[data-reading-track] > .article-row'))
    for (const article of nodes.keys()) {
      if (articles.has(article)) continue
      sizes?.unobserve(article)
      nodes.delete(article)
    }
    for (const article of articles) {
      if (nodes.has(article) || !article.parentElement) continue
      const node = { article, track: article.parentElement, height: 0, seat: 0, long: false, presence: 1 }
      nodes.set(article, node)
      sizes?.observe(article)
      measure(node)
    }
    lastScroll = NaN
  }

  function resize(height: number) {
    viewport = height
    for (const node of nodes.values()) measure(node)
  }

  function update() {
    if (lastScroll === window.scrollY || !viewport) return
    lastScroll = window.scrollY
    for (const node of nodes.values()) {
      const track = node.track.getBoundingClientRect()
      // A very long article stays in normal flow. Its entire middle remains
      // legible until the last lines have passed through the reading area.
      const release = track.bottom - (node.long ? Math.min(node.height, viewport * .28) : node.height)
      let state: NodeState = 'held'
      let progress = 1
      if (track.top > node.seat + 1) {
        state = 'arriving'
        progress = (viewport * .96 - track.top) / (viewport * .96 - node.seat)
      } else if (release < node.seat - 1) {
        state = 'leaving'
        const tail = Math.min(node.height * .3, viewport * .12)
        progress = (release + tail) / (node.seat + tail)
      }
      progress = Math.max(0, Math.min(1, progress))
      const presence = Number((progress * progress * (3 - 2 * progress)).toFixed(3))
      if (state !== node.article.dataset.readingState) node.article.dataset.readingState = state
      if (presence !== node.presence) {
        node.article.style.setProperty('--reading-presence', String(presence))
      }
      node.presence = presence
    }
  }

  return {
    collect, resize, update,
    get: (article: HTMLElement) => nodes.get(article),
    dispose: () => sizes?.disconnect()
  }
}
