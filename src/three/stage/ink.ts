import { Color, type Material, Mesh, NearestFilter, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, type Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three'
import { partShader } from '../world/materials'

/**
 * Draws the building as ink on paper, live. The first pass stores each pixel's surface direction and depth;
 * the second finds where either one breaks and puts a line there, then hatches the sides turned from the light.
 */
export const surfaceVertex = /* glsl */ `
  varying vec3 vView;
  varying vec3 vWorld;
  ${partShader}
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    placePart(world);
    vWorld = world.xyz;
    vec4 view = viewMatrix * world;
    vView = view.xyz;
    gl_Position = projectionMatrix * view;
    hidePart();
  }
`
/** `CUT` leaves out everything in front of the section plane, `FLAG` marks a surface as something other than a surface */
export const surfaceFragment = /* glsl */ `
  uniform float near, far;
  varying vec3 vView;
  varying vec3 vWorld;
  #if defined(CUT)
    uniform float cut;
  #endif
  void main() {
    #if defined(CUT)
      // Machinery is never cut in a section drawing: the wheel stays whole in its opening
      if (vWorld.z > cut && (vWorld.z > -0.6 || distance(vWorld.xy, vec2(-0.65, 8.95)) > 1.9)) discard;
      // The mast on the roof is gone by now, and its wires would hang in the air
      if (cut < -2.0 && vWorld.y > 16.4) discard;
    #endif
    float d = clamp((-vView.z - near) / (far - near), 0.0, 0.9999) * 255.0;
    #if defined(FLAG)
      vec2 facing = FLAG;
    #else
      vec2 facing = normalize(cross(dFdx(vView), dFdy(vView))).xy * 0.5 + 0.5;
    #endif
    // Depth in two bytes, so an ordinary 8-bit target works on every device
    gl_FragColor = vec4(facing, floor(d) / 255.0, fract(d));
  }
`
const sheetVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
const sheetFragment = /* glsl */ `
  uniform sampler2D surface;
  uniform vec2 texel;
  uniform float depthRange, px, hatch, dot1, edge, paperFrom;
  uniform vec3 paper, ink;
  varying vec2 vUv;

  #if defined(SECTION)
    /** How strongly everything but the rooms is drawn */
    uniform float strength;
    /** 0 the whole building, 1 cut open. What lies behind the cut is drawn lighter than the cut itself */
    uniform float opened;
    /** 0 a surface, 1 material that has been cut through, 2 an opened room. Written as directions no surface can have */
    float kindOf(vec4 s) { return s.x + s.y > 1.8 ? 1.0 : s.x - s.y > 1.8 ? 2.0 : 0.0; }
  #endif
  vec4 read(vec2 o) {
    vec4 s = texture2D(surface, vUv + o * texel);
    vec2 n = s.rg * 2.0 - 1.0;
    return vec4(n, sqrt(max(0.0, 1.0 - dot(n, n))), (s.b * 255.0 + s.a) / 255.0 * depthRange);
  }
  /** Amount of ink at one point, 0 to 1 */
  float inkAt(vec2 at) {
    vec4 c = read(at);
    vec4 l = read(at + vec2(-px, 0.0)), r = read(at + vec2(px, 0.0)), u = read(at + vec2(0.0, px)), d = read(at + vec2(0.0, -px));
    // Second difference: zero on any flat surface however steep, large where one thing ends in front of another
    float jump = max(abs(l.w + r.w - 2.0 * c.w), abs(u.w + d.w - 2.0 * c.w));
    float turn = max(1.0 - min(dot(c.xyz, l.xyz), dot(c.xyz, r.xyz)), 1.0 - min(dot(c.xyz, u.xyz), dot(c.xyz, d.xyz)));
    float line = max(smoothstep(0.12, 0.5, jump) * mix(0.72, 1.0, smoothstep(1.0, 4.0, jump)), smoothstep(0.12, 0.45, turn) * 0.55);

    #if defined(SECTION)
      float kind = kindOf(c);
      // Cut edges are the heaviest lines of a section
      float border = max(max(abs(kind - kindOf(l)), abs(kind - kindOf(r))), max(abs(kind - kindOf(u)), abs(kind - kindOf(d))));
      if (kind > 1.5) return min(1.0, border);
      if (kind > 0.5) {
        vec2 q = (vUv / texel + at) / hatch;
        return max(min(1.0, border), smoothstep(0.62, 0.9, abs(fract((q.x + q.y) / 7.0) - 0.5) * 2.0) * 0.5);
      }
      line = max(line * mix(1.0, 0.62, opened), min(1.0, border));
    #endif
    // Hatching: the right-hand side of round things, and undersides
    float solid = step(c.w, depthRange * 0.995);
    float shade = solid * clamp(max(c.x * 1.1 - 0.15, -c.y * 0.9), 0.0, 1.0);
    vec2 p = (vUv / texel + at) / hatch;
    float stroke = abs(fract((p.x - p.y) / 5.5) - 0.5) * 2.0;
    return max(line, smoothstep(1.0 - shade * 0.55, 1.0, stroke) * 0.42 * step(0.04, shade));
  }
  void main() {
    #if defined(FINE)
      // The surface image is twice as large here, so four of its pixels make one on screen
      float line = 0.25 * (inkAt(vec2(-0.5, -0.5)) + inkAt(vec2(0.5, -0.5)) + inkAt(vec2(-0.5, 0.5)) + inkAt(vec2(0.5, 0.5)));
    #else
      float line = inkAt(vec2(0.0));
    #endif

    line *= smoothstep(paperFrom - 0.12, paperFrom + 0.06, vUv.y + step(paperFrom, 0.0));
    #if defined(SECTION)
      line *= strength;
    #endif
    vec3 col = mix(paper, ink, line);
    // The edge of the sheet itself
    col = mix(col, ink, smoothstep(edge - 1.6 * dot1, edge - 1.0 * dot1, gl_FragCoord.y) * step(1.0, edge));
    gl_FragColor = vec4(col, 1.0);
  }
`

/** Colours are written straight to the screen, so they stay in display values */
const css = (hex: string) => new Color().setHex(parseInt(hex.slice(1), 16), 'srgb-linear')
/** Where nothing is drawn: a direction facing the viewer, as far away as possible */
export const nothing = new Color().setRGB(0.5, 0.5, 1)
const makeTarget = () => new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter, stencilBuffer: true })

