// Scroll-driven journey: steelworks, approach, campus, mill reveal. Page scroll stays native: scroll position
// sets a progress value and every visual is a function of it (see campus/timeline.ts), so scrolling
// back reverses exactly. Scroll never touches the simulation.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { CHAPTER_AT, ramp, timeline, toShot } from './campus/timeline.ts'
import type { ScreenRect } from './campus/layout.ts'
import { loadPlant } from './plant/PlantHost'
import { drive, getStage, setStage, useStage } from './plant/stage.ts'
import aerial from './daylight/aerial.webp'
import approach from './daylight/approach.webp'
import Flight from './daylight/Flight'
import { useSimClock } from './sim/useSim.ts'
import { CanvasBoundary, hasWebGL, useReducedMotion } from './ui/webgl'

const loadCampus = () => import('./campus/CampusCanvas')
const CampusCanvas = lazy(loadCampus)

const CHAPTERS = ['Steelworks', 'Approach', 'Campus', 'Mill reveal']

/** Where the visitor was when they took control, so that Back returns them there. */
let resumeAt: number | null = null

export default function Landing({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const progress = useRef(toShot(0))
  const drawn = useRef(false)
  // Set to repaint the current position, for example when the scene becomes ready.
  const repaint = useRef(false)
  const mapLabel = useRef<HTMLButtonElement>(null)
  const door = useRef<ScreenRect | null>(null)
  const plant = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const plantReady = useStage((s) => s.ready && !s.failed)
  const [chapter, setChapter] = useState(0)
  const [moved, setMoved] = useState(false)
  const redraw = useRef<(() => void) | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(() => !hasWebGL())
  const fail = useCallback(() => setFailed(true), [])
  const markReady = useCallback(() => {
    drawn.current = true
    repaint.current = true
    setReady(true)
  }, [])
  useSimClock()
  useEffect(() => {
    repaint.current = true
  }, [plantReady])
  // leaving the page gives up its place before the next page takes one
  useLayoutEffect(() => () => setStage({ owner: null, slot: null, visible: false }), [])
  const scrollRange = () => section.current!.offsetHeight - window.innerHeight
  const goTo = (index: number) =>
    window.scrollTo({ top: CHAPTER_AT[index] * scrollRange(), behavior: reduced ? 'auto' : 'smooth' })

  useEffect(() => {
    // Deferred: the app scrolls to the top after this effect when the view changes.
    const resume = requestAnimationFrame(() => {
      if (resumeAt !== null) window.scrollTo(0, resumeAt)
      resumeAt = null
    })
    const root = stage.current!
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
    let shown = -1
    let frame = 0
    let last = performance.now()
    let value = -1

    const show = (selector: string, opacity: number, shift = 0) => {
      const element = find(selector)
      element.style.opacity = opacity.toFixed(3)
      element.style.visibility = opacity < 0.01 ? 'hidden' : 'visible'
      element.style.translate = shift ? `0 ${shift.toFixed(1)}px` : ''
      element.inert = opacity < 0.6
    }

    const tick = (now: number) => {
      const range = section.current!.offsetHeight - window.innerHeight
      let target = Math.min(1, Math.max(0, window.scrollY / range))
      // Reduced motion: four composed stills with cuts between them.
      if (reduced) target = CHAPTER_AT.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
      const blend = reduced || value < 0 ? 1 : 1 - Math.exp(-Math.min(now - last, 100) / 60)
      last = now
      let next = value + (target - value) * blend
      if (Math.abs(target - next) < 0.0005) next = target
      if (next !== value || repaint.current) {
        repaint.current = false
        value = next
        const p = toShot(value)
        progress.current = p
        const shot = timeline(p)

        redraw.current?.()
        const has3d = !failed && drawn.current
        // the plant: fetched on the approach, shown through the doorway, driven by the same scroll
        const slot = plant.current
        if (has3d && p > 0.2 && slot?.isConnected) {
          void loadPlant()
          setStage({ owner: 'journey', slot, wanted: true })
        }
        drive.journey = shot.inside
        const open = has3d && getStage().ready && !getStage().failed ? shot.portal : 0
        if (slot) {
          const rect = door.current
          const [w, h] = [window.innerWidth, window.innerHeight]
          const k = 1 - open
          slot.style.visibility = open > 0.001 ? 'visible' : 'hidden'
          slot.style.clipPath = open >= 1 || !rect ? 'none'
            : `inset(${Math.max(0, rect.top) * k}px ${Math.max(0, w - rect.left - rect.width) * k}px ${Math.max(0, h - rect.top - rect.height) * k}px ${Math.max(0, rect.left) * k}px)`
          const jamb = frameRef.current!
          jamb.style.visibility = open > 0.001 && open < 0.999 && rect ? 'visible' : 'hidden'
          if (rect) Object.assign(jamb.style, { left: `${Math.max(0, rect.left) * k}px`, top: `${Math.max(0, rect.top) * k}px`, width: `${w - (Math.max(0, rect.left) + Math.max(0, w - rect.left - rect.width)) * k}px`, height: `${h - (Math.max(0, rect.top) + Math.max(0, h - rect.top - rect.height)) * k}px` })
        }
        setStage({ visible: open > 0.001 })
        const leave = ramp(.04, .17, value)
        show('.chapter--heat', 1 - leave, reduced ? 0 : -34 * leave)
        const fade = ramp(.105, .19, value)
        show('.journey__campus', has3d && open < 1 ? 1 : 0)
        show('.film--aerial', has3d ? 0 : 1 - fade)
        show('.film--approach', has3d || !fade ? 0 : 1)
        show('.hero__scrim', (has3d ? .44 : 1) * (1 - ramp(.1, .31, p)))
        const siteText = ramp(.16, .222, value) * (1 - ramp(.08, .2, p))
        show('.chapter--site', siteText, reduced ? 0 : 24 * (1 - shot.arrival))
        const campusText = ramp(0.22, 0.29, p) * (1 - ramp(0.47, 0.53, p))
        show('.chapter--mill', failed || has3d ? campusText : 0)
        show('.map-label', has3d ? campusText : 0)
        show('.chapter--line', failed ? ramp(0.8, 0.95, p) : has3d ? ramp(0.9, 0.98, p) : 0)
        show('.art-note', 1 - ramp(0.09, 0.15, p))
        root.style.setProperty('--scrim', (1 - open).toFixed(3))
        root.dataset.progress = value.toFixed(3)
        setMoved(value > 0.02)
        const index = value < 0.16 ? 0 : p < 0.16 ? 1 : p < 0.52 ? 2 : 3
        if (index !== shown) setChapter((shown = index))
      }
      frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      value = -1
    }
    tick(performance.now())
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(resume)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [reduced, failed])

  const remember = () => {
    resumeAt = window.scrollY
  }

  // Take control: the line view takes over the plant that is already on screen.
  const takeControl = remember

  return (
    <main className="journey" ref={section}>
      <div className="hero" ref={stage}>
        <div className="film film--approach"><img className="yard__image" src={approach} alt="" /></div>
        <div className="film film--aerial"><img className="hero__image" src={aerial} alt="" fetchPriority="high" onError={e => { e.currentTarget.hidden = true }} /></div>
        <div className="hero__scrim" aria-hidden="true" />
        <div className="journey__campus" aria-hidden="true" data-ready={ready}>
          <Flight motion={!reduced && ready && !failed} progress={progress} />
          {!failed && (
            <CanvasBoundary onError={fail}>
              <Suspense fallback={null}>
                <CampusCanvas
                  progress={progress}
                  redraw={redraw}
                  reducedMotion={reduced}
                  label={mapLabel}
                  door={door}
                  onReady={markReady}
                  onContextLost={fail}
                />
              </Suspense>
            </CanvasBoundary>
          )}
        </div>
        <div className="journey__plant" ref={plant} aria-hidden="true" />
        <div className="journey__jamb" ref={frameRef} aria-hidden="true" />
        <button type="button" ref={mapLabel} className="map-label" onClick={() => goTo(3)}>
          <span className="map-label__box">
            Hot Strip Mill <span aria-hidden="true">↗</span>
          </span>
        </button>

        <div className="hero__copy chapter--heat">
          <p className="journey__kicker">Integrated steelworks</p>
          <h1 ref={headingRef} tabIndex={-1}>
            <span className="line">
              <span>Follow </span>
            </span>
            <span className="line">
              <span>the steel</span>
            </span>
          </h1>
          <button type="button" className="begin" onClick={() => goTo(1)}>
            Begin journey <span aria-hidden="true">↓</span>
          </button>
        </div>

        <div className="hero__copy chapter--site">
          <h2>The hot <br/>strip mill</h2>
          <p className="yard__intro">Beyond the tracks, steel slabs are rolled into thin strip.</p>
          <button type="button" className="yard__next" onClick={() => goTo(2)}>Explore the site ↓</button>
        </div>

        <div className="hero__copy chapter--mill">
          <h2>
            Explore <br />
            the site
          </h2>
          <div className="quiet">
            <button type="button" className="button--enter" onClick={() => goTo(3)}>
              Enter the mill <span aria-hidden="true">→</span>
            </button>
            <a className="button--look" href="#/campus" onClick={remember}>
              Look around the campus
            </a>
          </div>
        </div>

        <div className="hero__copy chapter--line">
          <h2 className="sr-only">The production line</h2>
          {failed && <p>The 3D view is unavailable on this device. You can still read about each section.</p>}
          <a className="button button--control" href="#/line" onClick={takeControl}>
            {failed ? 'Open the line' : 'Take control'} <span aria-hidden="true">→</span>
          </a>
        </div>


        <p className="art-note">Fictional plant</p>

        <p className="journey__count" aria-live="polite">
          <span className="journey__number">
            0{chapter + 1} / 0{CHAPTERS.length}
          </span>
          <span className="journey__name">{CHAPTERS[chapter]}</span>
        </p>

        <nav className="journey__nav" aria-label="Journey">
          {moved && (
            <button type="button" className="journey__back" onClick={() => goTo(Math.max(0, chapter - 1))}>
              Back
            </button>
          )}
          <ol>
            {CHAPTERS.map((label, i) => (
              <li key={label}>
                <button type="button" aria-current={i === chapter ? 'step' : undefined} onClick={() => goTo(i)}>
                  <span className="sr-only">{label}</span>
                </button>
              </li>
            ))}
          </ol>
          {chapter < 3 && (
            <a className="journey__skip" href="#/line">
              Skip
            </a>
          )}
        </nav>
      </div>
    </main>
  )
}
