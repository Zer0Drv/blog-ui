// Vue Bits, David Haz, 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16. See ../LICENSE.md.
// SpecularButton's loopPosition, rimPoint and aim locate a glint on a rounded perimeter.
// We rasterize that light as an SVG radial gradient so controls share one renderer.
const wrap = (value: number) => value - Math.floor(value)
function loopPosition(x: number, y: number, halfX: number, halfY: number, r: number) {
  const innerX = halfX - r, innerY = halfY - r
  const arc = Math.PI / 2 * r
  const quarter = innerX + innerY + arc
  const ax = Math.abs(x), ay = Math.abs(y)
  const qx = ax - innerX, qy = ay - innerY
  let s: number
  if (qx > 0 && qy > 0) s = innerY + Math.atan2(qy, qx) * r
  else if (qx > qy) s = Math.min(ay, innerY)
  else s = innerY + arc + innerX - Math.min(ax, innerX)
  if (x < 0) s = y >= 0 ? 2 * quarter - s : 2 * quarter + s
  else if (y < 0) s = 4 * quarter - s
  return wrap(s / Math.max(4 * quarter, .0001))
}

function rimPoint(position: number, halfX: number, halfY: number, r: number) {
  const innerX = halfX - r, innerY = halfY - r
  const arc = Math.PI / 2 * r
  const quarter = innerX + innerY + arc
  let s = wrap(position) * 4 * quarter
  let signX = 1, signY = 1
  if (s > 3 * quarter) { s = 4 * quarter - s; signY = -1 }
  else if (s > 2 * quarter) { s -= 2 * quarter; signX = -1; signY = -1 }
  else if (s > quarter) { s = 2 * quarter - s; signX = -1 }
  let x = innerX - (s - innerY - arc), y = halfY
  if (s <= innerY) { x = halfX; y = s }
  else if (s <= innerY + arc) {
    const angle = (s - innerY) / Math.max(r, .0001)
    x = innerX + Math.cos(angle) * r
    y = innerY + Math.sin(angle) * r
  }
  return { x: halfX + x * signX, y: halfY - y * signY }
}

export function specularPoint(width: number, height: number, radius: number, clientX: number, clientY: number) {
  const hw = width / 2, hh = height / 2
  const x = clientX - hw, y = hh - clientY
  const r = Math.min(radius, hw, hh)
  const inset = r * (1 - Math.SQRT1_2)
  const rest = loopPosition(inset - hw, hh - inset, hw, hh, r)
  const nearest = loopPosition(x, y, hw, hh, r)
  const depth = Math.min(1, Math.max(0, Math.min(hw - Math.abs(x), hh - Math.abs(y)) / (hh * .8)))
  const sway = rest - (x / hw) * .06 - (y / hh) * .02
  const delta = sway - nearest - Math.round(sway - nearest)
  return rimPoint(nearest + delta * depth * depth * (3 - 2 * depth), hw, hh, r)
}

// CurvedInput's buildGeometry and edgeSeg: preserve native editable text and
// selection, and bend only the engraved line along the lower edge of the field.
export function curvedFieldLine(width: number, height: number) {
  const inset = Math.min(10, width / 6)
  const span = width - inset * 2
  const bend = Math.min(3.5, span * .035)
  const radius = (span * span * .25 + bend * bend) / (2 * bend)
  const y = height - 2
  return `M ${inset} ${y} A ${radius} ${radius} 0 0 1 ${width - inset} ${y}`
}
