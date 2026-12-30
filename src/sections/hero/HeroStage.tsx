import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { gsap, ScrollTrigger } from '@/animations/motion'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { criticalAssets } from '@/config/assets'
import { useApp } from '@/stores/app'
import { progress } from '@/stores/progress'
import { director } from '@/three/stage/director'
import type { StageProps } from '@/three/stage/Stage'
import { supportsAvif } from '@/utils/avif'
import { whenScrolling } from '@/utils/later'
import { loadAssets } from '@/utils/loadAssets'
import { chooseTier, readSignals } from '@/utils/quality'
import { probeWebGL } from '@/utils/webgl'
import { Draft } from './Draft'
import styles from './HeroStage.module.css'

const loadStage = () => import('@/three/stage/Stage')
const Stage = lazy(loadStage)

type Files = Pick<StageProps, 'files' | 'detail'>

/**
 * The one canvas of the site, fixed behind the page, with its loading and failure states. The hero, About, Projects, Skills
 * and the footer are windows onto it, one above the other; Play covers it. The page is complete without it: sections only turn
 * see-through once the first frame is on screen.
 */
export function HeroStage() {
  const [ready, setReady] = useState<Files | null>(null)
  const load = useApp((s) => s.load)
  const motion = useApp((s) => s.motion)
  const canvas = useRef<HTMLDivElement>(null)

  const fail = useCallback((error: unknown) => {
    console.warn('The 3D scene is not available, showing a picture instead.', error)
    document.documentElement.dataset.stage = 'off'
    useApp.getState().setLoad('failed')
  }, [])

  const live = useCallback(() => {
    document.documentElement.dataset.stage = 'live'
    useApp.getState().setLoad('ready')
  }, [])

  // Downloading is about two thirds of the wait, unpacking and compiling the rest
  const prepared = useCallback((share: number) => progress.set(0.68 + 0.32 * share), [])

  useEffect(() => {
    director.still = motion === 'reduced'
    director.dirty = true
  }, [motion])

  // Type and layout paint first; then the model and the 3D code download side by side
  useEffect(() => {
    const abort = new AbortController()
    const { setLoad, setQuality } = useApp.getState()
    const start = async () => {
      const probe = probeWebGL()
      if (!probe.supported) throw new Error('WebGL 2 is not supported')
      const tier = chooseTier(readSignals(probe.gpu))
      setQuality(tier)
      setLoad('loading')
      const wanted = criticalAssets(tier, await supportsAvif())
      const [files] = await Promise.all([loadAssets(wanted.files, (share) => progress.set(0.68 * share), abort.signal), loadStage()])
      if (!abort.signal.aborted) setReady({ files: Object.fromEntries(files) as StageProps['files'], detail: wanted.detail })
    }
    const id = requestAnimationFrame(() => setTimeout(() => start().catch((e: unknown) => !abort.signal.aborted && fail(e))))
    return () => {
      cancelAnimationFrame(id)
      abort.abort()
    }
  }, [fail])

  // Scroll position drives the hand-over to About
  useEffect(() => whenScrolling(() => {
    const read = (self: ScrollTrigger) => {
      if (director.leave === self.progress) return
      director.leave = self.progress
      director.dirty = true
    }
    const leave = ScrollTrigger.create({ trigger: '#top', start: 'top top', end: 'bottom top', onUpdate: read, onRefresh: read })
    // How far the later windows onto the canvas have come up the screen
    const edges = (['projects', 'skills', 'contact'] as const).map((id) => {
      const follow = (self: ScrollTrigger) => {
        director.edge[id] = 1 - self.progress
        director.dirty = true
      }
      return ScrollTrigger.create({ trigger: `#${id}`, start: 'top bottom', end: 'top top', onUpdate: follow, onRefresh: follow })
    })
    // Which section the canvas is a window for. GSAP may call back while a trigger is still being created
    const windows: Partial<Record<'island' | 'section' | 'modules' | 'night', ScrollTrigger>> = {}
    const choose = () => {
      const scene = windows.night?.isActive ? 'night' : windows.modules?.isActive ? 'modules' : windows.section?.isActive ? 'section' : windows.island?.isActive ? 'island' : null
      if (scene === director.scene) return
      director.scene = scene
      director.dirty = true
    }
    const watch = (trigger: string, endTrigger = trigger) => ScrollTrigger.create({ trigger, start: 'top bottom', endTrigger, end: 'bottom top', onToggle: choose, onRefresh: choose })
    windows.island = watch('#top', '#about')
    windows.section = watch('#projects')
    windows.modules = watch('#skills')
    windows.night = watch('#contact')
    choose()
    return () => {
      for (const trigger of [leave, ...edges, ...Object.values(windows)]) trigger.kill()
    }
  }), [])

  // The browser may take the graphics context away. Three restores it; meanwhile the picture stands in
  useEffect(() => {
    const element = canvas.current
    if (!element || !ready) return
    const lost = (event: Event) => {
      event.preventDefault()
      fail('The graphics context was lost')
    }
    const restored = () => {
      director.dirty = true
      live()
    }
    element.addEventListener('webglcontextlost', lost, true)
    element.addEventListener('webglcontextrestored', restored, true)
    return () => {
      element.removeEventListener('webglcontextlost', lost, true)
      element.removeEventListener('webglcontextrestored', restored, true)
    }
  }, [ready, fail, live])

  useStagePointer(motion === 'full' && load === 'ready')

  return (
    <div className={styles.view}>
        <div ref={canvas} className={styles.canvas} data-on={load === 'ready'} aria-hidden="true">
          {ready && (
            <ErrorBoundary fallback={null} onError={fail}>
              <Suspense>
                <Stage {...ready} onLive={live} onFail={fail} onProgress={prepared} />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
        {load === 'failed' && (
          <picture>
            <source srcSet="/images/world.avif" type="image/avif" />
            <img
              className={styles.poster}
              src="/images/world.jpg"
              alt="A concrete tower on a floating island in a thunderstorm, with an orange crane, a brass wheel in its centre and a blue jet leaving the back"
            />
          </picture>
        )}
        <Draft />
    </div>
  )
}

/** Pointer position looks around, in the hero and at night in the footer. In the hero, dragging turns the island and holding pushes the engine. */
function useStagePointer(enabled: boolean) {
  useEffect(() => {
    const hero = document.getElementById('top')
    if (!enabled || !hero) return
    const yaw = gsap.quickTo(director, 'yaw', { duration: 1.1, ease: 'power3.out' })
    const pitch = gsap.quickTo(director, 'pitch', { duration: 1.1, ease: 'power3.out' })
    const boost = gsap.quickTo(director, 'boost', { duration: 0.7, ease: 'power2.out' })
    let look = 0
    let drag = 0
    let grabbed: { x: number; from: number } | null = null
    let settle: gsap.core.Tween | undefined

    const move = (e: PointerEvent) => {
      if (grabbed) {
        drag = gsap.utils.clamp(-42, 42, grabbed.from - (e.clientX - grabbed.x) * 0.16)
        yaw(look + drag)
        return
      }
      if (e.pointerType !== 'mouse' || (director.leave > 0.9 && director.scene !== 'night')) return
      look = (e.clientX / innerWidth - 0.5) * -9
      yaw(look + drag)
      pitch((e.clientY / innerHeight - 0.5) * 5)
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest('a, button, h1, p, dl')) return
      settle?.kill()
      grabbed = { x: e.clientX, from: drag }
      hero.dataset.grabbed = ''
      boost(0.6)
    }
    const up = () => {
      if (!grabbed) return
      grabbed = null
      delete hero.dataset.grabbed
      boost(0)
      // Swings back, so the composition with the type is always restored
      const state = { drag }
      settle = gsap.to(state, { drag: 0, delay: 0.9, duration: 2.2, ease: 'slide', onUpdate: () => void yaw(look + (drag = state.drag)) })
    }
    addEventListener('pointermove', move, { passive: true })
    hero.addEventListener('pointerdown', down)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    return () => {
      settle?.kill()
      removeEventListener('pointermove', move)
      hero.removeEventListener('pointerdown', down)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      Object.assign(director, { yaw: 0, pitch: 0, boost: 0 })
    }
  }, [enabled])
}
