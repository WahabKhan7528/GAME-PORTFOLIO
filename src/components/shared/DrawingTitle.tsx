import { useRef } from 'react'
import { gsap, useGSAP } from '@/animations/motion'
import { drawings } from '@/config/drawings'
import { useApp } from '@/stores/app'
import styles from './DrawingTitle.module.css'

/** The name of the drawing, in the corner of its sheet. The pen rules the line first, then the lettering follows */
export function DrawingTitle({ of }: { of: keyof typeof drawings }) {
  const root = useRef<HTMLParagraphElement>(null)
  const still = useApp((s) => s.motion) === 'reduced'
  const [name, text] = drawings[of]

  useGSAP(
    () => {
      if (still) return
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 82%', toggleActions: 'play none none reverse' } })
      tl.from('i', { scaleX: 0, duration: 0.7, ease: 'draft' })
      tl.from('span', { clipPath: 'inset(0 100% 0 0)', duration: 0.5, stagger: 0.12, ease: 'draft' }, 0.12)
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  return (
    <p ref={root} className={`t-label ${styles.title}`}>
      <i />
      <span>{name}</span> <span className="muted">{text}</span>
    </p>
  )
}
