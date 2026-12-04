type Context = CanvasRenderingContext2D

// A small crop of the current frame supplies the quartz facets. Sampling is done by
// drawImage on the GPU-backed canvas, with no full-screen copy or pixel readback.
export function makeOpticalSample(longSide: number, halfExtent: number) {
  const texture = document.createElement('canvas')
  texture.width = texture.height = longSide
  const target = texture.getContext('2d')
  let capturedAt = -1, lastX = -1, lastY = -1, lastRadius = -1
  const capture = (source: Context, cx: number, cy: number, worldScale: number, time: number) => {
    if (!target) return
    // The stage transform includes the device pixel ratio and the camera pullback.
    const transform = source.getTransform()
    const x = cx * transform.a + transform.e, y = cy * transform.d + transform.f
    const rx = halfExtent * worldScale * transform.a, ry = halfExtent * worldScale * transform.d
    // The surface normals can move at the stage cadence while the more slowly
    // moving transmitted background is sampled on alternate frames.
    if (time > capturedAt && time - capturedAt < .058 && Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(rx - lastRadius) < 3) return
    target.clearRect(0, 0, longSide, longSide)
    target.drawImage(source.canvas, x - rx, y - ry, rx * 2, ry * 2,
      0, 0, longSide, longSide)
    capturedAt = time
    lastX = x
    lastY = y
    lastRadius = rx
  }
  return { texture, capture, halfExtent }
}

export type OpticalSample = ReturnType<typeof makeOpticalSample>

// FluidGlass.vue traceInterior, landing and shadeTrace at
// https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/FluidGlass/FluidGlass.vue
// The cut mesh supplies the normal directly. Trace one ray per planar facet into
// the live backdrop, then balance that transmitted sample with the Fresnel rim.
type Vertex = { x: number; y: number; z: number }

export function facetOptics(a: Vertex, b: Vertex, c: Vertex, thickness: number) {
  const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z
  const bx = c.x - a.x, by = c.y - a.y, bz = c.z - a.z
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
  const normalLength = Math.hypot(nx, ny, nz) || 1
  const facing = Math.max(0, Math.min(1, nz / normalLength))
  const ior = 1.5, eta = 1 / ior
  const f0 = ((ior - 1) / (ior + 1)) ** 2
  const fresnel = f0 + (1 - f0) * (1 - facing) ** 5
  // GLSL refract(I,N,eta) with orthographic I=(0,0,-1).
  const bend = eta * facing - Math.sqrt(1 - eta * eta * (1 - facing * facing))
  const rayZ = -eta + facing * bend
  const travel = thickness / -rayZ
  const rimDirection = Math.abs((-.42 * nx + .55 * ny) / (Math.hypot(nx, ny) * Math.hypot(.42, .55) || 1))
  return {
    dx: nx / normalLength * bend * travel,
    dy: ny / normalLength * bend * travel,
    transmission: 1 - fresnel,
    rim: (1 - facing) ** 3 * (.25 + .75 * rimDirection) * .55
  }
}