export interface Sheet {
  /** Device pixels from the bottom of the canvas up to which this drawing goes. The caller has set the scissor */
  rows: number
  /** Device pixels at the bottom that another drawing will cover, so this one leaves them out */
  covered?: number
  /** Ink fades to clean paper below this share of the screen height */
  paperFrom: number
  /** Twice the resolution: for the single frame that stays on screen, not for moving ones */
  fine: boolean
  /** Section only: how strongly everything but the rooms is drawn, 0 to 1 */
  strength?: number
  /** Section only: how far the building has been cut open */
  opened?: number
}

/** The second pass: turns stored surfaces into ink. `section` is white on black and knows about material that has been cut. */
export function createSheet(look: 'elevation' | 'section') {
  const section = look === 'section'
  const settings = {
    vertexShader: sheetVertex,
    fragmentShader: sheetFragment,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      surface: { value: null },
      hatch: { value: 1 },
      dot1: { value: 1 },
      texel: { value: new Vector2() },
      depthRange: { value: 1 },
      px: { value: 1 },
      edge: { value: 0 },
      paperFrom: { value: 0 },
      strength: { value: 1 },
      opened: { value: 0 },
      paper: { value: css(section ? '#111111' : '#E5E5E5') },
      ink: { value: css(section ? '#F5F5F5' : '#141414') },
    },
  }
  const defines = section ? { SECTION: '' } : {}
  const sheet = new ShaderMaterial({ ...settings, defines })
  const fineSheet = new ShaderMaterial({ ...settings, defines: { ...defines, FINE: '' } })
  const quad = new Mesh(new PlaneGeometry(2, 2), sheet)
  quad.frustumCulled = false
  const scene = new Scene()
  scene.add(quad)
  const flat = new OrthographicCamera()
  const size = new Vector2()

  return {
    materials: [sheet, fineSheet],
    /** `surfaces` draws the first pass into the target it is given */
    render(gl: WebGLRenderer, camera: PerspectiveCamera, target: WebGLRenderTarget, { rows, covered = 0, paperFrom, fine, strength = 1, opened = 0 }: Sheet, surfaces: () => void) {
      gl.getDrawingBufferSize(size)
      const scale = fine ? 2 : 1
      const [w, h] = [size.x * scale, size.y * scale]
      const into = fine ? makeTarget() : target
      if (into.width !== w || into.height !== h) into.setSize(w, h)
      into.scissor.set(0, covered * scale, w, Math.max(0, rows - covered) * scale)
      into.scissorTest = true
      gl.setRenderTarget(into)
      gl.setClearAlpha(1)
      surfaces()
      gl.setRenderTarget(null)

      quad.material = fine ? fineSheet : sheet
      const u = quad.material.uniforms
      const ratio = gl.getPixelRatio()
      u.surface!.value = into.texture
      u.texel!.value.set(1 / w, 1 / h)
      u.depthRange!.value = camera.far - camera.near
      // Line weight grows more slowly than pixel density, or dense phone screens look drawn with a marker
      // and the cut of a section is drawn heavier than anything else
      u.px!.value = Math.max(1, ratio * 0.62 * scale) * (1 + 0.45 * opened)
      u.hatch!.value = ratio * scale
      u.dot1!.value = ratio
      // Only paper has an edge: white ink on black simply begins
      u.edge!.value = section || rows >= size.y ? 0 : rows
      u.paperFrom!.value = paperFrom
      u.strength!.value = strength
      u.opened!.value = opened
      gl.render(scene, flat)
      if (fine) into.dispose()
    },
    dispose() {
      sheet.dispose()
      fineSheet.dispose()
      quad.geometry.dispose()
    },
  }
}

