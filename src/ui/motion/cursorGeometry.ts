// A transformed DOMRect encloses the visible box in screen axes. Its center is
// still correct for the affine transforms used by the gallery, its edges are not.
export function measureCursorTarget(target: Element) {
  const rect = target.getBoundingClientRect()
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  let basis: DOMMatrix | undefined
  for (let node: Element | null = target; node; node = node.parentElement) {
    const transform = getComputedStyle(node).transform
    if (!transform || transform === 'none') continue
    const matrix = new DOMMatrix(transform)
    basis = basis ? matrix.multiply(basis) : matrix
  }
  if (!(target instanceof HTMLElement) || !basis || (basis.b === 0 && basis.c === 0)) {
    return { centerX, centerY, width: rect.width, height: rect.height, angle: 0 }
  }
  // Layout offsets include borders. The composed basis maps each local edge
  // to the viewport and already includes scale from the card and its ancestors.
  return {
    centerX, centerY,
    width: target.offsetWidth * Math.hypot(basis.a, basis.b),
    height: target.offsetHeight * Math.hypot(basis.c, basis.d),
    angle: Math.atan2(basis.b, basis.a)
  }
}
