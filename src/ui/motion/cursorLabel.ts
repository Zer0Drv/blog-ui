function readableText(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let text = ''
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('[aria-hidden="true"], [hidden], svg, script, style')) continue
    text += node.textContent || ''
    if (text.length > 140) return text.substring(0, 137).trimEnd() + '…'
  }
  return text.replace(/\s+/g, ' ').trim()
}

// showLabel reads data-cursor-label in Target Cursor. Links and controls can
// also reuse their existing localized accessible name.
export function cursorLabel(element: Element) {
  const explicit = element.getAttribute('data-cursor-label')?.trim()
  if (explicit) return explicit
  const ids = element.getAttribute('aria-labelledby')?.trim().split(/\s+/) || []
  const labelled = ids.map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ')
  if (labelled) return labelled
  const named = element.getAttribute('aria-label') || element.getAttribute('title')
  if (named) return named.trim()
  const heading = element.querySelector('h1,h2,h3,h4,[role="heading"]')
  return readableText(heading || element) || element.querySelector('img[alt]')?.getAttribute('alt') || ''
}
