'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import 'lenis/dist/lenis.css'

/** Soft scrolling, and depth: tells the opening under the cursor where the cursor is; its view then moves like that of a real one */
export function Depth() {
  const path = usePathname()
  // The same soft scrolling as in the 3D stories, which bring their own (lib/scene/run.js)
  useEffect(() => {
    if (document.querySelector('#story') || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return
    let lenis = null
    let left = false
    import('lenis').then(({ default: Lenis }) => {
      if (!left) lenis = new Lenis({ autoRaf: true, lerp: 0.09, anchors: true, stopInertiaOnNavigate: true })
    })
    return () => {
      left = true
      lenis?.destroy()
    }
  }, [path])

  useEffect(() => {
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return
    const stop = new AbortController()
    let last = null
    const look = (niche, x, y) => {
      niche.style.setProperty('--mx', x.toFixed(2))
      niche.style.setProperty('--my', y.toFixed(2))
    }
    addEventListener(
      'pointermove',
      (e) => {
        const niche = e.target.closest?.('[data-niche]')
        if (last && last !== niche) look(last, 0, 0)
        last = niche
        if (!niche) return
        const r = niche.getBoundingClientRect()
        look(niche, ((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
      },
      { signal: stop.signal, passive: true },
    )
    return () => stop.abort()
  }, [])
  return null
}
