// Shared by the line view and the scroll journey.
import { Component, useSyncExternalStore, type ReactNode } from 'react'

const motionQuery = '(prefers-reduced-motion: reduce)'

export function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(motionQuery)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(motionQuery).matches,
  )
}

let webglSupport: boolean | undefined
export function hasWebGL() {
  if (webglSupport === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2')
    webglSupport = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webglSupport
}

export class CanvasBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
