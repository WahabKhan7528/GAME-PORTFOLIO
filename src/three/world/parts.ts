/**
 * Parts that stand still once the building is assembled. They are merged into one mesh per material, and each vertex
 * carries the index of its part in this list, so the order must match `fixed` in scripts/optimize-model.mjs.
 */
export const fixedParts = ['base', 'structure', 'tower', 'crown', 'walkways', 'crane', 'props', 'cables', 'greens'] as const

/** Parts that keep moving, as nodes of their own */
export const movingParts = ['jib', 'load', 'wheel', 'anchor', 'turbine', 'drift', 'windsock', 'figure', 'echo_a', 'echo_b'] as const

export const worldParts = [...fixedParts, ...movingParts] as const
export type WorldPart = (typeof worldParts)[number]
