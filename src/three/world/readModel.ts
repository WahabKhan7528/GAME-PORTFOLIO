import { BufferAttribute, BufferGeometry, Group, InterleavedBuffer, InterleavedBufferAttribute, type Material, Mesh, Object3D, Sphere, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

/**
 * Reads the models made by scripts/optimize-model.mjs, and only those: one binary file, every buffer packed with meshopt, triangles with an index,
 * numbers stored as small integers, no textures, animations or cameras. The general loader of Three.js can do much more and is ten times as large.
 */
interface Packed {
  buffer: number
  byteOffset?: number
  byteLength: number
  byteStride: number
  count: number
  mode: string
  filter?: string
}
interface Accessor {
  bufferView: number
  byteOffset?: number
  componentType: keyof typeof numbers
  count: number
  type: keyof typeof sizes
  normalized?: boolean
  min?: number[]
  max?: number[]
}
interface Model {
  bufferViews: { extensions: { EXT_meshopt_compression: Packed } }[]
  accessors: Accessor[]
  materials: { name: string }[]
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[]
  nodes: { name: string; mesh?: number; children?: number[]; translation?: [number, number, number]; rotation?: [number, number, number, number]; scale?: [number, number, number] }[]
  scenes: { nodes: number[] }[]
}

const numbers = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const
const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const
const names: Record<string, string> = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color' }

/** The materials may still be on their way: unpacking does not have to wait for them */
export async function readModel<Name extends string>(file: ArrayBuffer, prepared: Promise<Record<Name, Material>>): Promise<Group> {
  const head = new DataView(file)
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error('This is not a GLB file')
  const length = head.getUint32(12, true)
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, length))) as Model
  // The second chunk follows the first, each with eight bytes of its own in front
  const start = 20 + length + 8

  // Unpacked by workers, away from the page
  MeshoptDecoder.useWorkers?.(2)
  await MeshoptDecoder.ready
  const views = await Promise.all(
    model.bufferViews.map(({ extensions: { EXT_meshopt_compression: packed } }) =>
      MeshoptDecoder.decodeGltfBufferAsync(packed.count, packed.byteStride, new Uint8Array(file, start + (packed.byteOffset ?? 0), packed.byteLength), packed.mode, packed.filter),
    ),
  )
  const materials = await prepared
  // Attributes can share a buffer, which then is uploaded once
  const shared = new Map<string, InterleavedBuffer>()
  const numbersOf = ({ bufferView, componentType, byteOffset = 0, count, type }: Accessor, whole: boolean) => {
    const Kind = numbers[componentType]
    const { buffer, byteOffset: from, byteLength } = views[bufferView]!
    return whole ? new Kind(buffer as ArrayBuffer, from, byteLength / Kind.BYTES_PER_ELEMENT) : new Kind(buffer as ArrayBuffer, from + byteOffset, count * sizes[type])
  }
  const attribute = (accessor: Accessor) => {
    const { bufferView, componentType, byteOffset = 0, type, normalized = false } = accessor
    const bytes = numbers[componentType].BYTES_PER_ELEMENT
    const key = `${bufferView} ${componentType}`
    let data = shared.get(key)
    if (!data) shared.set(key, (data = new InterleavedBuffer(numbersOf(accessor, true), model.bufferViews[bufferView]!.extensions.EXT_meshopt_compression.byteStride / bytes)))
    return new InterleavedBufferAttribute(data, sizes[type], byteOffset / bytes, normalized)
  }

  const objects = model.nodes.map((node) => {
    const primitive = node.mesh === undefined ? undefined : model.meshes[node.mesh]!.primitives[0]!
    let object = new Object3D()
    if (primitive) {
      const geometry = new BufferGeometry()
      geometry.setIndex(new BufferAttribute(numbersOf(model.accessors[primitive.indices]!, false), 1))
      for (const [name, index] of Object.entries(primitive.attributes)) geometry.setAttribute(names[name] ?? name.toLowerCase(), attribute(model.accessors[index]!))
      // Its size is written in the file, so nobody has to look at every point
      const { min, max, componentType, normalized } = model.accessors[primitive.attributes.POSITION!]!
      const one = normalized ? (componentType === 5120 ? 127 : 32767) : 1
      const [low, high] = [new Vector3().fromArray(min!).divideScalar(one), new Vector3().fromArray(max!).divideScalar(one)]
      geometry.boundingSphere = new Sphere(low.clone().add(high).multiplyScalar(0.5), low.distanceTo(high) / 2)
      const { name } = model.materials[primitive.material]!
      if (!(name in materials)) throw new Error(`Unknown world material "${name}"`)
      object = new Mesh(geometry, materials[name as Name])
    }
    object.name = node.name
    if (node.translation) object.position.fromArray(node.translation)
    if (node.rotation) object.quaternion.fromArray(node.rotation)
    if (node.scale) object.scale.fromArray(node.scale)
    return object
  })
  model.nodes.forEach(({ children }, i) => children?.forEach((child) => objects[i]!.add(objects[child]!)))
  return new Group().add(...model.scenes[0]!.nodes.map((i) => objects[i]!))
}
