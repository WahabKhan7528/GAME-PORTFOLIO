import type { SectionId } from '@/types/content'

/** Height of each section's floor in the drawing below, top to bottom in page order. */
export const floors: Record<SectionId, number> = { top: 40, about: 66, projects: 90, skills: 131, playground: 158, contact: 206 }

/** Section through the tower, used as the lift shaft of the open menu. Simplified from the 3D model's front view. */
export function Tower({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 132 232" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <g data-tower>
        {/* Mast, control room, deck */}
        <path d="M66 3v22M62 25l4-16 4 16M63 17h6" />
        <path d="M46 25h40v4H46zM50 29v18M82 29v18M58 33h16v9H58z" />
        <path d="M40 47h52l-4 6H44zM41 47v-6h8M83 41h8v6" />
        {/* Shaft with the wheel */}
        <path d="M48 53v88M84 53v88M48 59h36M48 72h36" />
        <path d="M66 74a16 16 0 1 0 0 32 16 16 0 0 0 0-32M66 79a11 11 0 1 0 0 22 11 11 0 0 0 0-22M66 79v22M56.500 84.500l19 11M56.500 95.500l19-11" />
        <path d="M42 110h48v3H42z" />
        {/* Crane */}
        <path d="M30 113V56M36 113V56M30 113l6-8-6-8 6-8-6-8 6-8-6-8 6-9M8 56h40M33 56V46L10 55M33 46l14 9M13 56v26M9 82h8v5H9z" />
        {/* Workshop, upper block, raised deck, cabin */}
        <path d="M22 140v-27h26M18 140h30M20 140v28M46 140v28M24 148h16v20M26 122h7v18" />
        <path d="M84 141h30v4H84M90 145v23M110 145v23M94 141v-20h17v20M98 121v-10h9v10M114 143h12M126 143v-14M126 129l5 2-5 2" />
        <path d="M58 168v-14h14v14" />
        {/* Ground and what hangs below it */}
        <path d="M12 168h108v5H12z" />
        <path d="M15 173v7h7v8h9v8h10v9h10M117 173v7h-7v8h-9v8H91v9H81M51 205v-9M81 205v-9" />
        <path d="M54 199h24v14h-4v7H58v-7h-4zM54 204h24M62 220v6h8v-6" />
        {/* The lift shaft itself */}
        <path d="M61 34v182M71 34v182" strokeDasharray="2 3" />
      </g>
      <rect data-lift x="58" y="-6" width="16" height="12" fill="var(--c-soft)" stroke="none" />
    </svg>
  )
}
