// node scripts/optimize-model.mjs <in.glb> <out.glb>
// Welds, quantizes and meshopt-compresses an exported model, then prints what a renderer will have to draw.
import { statSync } from 'node:fs'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, joinPrimitives, prune, quantize, reorder, transformPrimitive, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const [input, output] = process.argv.slice(2)
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(input)

for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const unlit = prim.getMaterial()?.getName() === 'glow'
    for (const name of prim.listSemantics()) {
      const keep = name === 'POSITION' || (name === 'NORMAL' && !unlit) || (name === 'TEXCOORD_0' && prim.getMaterial()?.getName().startsWith('atlas')) || name.startsWith('COLOR_')
      if (!keep) prim.setAttribute(name, null)
    }
    // Alpha is unused
    for (const name of prim.listSemantics().filter((n) => n.startsWith('COLOR_'))) {
      const color = prim.getAttribute(name)
      if (color.getElementSize() !== 4) continue
      const rgb = new Float32Array(color.getCount() * 3)
      for (let i = 0, c = []; i < color.getCount(); i++) rgb.set(color.getElement(i, c).slice(0, 3), i * 3)
      prim.setAttribute(name, doc.createAccessor().setType('VEC3').setArray(rgb).setBuffer(color.getBuffer()))
    }
  }
}
// Parts that only move during the entrance share one mesh per material. Each vertex remembers its part, and the
// shader offsets parts by uniform. Numbers start at 1; 0 means a part of its own. The order is that of `fixedParts` in src/three/world/parts.ts.
const fixed = ['base', 'structure', 'tower', 'crown', 'walkways', 'crane', 'props', 'cables', 'greens']
const buffer = doc.getRoot().listBuffers()[0]
const scene = doc.getRoot().listScenes()[0]
const groups = new Map()
for (const [index, name] of fixed.entries()) {
  const part = doc.getRoot().listNodes().find((n) => n.getName() === name)
  if (!part) throw new Error(`Part "${name}" is missing`)
  part.traverse((node) => {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      transformPrimitive(prim, node.getWorldMatrix())
      const ids = new Uint8Array(prim.getAttribute('POSITION').getCount()).fill(index + 1)
      prim.setAttribute('_PART', doc.createAccessor().setType('SCALAR').setArray(ids).setBuffer(buffer))
      const material = prim.getMaterial()
      groups.set(material, [...(groups.get(material) ?? []), prim])
    }
  })
}
for (const [material, prims] of groups) {
  const mesh = doc.createMesh(`fixed_${material.getName()}`).addPrimitive(joinPrimitives(prims))
  scene.addChild(doc.createNode(mesh.getName()).setMesh(mesh))
}
for (const name of fixed) {
  const part = doc.getRoot().listNodes().find((n) => n.getName() === name)
  for (const child of part.listChildren()) child.dispose()
  part.dispose()
}

await doc.transform(
  quantize({ pattern: /^(?!_PART)/, quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14, quantizeColor: 8, quantizationVolume: 'mesh' }),
  weld(),
  // Materials are told apart by name only, so they must not be merged
  dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }),
  // The atlases are attached at runtime, so nothing in the file refers to the UVs
  prune({ keepLeaves: true, keepAttributes: true }),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
)
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
await io.write(output, doc)

let triangles = 0, vertices = 0, draws = 0
const byMaterial = {}
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const t = prim.getIndices().getCount() / 3
    triangles += t; draws++; vertices += prim.getAttribute('POSITION').getCount()
    const m = prim.getMaterial()?.getName(); byMaterial[m] = (byMaterial[m] ?? 0) + t
  }
}
console.log(JSON.stringify({ output, bytes: statSync(output).size, triangles, vertices, draws, byMaterial }))
