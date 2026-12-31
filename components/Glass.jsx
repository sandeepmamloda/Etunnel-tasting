'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { lens } from '@/lib/lens'
import styles from './Glass.module.css'

/** A piece of liquid glass that fills its parent, which gives the size and the round corners. It has no colour: it blurs what
 *  lies behind it, bends it along the edge. `dark` is for white words.
 *  Only Chromium can bend a background; elsewhere the glass is only blurred. */
export function Glass({ dark = false, bezel = 24, bend = 46, blur = 4, className = '' }) {
  const box = useRef(null)
  const id = useId().replace(/[^\w-]/g, '')
  const [size, setSize] = useState(null)

  useEffect(() => {
    if (!navigator.userAgentData) return
    const el = box.current
    let timer = 0
    const measure = () => {
      if (el.offsetWidth) setSize({ w: el.offsetWidth, h: el.offsetHeight, r: parseFloat(getComputedStyle(el).borderRadius) || 0 })
    }
    measure()
    const sized = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 80) // once it has come to rest
    })
    sized.observe(el)
    return () => {
      clearTimeout(timer)
      sized.disconnect()
    }
  }, [])

  const name = size && `${id}-${size.w}-${size.h}` // a new name for each size: the browser keeps the old filter otherwise
  const filter = size && `url(#${name}) saturate(var(--rich)) brightness(var(--lift))`
  return (
    <span ref={box} className={[styles.glass, dark && styles.dark, className].filter(Boolean).join(' ')} aria-hidden="true">
      {size && (
        <svg width="0" height="0">
          <filter id={name} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="soft" />
            <feImage href={lens(size.w, size.h, size.r, bezel)} x="0" y="0" width={size.w} height={size.h} preserveAspectRatio="none" result="lens" />
            <feDisplacementMap in="soft" in2="lens" scale={bend * 2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <i className={styles.pane} style={filter ? { backdropFilter: filter } : undefined} />
    </span>
  )
}
