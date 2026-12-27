// The named camera views. Kept apart from the camera maths so the interface can list them
// without loading the 3D library.
export type View = 'overview' | 'floor' | 'crane' | 'line'

export const VIEWS: { id: View; name: string; hint: string }[] = [
  { id: 'overview', name: 'Industrial overview', hint: 'Elevated view down the hall' },
  { id: 'floor', name: 'Factory floor', hint: 'On foot, at eye level' },
  { id: 'crane', name: 'Overhead crane view', hint: 'From crane height' },
  { id: 'line', name: 'Full line', hint: 'Cut-away of all 600 m' },
]
