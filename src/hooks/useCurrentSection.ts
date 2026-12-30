import { useEffect } from 'react'
import { sections } from '@/config/site'
import { useApp } from '@/stores/app'
import type { SectionId } from '@/types/content'

/** Tracks which section crosses the middle of the screen. Updates state only on change. */
export function useCurrentSection() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) useApp.getState().setSection(entry.target.id as SectionId)
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const { id } of sections) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])
}
