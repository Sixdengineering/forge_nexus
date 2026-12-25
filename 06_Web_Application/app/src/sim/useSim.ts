import { useEffect, useSyncExternalStore } from 'react'
import { SIM } from './config.ts'
import { simStore, type SimState } from './store.ts'

/** Subscribe to one derived value; the component re-renders only when that value changes. */
export function useSim<T extends string | number | boolean | object>(select: (state: SimState) => T): T {
  return useSyncExternalStore(simStore.subscribe, () => select(simStore.getState()))
}

/** Compact key of the originating events only, for parts that mark the equipment that raised them. */
export const alertKey = (state: SimState) =>
  state.current.alerts.map((alert) => `${alert.equipmentId}:${alert.kind}`).join(',')

/** Health and operating state of the derived finishing mill section. */
export const sectionKey = (state: SimState) => {
  const { health, operating } = state.current.equipment['HSM-FM-01']
  return `${health}:${operating}`
}

/** The one simulation clock. It runs while a view that shows the plant is open; scrolling does not affect it. */
export function useSimClock() {
  useEffect(() => {
    const timer = window.setInterval(() => simStore.advance(1), SIM.tickMs)
    if (import.meta.env.DEV) (window as unknown as { __sim?: typeof simStore }).__sim = simStore
    return () => window.clearInterval(timer)
  }, [])
}
