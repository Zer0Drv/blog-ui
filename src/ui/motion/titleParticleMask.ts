type Point = { x: number; y: number }
type Line = { text: string; left: number; centerY: number }

// Capture the browser's actual wraps, including CJK lines and unbroken Latin titles.
// The canvas only decorates a bounded excerpt of exceptionally long titles.
export function sampleTitle(element: HTMLElement, mask: HTMLCanvasElement, budget: number): Point[] {
  const box = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const size = parseFloat(style.fontSize)
  if (!size || !box.width || !box.height) return []
  const lines: Line[] = []
  const range = document.createRange()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let remaining = 240
  for (let node = walker.nextNode(); node && remaining > 0; node = walker.nextNode()) {
    let offset = 0
    for (const char of node.textContent ?? '') {
      if (remaining === 0) break
      remaining--
      range.setStart(node, offset)
      offset += char.length
      range.setEnd(node, offset)
      const rect = range.getBoundingClientRect()
      if (!rect.width) continue
      const centerY = rect.top - box.top + rect.height / 2
      const left = rect.left - box.left
      const line = lines.at(-1)
      if (line && Math.abs(line.centerY - centerY) < size * .55) {
        line.text += char
        line.left = Math.min(line.left, left)
      } else {
        lines.push({ text: char, left, centerY })
      }
    }
  }
  if (!lines.length) return []

  mask.width = Math.min(1152, Math.ceil(box.width + 3))
  mask.height = Math.min(512, Math.ceil(box.height + 3))
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
  const metrics = ctx.measureText('Hg国')
  const baseline = ((metrics.fontBoundingBoxAscent ?? size * .8) - (metrics.fontBoundingBoxDescent ?? size * .2)) / 2
  for (const line of lines) ctx.fillText(line.text, line.left, line.centerY + baseline)
  const { width, height } = mask
  const pixels = ctx.getImageData(0, 0, width, height).data
  const points: Point[] = []
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const i = (y * width + x) * 4 + 3
      if (pixels[i] < 50) continue
      const normalX = (pixels[i - 4] - pixels[i + 4]) / 255
      const normalY = (pixels[i - width * 4] - pixels[i + width * 4]) / 255
      if (Math.abs(normalX) + Math.abs(normalY) < .18) continue
      // Scatter just beyond the strokes: the actual selectable ink stays on top.
      points.push({ x: x + normalX * 2.35 + .5, y: y + normalY * 2.35 - 1.55 })
    }
  }
  if (points.length <= budget) return points
  return Array.from({ length: budget }, (_, i) => points[Math.floor(i * points.length / budget)])
}
