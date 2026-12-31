'use client'

import { useEffect, useId, useRef } from 'react'
import { createWater, PAD, REACH } from '@/lib/water'
import styles from './Liquid.module.css'

/** Clear water, in the shape of a long drop. The page behind it is not frosted: it sways, as the waves bend it. The water swells
 *  under the word at `spot`, and only there; anywhere else the cursor just makes waves that spread. Only Chromium can bend a background; elsewhere the waves show by their light. */
export function Liquid({ spot, dark }) {
  const box = useRef(null)
  const id = `water-${useId().replace(/[^\w-]/g, '')}`
  const water = useRef(null)
  const now = useRef({ spot, dark })

  useEffect(() => {
    now.current = { spot, dark }
    water.current?.raise(spot)
    water.current?.wake()
  }, [spot, dark])

  useEffect(() => {
    const el = box.current
    const [pane, canvas, svg] = ['pane', 'light', 'shadow'].map((x) => el.querySelector(`[data-part=${x}]`))
    const filter = el.querySelector('filter')
    const image = filter.querySelector('feImage')
    const shadow = svg.querySelector('path')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const bends = !!navigator.userAgentData
    const g = canvas.getContext('2d')
    let frame = 0, last = 0, lively = 0, light = null

    const draw = (t) => {
      frame = calm ? 0 : requestAnimationFrame(draw)
      const w = water.current
      if (!w) return
      if (!calm && t > lively && t - last < 40) return // water at rest moves slowly: fewer pictures are enough
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      w.step(dt, light, now.current.dark)
      if (bends) image.setAttribute('href', w.bend())
      const d = w.outline()
      pane.style.clipPath = canvas.style.clipPath = `path('${d}')`
      shadow.setAttribute('d', d)
    }
    const wake = () => {
      lively = performance.now() + 2500
      if (calm) requestAnimationFrame(draw)
    }

    const fill = () => {
      const [width, height] = [el.offsetWidth, el.offsetHeight]
      if (!width) return
      water.current = Object.assign(createWater(width, height, calm), { wake })
      canvas.width = water.current.nx
      canvas.height = water.current.ny
      light = { g, image: g.createImageData(canvas.width, canvas.height) }
      image.setAttribute('width', width)
      image.setAttribute('height', height)
      if (bends) pane.style.backdropFilter = `url(#${id}) saturate(var(--rich)) brightness(var(--lift))`
      water.current.raise(now.current.spot)
      el.dataset.full = ''
      wake()
    }
    const sized = new ResizeObserver(fill)
    sized.observe(el)
    if (!calm) frame = requestAnimationFrame(draw)

    // The cursor draws a wake through the water, and a press makes it splash
    const header = el.closest('header')
    let from = null
    const move = (e) => {
      const r = el.getBoundingClientRect()
      const [x, y] = [e.clientX - r.left, e.clientY - r.top]
      const wet = y > PAD && y < r.height - PAD
      if (from && wet) {
        const way = Math.hypot(x - from[0], y - from[1])
        const drops = Math.min(6, Math.ceil(way / 14))
        for (let i = 1; i <= drops; i++) water.current?.touch(from[0] + ((x - from[0]) * i) / drops, from[1] + ((y - from[1]) * i) / drops, Math.min(0.42, 0.12 + way * 0.01), 12)
        wake()
      } else if (wet) {
        water.current?.touch(x, y, 0.9, 12) // it dips in
        wake()
      }
      from = wet ? [x, y] : null
    }
    const press = (e) => {
      const r = el.getBoundingClientRect()
      water.current?.touch(e.clientX - r.left, e.clientY - r.top, 2, 13)
      wake()
    }
    const out = () => (from = null)
    header.addEventListener('pointermove', move, { passive: true })
    header.addEventListener('pointerdown', press, { passive: true })
    header.addEventListener('pointerleave', out)
    return () => {
      cancelAnimationFrame(frame)
      sized.disconnect()
      header.removeEventListener('pointermove', move)
      header.removeEventListener('pointerdown', press)
      header.removeEventListener('pointerleave', out)
      water.current = null
    }
  }, [id])

  return (
    <span ref={box} className={dark ? `${styles.liquid} ${styles.dark}` : styles.liquid} aria-hidden="true">
      <svg width="0" height="0">
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.3" result="page" />
          <feImage x="0" y="0" preserveAspectRatio="none" result="waves" />
          <feDisplacementMap in="page" in2="waves" scale={REACH * 2} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <svg className={styles.shadow} data-part="shadow"><path /></svg>
      <i className={styles.pane} data-part="pane" />
      <canvas className={styles.light} data-part="light" />
    </span>
  )
}
