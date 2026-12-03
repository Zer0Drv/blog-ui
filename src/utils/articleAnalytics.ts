const storageKey = 'blog-analytics-articles-today'
let memoryDay = ''
let seenInMemory = new Set()
let sentDocumentSource = false

function markRead(id: string | number) {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== memoryDay) {
    memoryDay = today
    seenInMemory = new Set()
  }
  const articleId = String(id)
  const seenBefore = seenInMemory.has(articleId)
  seenInMemory.add(articleId)

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || 'null')
    const ids = stored?.day === today && Array.isArray(stored.ids) ? stored.ids : []
    if (ids.includes(articleId)) return false
    localStorage.setItem(storageKey, JSON.stringify({ day: today, ids: [...ids, articleId] }))
  } catch { /* blocked storage reduces deduplication to the current document */ }
  return !seenBefore
}

function landingSource() {
  if (sentDocumentSource || !document.referrer) return null
  const initialUrl = performance.getEntriesByType?.('navigation')[0]?.name
  if (!initialUrl) return null
  const initial = new URL(initialUrl)
  if (initial.origin !== location.origin || initial.pathname !== location.pathname) return null

  sentDocumentSource = true
  try {
    const source = new URL(document.referrer)
    return (source.protocol === 'https:' || source.protocol === 'http:') && source.hostname !== location.hostname
      ? source.hostname
      : null
  } catch { return null }
}

export async function recordPublicArticleRead(id: string | number) {
  try {
    const referrer = landingSource()
    const firstToday = navigator.locks?.request
      ? await navigator.locks.request(storageKey, () => markRead(id))
      : markRead(id)
    // A best-effort request must not refresh the session, redirect, or interrupt reading.
    await fetch(`/api/articles/${encodeURIComponent(id)}/analytics-view`, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ firstToday, referrer })
    })
  } catch { /* analytics is independent of the reader's request */ }
}
