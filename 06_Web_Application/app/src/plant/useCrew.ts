// Loads the worker model and keeps one crew on its feet. The plant runs without people if the
// model cannot be fetched.
import { useEffect, useState } from 'react'
import type { Texture } from 'three'
import type { Round } from './rounds.ts'
import { buildCrew, loadWorker } from './workers.ts'

export type Crew = ReturnType<typeof buildCrew>

/** undefined while loading, null when there is no model to show. */
export function useCrew(rounds: Round[], open: boolean, sky: () => Texture | null = () => null) {
  const [crew, setCrew] = useState<Crew | null>()
  useEffect(() => {
    let gone = false
    let made: Crew | undefined
    loadWorker().then(
      (model) => !gone && setCrew((made = buildCrew(model, rounds, open, sky()))),
      () => !gone && setCrew(null),
    )
    return () => {
      gone = true
      made?.dispose()
    }
  }, [rounds, open]) // eslint-disable-line react-hooks/exhaustive-deps
  return crew
}
