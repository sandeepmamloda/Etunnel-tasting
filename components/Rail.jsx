'use client'

import { useEffect, useState } from 'react'
import styles from './Story.module.css'

/** The steps of a story along the bottom of the window. A step is [id of its panel, name] */
export function Rail({ steps }) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const watch = new IntersectionObserver(
      (seen) => {
        for (const e of seen) if (e.isIntersecting) setNow(steps.findIndex(([id]) => id === e.target.id))
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const [id] of steps) watch.observe(document.getElementById(id))
    return () => watch.disconnect()
  }, [steps])
  return (
    <nav className={styles.rail} aria-label="Steps">
      {steps.map(([id, name], i) => (
        <a key={id} href={`#${id}`} className={i <= now ? styles.done : undefined} aria-current={i === now ? 'step' : undefined}>
          <span>{name}</span>
        </a>
      ))}
    </nav>
  )
}
