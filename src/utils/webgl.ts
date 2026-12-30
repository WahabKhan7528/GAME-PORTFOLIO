export interface WebGLProbe {
  supported: boolean
  gpu?: string | undefined
}

let result: WebGLProbe | undefined
let spare: HTMLCanvasElement | undefined

/** Has to be exactly what Three.js asks for, or its own request for the same canvas would be refused */
const attributes: WebGLContextAttributes = { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }

/** Checks for WebGL2 once */
export function probeWebGL(): WebGLProbe {
  if (result) return result
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', attributes)
    if (!gl) return (result = { supported: false })
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    spare = canvas
    return (result = { supported: true, gpu })
  } catch {
    return (result = { supported: false })
  }
}

/** The canvas the check was made with, for the stage to draw on: opening a line to the graphics chip takes a tenth of a second or more. Only the first one gets it */
export function takeCanvas() {
  const canvas = spare ?? document.createElement('canvas')
  spare = undefined
  return canvas
}
