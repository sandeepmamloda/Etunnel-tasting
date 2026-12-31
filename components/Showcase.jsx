'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { productUrl } from '@/lib/links'
import { LIGHT } from '@/lib/lights'
import { SIZES } from '@/lib/pictures'
import styles from './Showcase.module.css'

/** Products on a turning stage, each in light of its own colour. They turn by drag, by a click on one at the side, or by name */
export function Showcase({ title, list, id }) {
  const [now, setNow] = useState(0)
  const start = useRef(null)
  const moved = useRef(false)
  const n = list.length
  const turn = (by) => setNow((i) => (i + by + n) % n)
  // The shorter way round: -2, -1, 0, 1, 2 ...
  const place = (i) => ((((i - now + Math.floor(n / 2)) % n) + n) % n) - Math.floor(n / 2)
  const p = list[now]

  return (
    <section className={styles.showcase} id={id} style={{ '--c': LIGHT[p.slug] }}>
      <h2>{title}</h2>
      <ul
        className={styles.stage}
        onPointerDown={(e) => {
          start.current = e.clientX
          moved.current = false
        }}
        onPointerMove={(e) => {
          if (start.current === null || Math.abs(e.clientX - start.current) < 60) return
          turn(e.clientX < start.current ? 1 : -1)
          start.current = e.clientX
          moved.current = true
        }}
        onPointerUp={() => (start.current = null)}
        onPointerLeave={() => (start.current = null)}
        onPointerCancel={() => (start.current = null)}
      >
        {list.map((x, i) => {
          const o = place(i)
          const [width, height] = SIZES[`products/${x.slug}`]
          return (
            <li key={x.slug} style={{ '--o': o, '--a': Math.abs(o), zIndex: 9 - Math.abs(o) }} data-far={Math.abs(o) > 2 || undefined}>
              <Link
                href={productUrl(x.slug)}
                draggable={false}
                tabIndex={o ? -1 : 0}
                aria-label={x.name}
                onClick={(e) => {
                  if (!o && !moved.current) return
                  e.preventDefault()
                  if (!moved.current) setNow(i)
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/products/${x.slug}.webp`} alt="" width={width} height={height} loading="lazy" draggable={false} />
              </Link>
            </li>
          )
        })}
      </ul>
      <div className={styles.about} aria-live="polite">
        <strong key={p.slug}>{p.name.replace('ETUNNEL-', '')}</strong>
        <p>{p.short}</p>
        <Link className={styles.more} href={productUrl(p.slug)}>See how it works</Link>
      </div>
      <div className={styles.names} role="group" aria-label="Choose a product">
        {list.map((x, i) => (
          <button key={x.slug} type="button" aria-pressed={i === now} onClick={() => setNow(i)}>{x.name.replace('ETUNNEL-', '')}</button>
        ))}
      </div>
    </section>
  )
}