export function createInk(partOffset: { value: Vector4[] }) {
  const target = makeTarget()
  const surface = new ShaderMaterial({ vertexShader: surfaceVertex, fragmentShader: surfaceFragment, uniforms: { partOffset, near: { value: 1 }, far: { value: 2 } } })
  const sheet = createSheet('elevation')

  return {
    /** Shared with the section drawing: only one of them needs it at a time */
    target,
    /** Compiles all three shaders ahead of time, so the first scroll does not stop for them. */
    async prepare(gl: WebGLRenderer) {
      await Promise.all([compile(gl, [surface], target), compile(gl, sheet.materials, null)])
      target.setSize(...gl.getDrawingBufferSize(new Vector2()).toArray())
      gl.initRenderTarget(target)
    },
    render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, look: Sheet) {
      sheet.render(gl, camera, target, look, () => {
        surface.uniforms.near!.value = camera.near
        surface.uniforms.far!.value = camera.far
        const background = scene.background
        scene.background = nothing
        scene.overrideMaterial = surface
        gl.render(scene, camera)
        scene.overrideMaterial = null
        scene.background = background
      })
    },
    dispose() {
      target.dispose()
      surface.dispose()
      sheet.dispose()
    },
  }
}

/**
 * Compiles shaders before they are needed, without holding up the page. Three makes a different program for a picture off screen
 * than for the screen, so `into` has to say where the materials will be used, or they are compiled again on first use.
 */
export async function compile(gl: WebGLRenderer, what: Material[] | Scene, into: WebGLRenderTarget | null) {
  const shape = new PlaneGeometry(2, 2)
  const scene = Array.isArray(what) ? new Scene().add(...what.map((material) => new Mesh(shape, material))) : what
  gl.setRenderTarget(into)
  const done = gl.compileAsync(scene, new OrthographicCamera())
  gl.setRenderTarget(null)
  await done
  shape.dispose()
}
