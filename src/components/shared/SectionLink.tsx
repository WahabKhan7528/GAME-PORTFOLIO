import type { ComponentProps } from 'react'
import { goTo } from '@/animations/clock'
import { sections } from '@/config/site'
import { useApp } from '@/stores/app'
import type { SectionId } from '@/types/content'

/** A real anchor that scrolls through the shared clock. */
export function SectionLink({ to, onClick, ...rest }: { to: SectionId } & Omit<ComponentProps<'a'>, 'href'>) {
  return (
    <a
      {...rest}
      href={`#${to}`}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        goTo(to, useApp.getState().motion === 'reduced', sections.find(({ id }) => id === to)?.label)
      }}
    />
  )
}
