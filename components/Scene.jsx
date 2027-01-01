'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import 'lenis/dist/lenis.css'
import { begin } from '@/lib/scene/begin'
import { lay } from '@/lib/scene/lay'
import styles from './Scene.module.css'

const IN_HALL = ['st-100v', 'pl-101v', 'sw-100v', 'cw-100v', 'sc-100p', 'cc-100', 'cr-100', 'iv-100m'] // pages that show the dark showroom; the same list as in lib/scene/run.js

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** The 3D scene behind the page. The text is plain HTML and stays readable without it.
 *  With `later` the story stands further down the page, and the scene loads only when the visitor comes near it. */
export function Scene({ product, later = false }) {
  const host = useRef(null)
  const dark = IN_HALL.includes(product)

  useBeforePaint(() => {
    const root = document.documentElement
    // Pins the text to the story; the scene fades in behind it once it is ready
    root.classList.add('webgl')
    if (later) root.classList.add('reading') // the page begins with an ordinary section
    if (dark) {
      root.classList.add('night') // white text from the start: the hall's picture is dark
      if (!later) import('@/lib/scene/showroom').catch(() => {}) // both parts of the code at once
    } else if (!product) {
      begin(lay) // has run already where the page was read from the start
      import('@/lib/scene/visit').catch(() => {})
    }
    const stop = new AbortController()
    const near = new Promise((done) => {
      if (!later) return done()
      const watch = new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && (watch.disconnect(), done()), { rootMargin: '120% 0px' })
      watch.observe(document.querySelector('#story'))
      stop.signal.addEventListener('abort', () => watch.disconnect())
    })
    near
      .then(() => import('@/lib/scene/run'))
      .then(({ run }) => (stop.signal.aborted ? undefined : run(host.current, product, stop.signal, styles.meter)))
      .catch((error) => {
        if (stop.signal.aborted) return
        console.error(error) // no WebGL: a plain page, on /biometric/ before a picture of the hall
        root.classList.remove('webgl', 'night', 'building')
        if (!product && window.__hall) {
          root.classList.add('plain')
          window.__hall.show('hall')
        }
        // The story may have hidden the blocks that were out of view
        for (const el of document.querySelectorAll('[data-panel]')) {
          el.style.opacity = ''
          el.style.visibility = ''
        }
      })
    return () => {
      stop.abort()
      root.classList.remove('webgl', 'ready', 'night', 'reading', 'building', 'plain')
    }
  }, [product, dark, later])

  return (
    <>
      <div className={styles.scene} ref={host} aria-hidden="true" />
      <div className={[styles.veil, dark && styles.dusk, !product && styles.low].filter(Boolean).join(' ')} aria-hidden="true" />
      {!product && <p className={styles.hint} aria-hidden="true">Drag to turn</p>}
    </>
  )
}
