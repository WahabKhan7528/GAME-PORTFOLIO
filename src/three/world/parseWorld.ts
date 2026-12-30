import { type ColorSpace, type Group, LinearMipmapLinearFilter, type Mesh, NoColorSpace, Object3D, SRGBColorSpace, Texture, type Vector3 } from 'three'
import { createWorldMaterials, HIDDEN, SHOWN, type WorldUniforms } from './materials'
import { fixedParts, movingParts, type WorldPart } from './parts'
import { readModel } from './readModel'

export interface World {
  scene: Group
  /**
   * Every part by name. Fixed ones are stand-ins: move them like any object, then call `syncParts`,
   * which hands their position and visibility to the shader. `builtTo` optionally cuts a part off at a height.
   */
  parts: Record<WorldPart, Object3D>
  /** Where each part belongs */
  home: Record<WorldPart, Vector3>
  syncParts: (builtTo?: (part: WorldPart) => number) => void
  uniforms: WorldUniforms
  /** For createStorm */
  clouds: Texture
  /** Everything that has to be uploaded to the graphics chip */
  textures: Texture[]
  dispose: () => void
}

/** The same image exists in different formats for different browsers; its first bytes say which one this is. */
function imageType(data: ArrayBuffer): string {
  const start = String.fromCharCode(...new Uint8Array(data, 0, 12))
  return start.includes('ftyp') ? 'image/avif' : start.startsWith('RIFF') ? 'image/webp' : 'image/jpeg'
}

export async function atlasTexture(data: ArrayBuffer, colorSpace: ColorSpace): Promise<Texture> {
  const image = await createImageBitmap(new Blob([data], { type: imageType(data) }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const texture = new Texture(image)
  texture.colorSpace = colorSpace
  texture.flipY = false
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export const worldFiles = ['model', 'clouds', 'light-a', 'light-b', 'colour-a', 'colour-b'] as const
export type WorldFile = (typeof worldFiles)[number]

export async function parseWorld(files: Record<WorldFile, ArrayBuffer>): Promise<World> {
  const pictures = Promise.all([
    atlasTexture(files.clouds, NoColorSpace),
    // Light states are data, so they must not be colour-converted
    atlasTexture(files['light-a'], NoColorSpace),
    atlasTexture(files['light-b'], NoColorSpace),
    atlasTexture(files['colour-a'], SRGBColorSpace),
    atlasTexture(files['colour-b'], SRGBColorSpace),
  ])
  const made = pictures.then(([, lightA, lightB, colourA, colourB]) => createWorldMaterials({ light: lightA, colour: colourA }, { light: lightB, colour: colourB }))
  // Pictures and geometry are unpacked side by side
  const [scene, { uniforms, materials }, [clouds, lightA, lightB, colourA, colourB]] = await Promise.all([readModel(files.model, made.then(({ materials }) => materials)), made, pictures])

  scene.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    // Meshes never move inside their part, so their own matrix is settled once
    mesh.updateMatrix()
    mesh.matrixAutoUpdate = false
    // Its parts can be anywhere during the entrance, so its own bounds say nothing
    if (mesh.geometry.getAttribute('_part')) mesh.frustumCulled = false
  })

  const parts = {} as Record<WorldPart, Object3D>
  for (const name of fixedParts) parts[name] = new Object3D()
  for (const name of movingParts) {
    const node = scene.getObjectByName(name)
    if (!node) throw new Error(`World part "${name}" is missing from the model`)
    parts[name] = node
  }
  const home = Object.fromEntries(Object.entries(parts).map(([name, node]) => [name, node.position.clone()])) as World['home']
  const syncParts: World['syncParts'] = (builtTo) =>
    fixedParts.forEach((name, i) => {
      const { position, visible } = parts[name]
      uniforms.partOffset.value[i + 1]!.set(position.x, position.y, position.z, visible ? (builtTo?.(name) ?? SHOWN) : HIDDEN)
    })

  return {
    scene,
    parts,
    home,
    syncParts,
    uniforms,
    clouds,
    textures: [clouds, lightA, lightB, colourA, colourB],
    dispose: () => {
      scene.traverse((node) => (node as Mesh).geometry?.dispose())
      for (const material of Object.values(materials)) material.dispose()
      for (const texture of [lightA, lightB, colourA, colourB]) {
        texture.dispose()
        ;(texture.image as ImageBitmap).close()
      }
    },
  }
}
