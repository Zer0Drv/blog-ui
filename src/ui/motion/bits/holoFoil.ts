import fragment from './holoFoil.frag?raw'

// The fullscreen triangle has no vertex buffer or texture. Covers and engraved
// seals stay in the DOM so loading them never blocks the article link.
const vertex = `#version 300 es
void main() {
  vec2 pos = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`

function createLight(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return
  const program = gl.createProgram()
  if (!program) return
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)
    if (shader) {
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return
  }
  gl.useProgram(program)
  const size = gl.getUniformLocation(program, 'uSize')
  const light = gl.getUniformLocation(program, 'uLight')
  return {
    draw(width: number, height: number, x: number, y: number) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      gl.uniform2f(size, width, height)
      gl.uniform2f(light, x, y)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

// One canvas travels between the deck's native links. Input only schedules a
// single frame; a stationary pointer and an untouched gallery do no drawing.
export function createHoloFoil() {
  let canvas: HTMLCanvasElement | undefined
  let light: ReturnType<typeof createLight>
  let surface: HTMLElement | undefined
  let x = 0.5, y = 0.5, frame = 0
  let cssOnly = false
  function paint() {
    frame = 0
    if (!surface || !surface.isConnected) return
    surface.style.setProperty('--holo-x', (x * 100).toFixed(1) + '%')
    surface.style.setProperty('--holo-y', (y * 100).toFixed(1) + '%')
    if (cssOnly) return
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      light = createLight(canvas)
      canvas.addEventListener('webglcontextlost', () => { light = undefined; canvas?.remove() }, { once: true })
    }
    if (!light) return
    const surfaceWidth = Math.max(1, surface.clientWidth)
    const width = Math.min(300, surfaceWidth)
    const height = Math.max(1, Math.round(surface.clientHeight * width / surfaceWidth))
    if (canvas.parentElement !== surface) surface.appendChild(canvas)
    light.draw(width, height, x, y)
  }

  function hide(owner?: HTMLElement | null) {
    if (owner && owner !== surface) return
    cancelAnimationFrame(frame)
    frame = 0
    canvas?.remove()
    surface = undefined
  }

  return {
    show(owner: HTMLElement, px: number, py: number, useCssOnly: boolean) {
      if (surface === owner && x === px && y === py && cssOnly === useCssOnly) return
      surface = owner
      x = px
      y = py
      cssOnly = useCssOnly
      if (cssOnly) canvas?.remove()
      if (!frame) frame = requestAnimationFrame(paint)
    },
    hide,
    dispose() {
      hide()
      light?.dispose()
    }
  }
}
