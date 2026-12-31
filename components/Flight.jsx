'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { PRODUCTS } from '@/lib/products'
import { createSound } from '@/lib/sound'
import { Button } from './Button'
import styles from './Flight.module.css'

const between = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)))

const SHOWN = [0, 1, 7, 3].map((i) => PRODUCTS[i]) // as GOODS in lib/scene/lagoon.js

/** Opening of the homepage: the name on the water, the tunnel of arches with the products, and the people they protect (lib/scene/lagoon.js).
 *  Without WebGL the photo stands behind the words. */
export function Flight() {
  const section = useRef(null)
  const host = useRef(null)
  const words = useRef(null)
  const sound = useRef(null)
  const [loud, setLoud] = useState(false)
  const toggle = () => {
    sound.current ??= createSound()
    sound.current.set(!loud)
    setLoud(!loud)
  }
  useEffect(() => {
    const el = section.current
    const pin = host.current.parentElement
    const stop = new AbortController()
    let was = -1, at = 0
    const near = new IntersectionObserver(([e]) => sound.current?.near(e.isIntersecting))
    near.observe(el)
    const tell = (way) => {
      if (way === was) return
      const t = performance.now()
      if (t - at > 120) {
        sound.current?.speed(Math.min(1, Math.abs(way - was) * 40))
        at = t
      }
      was = way
      const out = between(way, 0.01, 0.1)
      const into = between(way, 0.8, 0.9)
      el.style.setProperty('--out', out)
      el.style.setProperty('--in', into)
      el.dataset.at = out === 1 ? (into > 0 ? 'end' : 'way') : 'start'
    }
    import('@/lib/scene/lagoon')
      .then(({ lagoon }) => stop.signal.aborted ? undefined : lagoon({ host: host.current, section: el, signal: stop.signal, tell, labels: [...words.current.children], sees: (i) => i >= 0 && sound.current?.chime(i), ready: () => (el.dataset.live = '') }))
      .catch((error) => {
        if (stop.signal.aborted) return
        console.error(error)
        el.dataset.plain = ''
        pin.dataset.light = 0.15
      })
    return () => {
      stop.abort()
      near.disconnect()
      sound.current?.end()
      sound.current = null
      for (const x of ['at', 'live', 'plain']) delete el.dataset[x]
      delete pin.dataset.light
      delete pin.lightAt
    }
  }, [])
  return (
    <section ref={section} className={styles.flight}>
      <div className={styles.pin}>
        <div ref={host} className={styles.scene} aria-hidden="true" />
        <ul ref={words} className={styles.words}>
          {SHOWN.map((p, i) => (
            <li key={p.slug} className={i % 2 ? styles.right : styles.left}>
              <svg viewBox="0 0 150 70" aria-hidden="true"><circle cx="4" cy="66" r="3.5" /><path pathLength="1" d="M4 66 58 4H150" /></svg>
              <div>
                <p>{p.kind}</p>
                <h2>{p.name}</h2>
                <p>{p.short}</p>
                <Link href={`/products/${p.slug}/`}>View product</Link>
              </div>
            </li>
          ))}
        </ul>
        <h1 className={styles.logo}>ETUNNEL</h1>
        <div className={styles.name}>
          <p>Tunnel of Biometric Security Technology</p>
          <div className={styles.links}>
            <Button solid href="/company/">Learn More</Button>
            <Button href="/technology/finger-vein/">Our Technology</Button>
          </div>
        </div>
        <button type="button" className={styles.sound} aria-pressed={loud} onClick={toggle}>
          <i aria-hidden="true"><b /><b /><b /><b /></i>
          Sound: {loud ? 'On' : 'Off'}
        </button>
        <p className={styles.promise}>A partner that safely protects the present and future of you and your family.</p>
      </div>
    </section>
  )
}
