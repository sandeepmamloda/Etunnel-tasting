'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import styles from './Curve.module.css'

const STEP = 0.5 // angle from one photo to the next, in radians
const HALF = 0.236 // half the angle of one photo; the rest is the gap
const BACK = 0.25 // how far the viewer stands behind the centre of the curve
const HEIGHT = 0.72 // height of a photo, in radii of the curve
const END = 1.25 // photos are drawn up to this angle on both sides
const mod = (i, n) => ((i % n) + n) % n

/** Photos on the inside of a curved wall, small in the middle and large at the sides. It turns slowly, by drag, by click and by name */
export function Curve({ title, items }) {
  const canvas = useRef(null)
  const wall = useRef(null)
  const [now, setNow] = useState(0)
  const router = useRouter()
  const n = items.length
  const [, name, text, href] = items[now]
  const names = items.map((x) => x[0]).join()

  useEffect(() => {
    const c = canvas.current
    const g = c.getContext('2d')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const w = (wall.current = { at: 0, to: null, held: false, over: false, rest: 0, shown: 0 })
    const photos = names.split(',').map((x) => Object.assign(new Image(), { alt: x }))
    let width = 0, height = 0, f = 0, frame = 0, last = 0, drawn = null, seen = false

    const place = (a) => {
      const d = Math.cos(a) + BACK
      return [width / 2 + (f * Math.sin(a)) / d, (f * HEIGHT) / d / 2]
    }
    w.perPhoto = () => (f * STEP) / (1 + BACK)
    w.hit = (x) => {
      for (let a = -END; a < END; a += 0.01) if (place(a)[0] >= x) return Math.round(w.at + a / STEP)
      return Math.round(w.at)
    }

    const draw = () => {
      g.clearRect(0, 0, width, height)
      const mid = height / 2
      for (let k = Math.ceil(w.at - END / STEP); k <= w.at + END / STEP; k++) {
        const img = photos[mod(k, photos.length)]
        const a0 = (k - w.at) * STEP - HALF
        const from = place(a0)[0]
        const to = place(a0 + 2 * HALF)[0]
        if (to < 0 || from > width) continue
        const parts = Math.max(12, Math.ceil((to - from) / 3))
        const p = Array.from({ length: parts + 1 }, (_, i) => place(a0 + (2 * HALF * i) / parts))
        g.save()
        g.beginPath()
        p.forEach(([x, y], i) => (i ? g.lineTo(x, mid - y) : g.moveTo(x, mid - y)))
        for (const [x, y] of [...p].reverse()) g.lineTo(x, mid + y)
        g.closePath()
        g.fillStyle = '#c6e8ff'
        g.fill()
        g.clip()
        if (img.complete && img.naturalWidth) {
          const ratio = (2 * HALF) / HEIGHT
          const sw = Math.min(img.naturalWidth, img.naturalHeight * ratio)
          const sh = sw / ratio
          const sx = (img.naturalWidth - sw) / 2
          const sy = (img.naturalHeight - sh) / 2
          for (let i = 0; i < parts; i++) {
            const [x, y] = p[i]
            const y1 = Math.max(y, p[i + 1][1])
            if (p[i + 1][0] < 0 || x > width) continue
            g.drawImage(img, sx + (sw * i) / parts, sy, sw / parts, sh, x, mid - y1, p[i + 1][0] - x + 0.7, 2 * y1)
          }
        }
        g.restore()
      }
    }

    const tick = (t) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      if (w.to !== null) {
        w.at += (w.to - w.at) * (calm ? 1 : 1 - Math.exp(-6 * dt))
        if (Math.abs(w.to - w.at) < 0.002) {
          w.at = w.to
          w.to = null
          w.rest = t + 4000
        }
      } else if (!calm && !w.held && !w.over && t > w.rest) w.at += dt * 0.2
      if (drawn === w.at) return
      drawn = w.at
      draw()
      const middle = mod(Math.round(w.at), photos.length)
      if (middle !== w.shown) setNow((w.shown = middle))
    }

    const size = () => {
      const r = c.getBoundingClientRect()
      const d = Math.min(devicePixelRatio, 1.5)
      width = r.width
      height = r.height
      c.width = Math.round(width * d)
      c.height = Math.round(height * d)
      g.setTransform(d, 0, 0, d, 0, 0)
      f = Math.max(width * 0.46, 480)
      drawn = null
    }
    const resized = new ResizeObserver(size)
    resized.observe(c)
    const near = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame)
      if (!e.isIntersecting) return
      if (!seen) photos.forEach((x) => { x.onload = () => (drawn = null); x.src = `/photos/${x.alt}.webp` })
      seen = true
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }, { rootMargin: '300px' })
    near.observe(c)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      near.disconnect()
    }
  }, [names])

  // The shorter way round
  const turnTo = (i) => {
    const w = wall.current
    const at = Math.round(w.at)
    w.to = at + mod(i - at + Math.floor(n / 2), n) - Math.floor(n / 2)
  }
  const over = (on) => () => { if (wall.current) wall.current.over = on }
  const release = (e, click) => {
    const w = wall.current
    if (!w.held) return
    w.held = false
    if (!click || w.moved > 6) return void (w.to = Math.round(w.at + (w.speed || 0)))
    const k = w.hit(e.clientX - canvas.current.getBoundingClientRect().left)
    const link = items[mod(k, n)][3]
    if (k === Math.round(w.at) && link) router.push(link)
    else w.to = k
  }

  return (
    <section className={styles.curve} onPointerEnter={(e) => e.pointerType === 'mouse' && over(true)()} onPointerLeave={over(false)} onFocus={over(true)} onBlur={over(false)}>
      <h2>{title}</h2>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          Object.assign(wall.current, { held: true, to: null, x: e.clientX, moved: 0, speed: 0 })
        }}
        onPointerMove={(e) => {
          const w = wall.current
          if (!w.held) return
          const by = (w.x - e.clientX) / w.perPhoto()
          w.moved += Math.abs(e.clientX - w.x)
          w.speed = Math.max(-1, Math.min(1, by * 6))
          w.at += by
          w.x = e.clientX
        }}
        onPointerUp={(e) => release(e, true)}
        onPointerCancel={(e) => release(e, false)}
      />
      <div className={styles.about}>
        <strong>{name}</strong>
        {text && <p>{text}</p>}
        {href && <Link href={href}>See this solution</Link>}
      </div>
      <div className={styles.names} role="group" aria-label={title}>
        {items.map((x, i) => <button key={x[1]} type="button" aria-pressed={i === now} onClick={() => turnTo(i)}>{x[1]}</button>)}
      </div>
    </section>
  )
}
