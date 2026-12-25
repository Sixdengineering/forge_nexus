// Scroll-driven journey: heat, site, campus, mill reveal. Page scroll stays native: scroll position
// sets a progress value and every visual is a function of it (see campus/timeline.ts), so scrolling
// back reverses exactly. Scroll never touches the simulation.
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type Ref } from 'react'
import { pictureFrame, picturePosition, pictureZoom } from './campus/sitePicture.ts'
import { CHAPTER_AT, HEAT, ramp, timeline, toShot } from './campus/timeline.ts'
import { leaveHandover } from './handover.ts'
import HeatFx from './media/HeatFx'
import { slot, type Slot } from './media/slots.ts'
import { useSimClock } from './sim/useSim.ts'
import { CanvasBoundary, hasWebGL, useReducedMotion } from './ui/webgl'

const loadCampus = () => import('./campus/CampusCanvas')
const CampusCanvas = lazy(loadCampus)

const CHAPTERS = ['Heat', 'Site', 'Campus', 'Mill reveal']
const heat = slot('heat')
const site = slot('site')

/** Where the visitor was when they took control, so that Back returns them there. */
let resumeAt: number | null = null

/** A still, or a muted looping video when the slot has one. */
function Media({ source, className, still, playing }: { source: Slot; className: string; still: boolean; playing: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (playing) void video.current?.play().catch(() => {})
    else video.current?.pause()
  }, [playing])
  if (source.video && !still)
    return <video ref={video} className={className} src={source.video} poster={source.image} muted loop playsInline />
  return (
    <img
      className={className}
      src={source.image}
      alt=""
      fetchPriority="high"
      onError={(event) => {
        // Decorative: if it fails to load, the navy background remains.
        event.currentTarget.hidden = true
      }}
    />
  )
}

