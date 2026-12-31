'use client'

import { useState } from 'react'
import { FILMS } from '@/lib/news'
import { Button } from './Button'
import styles from './Films.module.css'

/** A screen that lights the room, with the list of films next to it. YouTube loads only when a film is started */
export function Films() {
  const [now, setNow] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [photo, name, id] = FILMS[now]
  return (
    <section className={styles.films}>
      <h2>Introducing our videos</h2>
      <div className={styles.room}>
        <div className={styles.screen}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`light-${photo}`} className={styles.glow} src={`/photos/${photo}.webp`} alt="" loading="lazy" />
          {playing ? (
            <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={name} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
          ) : (
            <button type="button" onClick={() => setPlaying(true)} aria-label={`Play: ${name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={photo} src={`/photos/${photo}.webp`} alt="" width="1280" height="720" loading="lazy" />
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z" /></svg>
            </button>
          )}
        </div>
        <div className={styles.list}>
          <ul>
            {FILMS.map(([, title, film], i) => (
              <li key={film}>
                <button type="button" aria-pressed={i === now} onClick={() => { if (i !== now) { setNow(i); setPlaying(false) } }}>{title}</button>
              </li>
            ))}
          </ul>
          <Button href="/news/">Watch More</Button>
        </div>
      </div>
    </section>
  )
}
