// The part of the full-screen view that no panel covers. The camera frames the plant into it and
// labels avoid the panels. Measured from the elements themselves, so it follows every layout.
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export type Rect = { left: number; top: number; width: number; height: number }

export function useFrameInsets(root: RefObject<HTMLElement | null>, stage: RefObject<HTMLElement | null>) {
  const [frame, setFrame] = useState<Rect | null>(null)
  const keepOut = useRef<Rect[]>([])

  const measure = useCallback(() => {
    const view = stage.current?.getBoundingClientRect()
    if (!view?.width) return
    let [left, top, right, bottom] = [0, 0, 0, 0]
    const taken: Rect[] = []
    for (const element of root.current!.querySelectorAll<HTMLElement>('[data-inset], [data-keepout]')) {
      const r = element.getBoundingClientRect()
      if (!r.width || !r.height || getComputedStyle(element).visibility === 'hidden') continue
      taken.push({ left: r.left - view.left, top: r.top - view.top, width: r.width, height: r.height })
      const side = element.dataset.inset
      if (side === 'top') top = Math.max(top, r.bottom - view.top)
      else if (side === 'bottom') bottom = Math.max(bottom, view.bottom - r.top)
      else if (side === 'left') {
        // a horizontal tool strip (phones) takes height, not width
        if (r.width > r.height) top = Math.max(top, r.bottom - view.top)
        else left = Math.max(left, r.right - view.left)
      } else if (side === 'right') {
        if (r.left - view.left > view.width * 0.35) right = Math.max(right, view.right - r.left)
        // the phone sheet: frame above its collapsed height; opened, it simply covers the view
        else if (element.dataset.open !== 'true') bottom = Math.max(bottom, view.bottom - r.top)
      }
    }
    keepOut.current = taken
    const next = {
      left: Math.round(left),
      top: Math.round(top),
      width: Math.round(Math.max(view.width - left - right, 240)),
      height: Math.round(Math.max(view.height - top - bottom, 200)),
    }
    setFrame((old) => (old && old.left === next.left && old.top === next.top && old.width === next.width && old.height === next.height ? old : next))
  }, [root, stage])

  // after every render of the view (mode, selection, panel toggles) and on any size change
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    const sizes = new ResizeObserver(measure)
    const watch = () => {
      sizes.observe(root.current!)
      for (const element of root.current!.querySelectorAll('[data-inset], [data-keepout]')) sizes.observe(element)
    }
    // panels and warnings also come and go between renders of this view
    const tree = new MutationObserver(() => (watch(), measure()))
    watch()
    tree.observe(root.current!, { childList: true, subtree: true })
    return () => (sizes.disconnect(), tree.disconnect())
  }, [measure, root])

  return { frame, keepOut, measure }
}