export default function Landing({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const progress = useRef(0)
  const drawn = useRef(false)
  // Set to repaint the current position, for example when the scene becomes ready.
  const repaint = useRef(false)
  const mapLabel = useRef<HTMLButtonElement>(null)
  const snapshot = useRef<(() => string) | null>(null)
  const [chapter, setChapter] = useState(0)
  const [moved, setMoved] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [active, setActive] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(() => !hasWebGL())
  const fail = useCallback(() => setFailed(true), [])
  const markReady = useCallback(() => {
    drawn.current = true
    repaint.current = true
    setReady(true)
  }, [])
  useSimClock()
  // Build the 3D scene while the first screen is being read, so it is ready when it is needed.
  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 400)
    return () => window.clearTimeout(timer)
  }, [])

  const scrollRange = () => section.current!.offsetHeight - window.innerHeight
  const goTo = (index: number) =>
    window.scrollTo({ top: CHAPTER_AT[index] * scrollRange(), behavior: reduced ? 'auto' : 'smooth' })

  // A few pixels of depth that follow a mouse; never on touch or with reduced motion.
  useEffect(() => {
    if (reduced) return
    const root = stage.current!
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      root.style.setProperty('--px', ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3))
      root.style.setProperty('--py', ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3))
    }
    window.addEventListener('pointermove', move)
    return () => {
      window.removeEventListener('pointermove', move)
      root.style.removeProperty('--px')
      root.style.removeProperty('--py')
    }
  }, [reduced])

  useEffect(() => {
    // Deferred: the app scrolls to the top after this effect when the view changes.
    const resume = requestAnimationFrame(() => {
      if (resumeAt !== null) window.scrollTo(0, resumeAt)
      resumeAt = null
    })
    const root = stage.current!
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
    const image = find<HTMLImageElement>('.hero__image')
    let shown = -1
    let frame = 0
    let last = performance.now()
    let value = -1

    // The zoom into the photograph, and the roof marker, are anchored on the mill at any frame shape.
    const anchor = () => {
      const width = root.clientWidth
      const height = root.clientHeight
      const { focusX, focusY } = pictureFrame(width, height, 0)
      image.style.objectPosition = `${picturePosition(width) * 100}% 50%`
      root.style.setProperty('--focus-x', `${focusX.toFixed(1)}px`)
      root.style.setProperty('--focus-y', `${focusY.toFixed(1)}px`)
      // the sparks overlay follows the same crop as the opening picture
      find('.heat__fx').dataset.position = getComputedStyle(find('.heat__media')).objectPosition.replaceAll('%', '')
    }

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
        // Until the 3D scene has drawn, the site picture and its text hold.
        const has3d = !failed && drawn.current

        const leave = ramp(0.05, 0.15, value)
        show('.heat', 1 - ramp(0.12, HEAT + 0.01, value))
        show('.chapter--heat', 1 - leave, reduced ? 0 : -110 * leave)
        show('.layer--site', has3d ? shot.photo : 1)
        show('.hero__scrim', has3d ? shot.photo : 1)
        const siteText = ramp(0.15, 0.21, value) * (1 - (has3d || failed ? ramp(0.06, 0.11, p) : 0))
        show('.chapter--site', siteText, reduced ? 0 : 40 * (1 - ramp(0.15, 0.22, value)))
        show('.roofmark', siteText)
        show('.journey__campus', has3d ? shot.campus : 0)
        const campusText = ramp(0.22, 0.29, p) * (1 - ramp(0.47, 0.53, p))
        show('.chapter--mill', failed || has3d ? campusText : 0)
        show('.map-label', has3d ? campusText : 0)
        show('.chapter--line', failed ? ramp(0.8, 0.95, p) : has3d ? ramp(0.9, 0.98, p) : 0)
        show('.art-note', 1 - ramp(0.09, 0.15, p))
        root.style.setProperty('--scrim', (1 - shot.studio).toFixed(3))
        image.style.transform = `scale(${pictureZoom(p).toFixed(4)})`
        // soften the picture as it gives way to the model, and stop its parallax so they line up
        const soften = reduced ? 0 : 6 * ramp(0.11, 0.19, p)
        image.style.filter = soften ? `blur(${soften.toFixed(1)}px)` : ''
        root.style.setProperty('--depth', (1 - ramp(0.04, 0.1, p)).toFixed(3))
        root.dataset.progress = value.toFixed(3)

        if (value > 0.005) setMounted(true)
        setActive(p > 0.06)
        setMoved(value > 0.02)
        const index = value < 0.16 ? 0 : p < 0.16 ? 1 : p < 0.52 ? 2 : 3
        if (index !== shown) setChapter((shown = index))
      }
      frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      anchor()
      value = -1
    }
    anchor()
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

  // Take control: pass the current frame to the line view, so it can continue from it.
  const takeControl = () => {
    remember()
    const root = stage.current!
    if (!reduced && snapshot.current) leaveHandover({ image: snapshot.current(), width: root.clientWidth, height: root.clientHeight })
  }

  return (
    <main className="journey" ref={section}>
      <div className="hero" ref={stage}>
        <div className="layer layer--site">
          <Media source={site} className="hero__image" still={reduced} playing={chapter === 1} />
        </div>
        <div className="hero__scrim" aria-hidden="true" />
        <button type="button" className="roofmark" onClick={() => goTo(2)}>
          <span>HSM 01</span>
          <span className="sr-only">, show it on the campus</span>
        </button>
        <div className="journey__campus" aria-hidden="true" data-ready={ready}>
          {mounted && !failed && (
            <CanvasBoundary onError={fail}>
              <Suspense fallback={null}>
                <CampusCanvas
                  progress={progress}
                  active={active || !ready}
                  reducedMotion={reduced}
                  label={mapLabel}
                  snapshot={snapshot}
                  onReady={markReady}
                  onContextLost={fail}
                />
              </Suspense>
            </CanvasBoundary>
          )}
        </div>
        <div className="heat" aria-hidden="true">
          <div className="layer layer--heat">
            <Media source={heat} className="heat__media" still={reduced} playing={chapter === 0} />
            <HeatFx active={!reduced && chapter === 0 && !heat.video} />
          </div>
          <div className="heat__scrim" />
        </div>

        <button type="button" ref={mapLabel} className="map-label" onClick={() => goTo(3)}>
          <span className="map-label__box">
            Hot Strip Mill <span aria-hidden="true">↗</span>
          </span>
        </button>

        <div className="hero__copy chapter--heat">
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
          <h2>
            Inside the <br />
            hot strip mill
          </h2>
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
              Look around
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

        <p className="art-note">Concept image · fictional plant</p>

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
