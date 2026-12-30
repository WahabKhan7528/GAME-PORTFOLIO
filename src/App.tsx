import { useEffect } from 'react'
import { startSmoothScroll } from '@/animations/clock'
import { Navigation } from '@/components/navigation/Navigation'
import { useCurrentSection } from '@/hooks/useCurrentSection'
import { About } from '@/sections/about/About'
import { Footer } from '@/sections/footer/Footer'
import { Hero } from '@/sections/hero/Hero'
import { HeroStage } from '@/sections/hero/HeroStage'
import { Playground } from '@/sections/playground/Playground'
import { Projects } from '@/sections/projects/Projects'
import { Technologies } from '@/sections/technologies/Technologies'
import { useApp } from '@/stores/app'

/** Applies the motion setting to the page. A component of its own, see below */
function MotionSetting() {
  const motion = useApp((s) => s.motion)
  useEffect(() => {
    document.documentElement.dataset.motion = motion
    return motion === 'full' ? startSmoothScroll() : undefined
  }, [motion])
  return null
}

/**
 * Must not hold any state that changes. If it is drawn again before the code of the lower sections has arrived, React gives up their text from the
 * HTML and shows bare titles until then.
 */
export function App() {
  useCurrentSection()
  return (
    <>
      <MotionSetting />
      <a className="skip-link" href="#about">
        Skip to content
      </a>
      <Navigation />
      <main>
        <HeroStage />
        <Hero />
        <About />
        <Projects />
        <Technologies />
        <Playground />
      </main>
      <Footer />
    </>
  )
}
