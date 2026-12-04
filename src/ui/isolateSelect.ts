// Reka Select v2 hides outside branches from screen readers, but leaves their
// tabbable descendants active. Only isolate siblings of this open portal.
const owners = new WeakMap<HTMLElement, number>()
const focusable = 'a[href],button,input,select,textarea,summary,[contenteditable],[tabindex]'
const announcement = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"]'

export function isolateSelect(listbox: HTMLElement) {
  const held: HTMLElement[] = []
  function isolate(node: Element) {
    if (!(node instanceof HTMLElement) || node.matches(announcement)) return
    // A live region may share the application root with the page's controls.
    if (node.querySelector(announcement)) {
      for (const child of node.children) isolate(child)
      return
    }
    if (!node.matches(focusable) && !node.querySelector(focusable)) return
    const count = owners.get(node) ?? 0
    if (node.inert && !count) return
    owners.set(node, count + 1)
    node.inert = true
    held.push(node)
  }
  let branch: HTMLElement = listbox
  while (branch.parentElement) {
    const parent = branch.parentElement
    for (const sibling of parent.children) if (sibling !== branch) isolate(sibling)
    if (parent === document.body) break
    branch = parent
  }
  return () => {
    for (const node of held.splice(0)) {
      const remaining = (owners.get(node) ?? 1) - 1
      if (remaining) owners.set(node, remaining)
      else { owners.delete(node); node.inert = false }
    }
  }
}
