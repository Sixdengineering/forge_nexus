// First-person walking: the way in, the few controls shown on the way round, and the way out.
// The mouse is only taken after a click and is given back on Escape, on leaving and on losing
// the window. Where it cannot be taken (touch, or refused) dragging looks round instead.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { equipment, type EquipmentId } from '../mill/assets.ts'
import { useStage } from '../plant/stage.ts'
import WalkPad from './WalkPad'

type Props = {
  stage: RefObject<HTMLElement | null>
  /** on foot with the panels put away */
  engaged: boolean
  onEngaged: (engaged: boolean) => void
  onExit: () => void
  onReset: () => void
  onInspect: (id: EquipmentId) => void
  keys: RefObject<Set<string>>
}

/** how many of these are on the page: development mounts everything twice */
let mounted = 0
const typing = (target: EventTarget | null) => target instanceof HTMLElement && !!target.closest('input, select, textarea, [contenteditable="true"]')

/** Takes the mouse if the browser allows it. Must follow a click. */
export function takeMouse(element: HTMLElement | null) {
  if (!element?.requestPointerLock || window.matchMedia('(pointer: coarse)').matches) return
  try {
    // it can take a moment: by then the visitor may have left the walk
    const late = () => !mounted && document.pointerLockElement === element && document.exitPointerLock()
    void Promise.resolve(element.requestPointerLock()).then(() => window.setTimeout(late, 400), () => {})
  } catch {
    // dragging looks round instead
  }
}

export default function WalkHud({ stage, engaged, onEngaged, onExit, onReset, onInspect, keys }: Props) {
  const near = useStage((s) => s.near)
  const name = equipment.find((e) => e.id === near)?.name
  const [locked, setLocked] = useState(() => !!stage.current && document.pointerLockElement === stage.current)
  const calls = useRef({ onEngaged, onExit, onReset, onInspect, near })
  useEffect(() => void (calls.current = { onEngaged, onExit, onReset, onInspect, near }))

  useEffect(() => {
    const element = stage.current
    mounted++
    let held = !!element && document.pointerLockElement === element
    let timer = 0
    const change = () => {
      const now = !!element && document.pointerLockElement === element
      setLocked(now)
      if (held && !now) {
        // Escape gives the mouse back and ends the walk; losing the window only pauses it
        timer = window.setTimeout(() => (document.hasFocus() && document.visibilityState === 'visible' ? calls.current.onExit() : calls.current.onEngaged(false)), 60)
      }
      held = now
    }
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return
      if (event.code === 'KeyR') calls.current.onReset()
      else if (event.code === 'KeyE' && calls.current.near) calls.current.onInspect(calls.current.near)
      else return
      event.preventDefault()
    }
    document.addEventListener('pointerlockchange', change)
    window.addEventListener('keydown', press)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerlockchange', change)
      window.removeEventListener('keydown', press)
      mounted--
      // a moment later, in case the walk goes straight on
      window.setTimeout(() => !mounted && element && document.pointerLockElement === element && document.exitPointerLock())
    }
  }, [stage])

  const start = useCallback(() => {
    onEngaged(true)
    takeMouse(stage.current)
  }, [onEngaged, stage])

  return (
    <>
      {near && name && (
        <button type="button" className="walkhud__near" onClick={() => onInspect(near)} data-keepout>
          <kbd>E</kbd> Inspect {name}
        </button>
      )}
      {!locked && <WalkPad keys={keys} />}
      {!engaged ? (
        <button type="button" className="walkhud__start" onClick={start} data-keepout>
          <strong>Walk the floor</strong>
          <span>Click to look with the mouse</span>
        </button>
      ) : (
        <>
          {locked && <span className="walkhud__dot" aria-hidden="true" />}
          <div className="walkhud__bar">
            <span className="badge">Simulated Data</span>
            <button type="button" onClick={onExit}>Exit walk <span aria-hidden="true">×</span></button>
          </div>
          <p className="walkhud__keys">
            {locked ? <><kbd>W A S D</kbd> walk <kbd>Shift</kbd> hurry <kbd>R</kbd> start again <kbd>Esc</kbd> leave</> : <><kbd>W A S D</kbd> walk · drag to look · <button type="button" onClick={start}>use the mouse</button></>}
          </p>
        </>
      )}
    </>
  )
}
