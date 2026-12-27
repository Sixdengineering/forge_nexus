// The guided journey: steelworks, approach, campus, mill reveal. Page scroll stays native: the
// scroll position sets one value, and the camera (see world/journey.ts) and every caption are
// functions of it, so scrolling back reverses exactly. Scroll never touches the simulation.
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { loadInterior } from './plant/PlantHost'
import { drive, mapLabel, setStage, useStage } from './plant/stage.ts'
import { useSimClock } from './sim/useSim.ts'
import { hasWebGL, useReducedMotion } from './ui/webgl'
import { CHAPTER_AT, HOLD, ramp, timeline } from './world/journey.ts'
import aerial from './assets/aerial.webp'
import approach from './assets/approach.webp'

const CHAPTERS = ['Steelworks', 'Approach', 'Campus', 'Mill reveal']

/** Shares of the whole way a second: top speed, speeding up and braking. */
const CRUISE = { most: 0.125, gain: 0.26, brake: 0.1 }

/** Where the visitor was when they took control, so that Back returns them there. */
let resumeAt: number | null = null

export default function Landing({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  // where the journey had got to when its loop is set up again
  const drawnAt = useRef(-1)
  // Set to repaint the current position, for example when the scene becomes ready.
  const repaint = useRef(false)
  const siteReady = useStage((s) => s.siteReady)
  const plantReady = useStage((s) => s.ready)
  const lost = useStage((s) => s.failed)
  const [unsupported] = useState(() => !hasWebGL())
  const failed = unsupported || lost
  const [chapter, setChapter] = useState(0)
  const [moved, setMoved] = useState(false)
  useSimClock()
  useEffect(() => {
    repaint.current = true
  }, [siteReady, plantReady])
  // the world takes its place here, and gives it up before the next page offers one
  useLayoutEffect(() => {
    if (!unsupported) setStage({ owner: 'journey', slot: view.current, wanted: true })
    return () => setStage({ owner: null, slot: null })
  }, [unsupported])
  // the inside of the mill follows once the outside is up, or as soon as the visitor sets off
  useEffect(() => {
    if (!siteReady || failed) return
    const timer = window.setTimeout(() => setStage({ inner: true }), 2500)
    return () => window.clearTimeout(timer)
  }, [siteReady, failed])
  const scrollRange = () => section.current!.offsetHeight - window.innerHeight
  // a chapter asked for by name is flown to at a steady pace, with a gentle start and stop
  const cruise = useRef<{ to: number; speed: number } | null>(null)
  const goTo = (index: number) => {
    window.scrollTo({ top: CHAPTER_AT[index] * scrollRange(), behavior: 'instant' })
    cruise.current = reduced ? null : { to: CHAPTER_AT[index], speed: 0 }
  }
  useEffect(() => {
    // scrolling by hand takes over at once
    const release = () => void (cruise.current = null)
    const kinds = ['wheel', 'touchmove', 'keydown'] as const
    for (const kind of kinds) window.addEventListener(kind, release, { passive: true })
    return () => kinds.forEach((kind) => window.removeEventListener(kind, release))
  }, [])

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
    let value = resumeAt === null && drawnAt.current > 0 ? drawnAt.current : -1

    const show = (selector: string, opacity: number, shift = 0) => {
      const element = find(selector)
      element.style.opacity = opacity.toFixed(3)
      element.style.visibility = opacity < 0.01 ? 'hidden' : 'visible'
      element.style.translate = shift ? `0 ${shift.toFixed(1)}px` : ''
      element.inert = opacity < 0.6
    }

    const has3d = siteReady && !failed
    const tick = (now: number) => {
      const range = section.current!.offsetHeight - window.innerHeight
      let target = Math.min(1, Math.max(0, window.scrollY / range))
      if (target > 0.05 && has3d) {
        void loadInterior()
        setStage({ inner: true })
      }
      // Reduced motion: four composed stills with cuts between them.
      if (reduced) target = CHAPTER_AT.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
      // until the mill is ready the camera waits in front of its closed doors
      if (has3d && !plantReady) target = Math.min(target, reduced ? CHAPTER_AT[2] : HOLD)
      const step = Math.min(now - last, 100)
      last = now
      let next = target
      if (!reduced && value >= 0) {
        // follows the scroll closely, but a jump across chapters is flown, not cut
        const c = cruise.current
        const dt = step / 1000
        if (c) {
          const away = target - value
          const wish = Math.sign(away) * Math.min(CRUISE.most, Math.sqrt(2 * CRUISE.brake * Math.abs(away)))
          c.speed += Math.min(CRUISE.gain * dt, Math.max(-CRUISE.gain * dt, wish - c.speed))
          next = value + c.speed * dt
          if (Math.abs(target - next) < 0.0015 && target === c.to) cruise.current = null
        } else next = value + Math.min(0.62 * dt, Math.max(-0.62 * dt, (target - value) * (1 - Math.exp(-step / 75))))
        if (Math.abs(target - next) < 0.0004) next = target
      }
      if (next !== value || repaint.current) {
        repaint.current = false
        value = next
        const shot = timeline(value)
        drive.journey = value
        drive.redraw?.()
        show('.journey__world', has3d ? 1 : 0)
        show('.film--aerial', has3d ? 0 : 1 - ramp(0.08, 0.17, value))
        show('.film--approach', has3d || value < 0.08 ? 0 : 1)
        show('.chapter--heat', shot.heat, reduced ? 0 : -34 * (1 - shot.heat))
        show('.chapter--site', shot.site, reduced ? 0 : 20 * (1 - shot.site))
        show('.chapter--mill', shot.mill)
        show('.map-label', has3d ? shot.mill : 0)
        show('.chapter--line', shot.line)
        show('.art-note', shot.heat)
        // the shade behind each title, only while that title is up
        root.style.setProperty('--shade', Math.max(shot.heat, shot.site, shot.mill).toFixed(3))
        root.dataset.progress = value.toFixed(3)
        setMoved(value > 0.02)
        if (shot.chapter !== shown) setChapter((shown = shot.chapter))
      }
      frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      value = -1
    }
    tick(performance.now())
    window.addEventListener('resize', resize)
    return () => {
      drawnAt.current = value
      cancelAnimationFrame(resume)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [reduced, failed, siteReady, plantReady])

  const remember = () => {
    resumeAt = window.scrollY
  }

  // Take control: the line view takes over the plant that is already on screen.
  const takeControl = remember

  return (
    <main className="journey" ref={section}>
      <div className="hero" ref={stage}>
        <div className="film film--approach"><img className="yard__image" src={approach} alt="" /></div>
        <div className="film film--aerial"><img className="hero__image" src={aerial} alt="" fetchPriority="high" onError={(e) => { e.currentTarget.hidden = true }} /></div>
        <div className="journey__world" ref={view} data-ready={siteReady && !failed} data-plant={plantReady && !failed} />
        <div className="hero__scrim" aria-hidden="true" />
        <button type="button" ref={(element) => void (mapLabel.current = element)} className="map-label" onClick={() => goTo(3)}>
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
