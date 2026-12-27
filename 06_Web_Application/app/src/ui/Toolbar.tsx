// Vertical tool strip: factory overview, layers, hide interface, camera presets, reset camera.
import { useEffect, useState } from 'react'
import { QUALITY, type Quality } from '../plant/quality.ts'
import type { View } from '../plant/views.ts'
import { Icon } from './icons'

export type Layers = { labels: boolean; warnings: boolean; outline: boolean }

type Props = {
  layers: Layers
  onLayers: (layers: Layers) => void
  hidden: boolean
  onHidden: (hidden: boolean) => void
  onOverview: () => void
  view: View
  views: { id: View; name: string; hint: string }[]
  onView: (view: View) => void
  quality: Quality
  onQuality: (quality: Quality) => void
  onPreset: (shot: number) => void
  onReset: () => void
  disabled: boolean
}

const LAYERS: [keyof Layers, string][] = [
  ['labels', 'Equipment labels'],
  ['warnings', 'Warning markers'],
  ['outline', 'Selection outline'],
]
export const PRESETS = ['Mill floor', 'Full line', 'Coiling']

export default function Toolbar({ layers, onLayers, hidden, onHidden, onOverview, view, views, onView, quality, onQuality, onPreset, onReset, disabled }: Props) {
  const [menu, setMenu] = useState<'layers' | 'cameras' | null>(null)
  useEffect(() => {
    if (!menu) return
    // Escape closes the menu before it steps back through the selection.
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setMenu(null)
    }
    window.addEventListener('keydown', close, true)
    return () => window.removeEventListener('keydown', close, true)
  }, [menu])

  return (
    <div className="toolbar" role="toolbar" aria-orientation="vertical" aria-label="View tools" data-inset="left">
      {!hidden && (
        <>
          <button type="button" className="tool tool--overview" onClick={onOverview} disabled={disabled} aria-label="Factory overview" title="Factory overview">
            <Icon name="cube" />
          </button>
          <button type="button" className="tool tool--layers" onClick={() => setMenu(menu === 'layers' ? null : 'layers')} aria-expanded={menu === 'layers'} aria-label="Layers and labels" title="Layers and labels">
            <Icon name="layers" />
          </button>
        </>
      )}
      <button type="button" className="tool tool--hide" onClick={() => (setMenu(null), onHidden(!hidden))} aria-pressed={hidden} aria-label={hidden ? 'Show interface' : 'Hide interface'} title={hidden ? 'Show interface' : 'Hide interface'}>
        <Icon name={hidden ? 'eyeOff' : 'eye'} />
      </button>
      {!hidden && (
        <>
          <button type="button" className="tool tool--cameras" onClick={() => setMenu(menu === 'cameras' ? null : 'cameras')} disabled={disabled} aria-expanded={menu === 'cameras'} aria-label="Camera presets" title="Camera presets">
            <Icon name="camera" />
          </button>
          <button type="button" className="tool reset" onClick={() => (setMenu(null), onReset())} disabled={disabled} aria-label="Reset camera" title="Reset camera">
            <Icon name="rotate" />
          </button>
        </>
      )}
      {menu === 'layers' && !hidden && (
        <fieldset className="popover popover--layers">
          <legend>Layers</legend>
          {LAYERS.map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" data-layer={key} checked={layers[key]} onChange={(event) => onLayers({ ...layers, [key]: event.target.checked })} />
              {label}
            </label>
          ))}
          <p>Graphics</p>
          {(Object.keys(QUALITY) as Quality[]).map((id) => (
            <label key={id}>
              <input type="radio" name="quality" data-quality={id} checked={quality === id} onChange={() => onQuality(id)} />
              {QUALITY[id].name}
            </label>
          ))}
        </fieldset>
      )}
      {menu === 'cameras' && !hidden && (
        <div className="popover popover--cameras" role="group" aria-label="Camera presets">
          <p>Cameras</p>
          {views.map((v) => (
            <button key={v.id} type="button" data-view={v.id} aria-pressed={view === v.id} title={v.hint} onClick={() => (setMenu(null), onView(v.id))}>
              {v.name}
            </button>
          ))}
          <p>Presentation views</p>
          {PRESETS.map((name, i) => (
            <button key={name} type="button" className={i === 0 ? 'present' : undefined} data-preset={i + 1} onClick={() => (setMenu(null), onPreset(i + 1))}>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
