'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { INQUIRY, MENU } from '@/lib/links'
import { lightAt } from '@/lib/tone'
import { Button } from './Button'
import styles from './Header.module.css'
import { Glass } from './Glass'
import { Liquid } from './Liquid'

export function Header() {
  const path = usePathname()
  const [openOn, setOpenOn] = useState(null) // the page on which the phone menu was opened: another page closes it
  const open = openOn === path
  const here = MENU.find((m) => m.href === path) ?? MENU.find((m) => path.startsWith(m.href) || m.items.some(([, href]) => href === path))

  // White over a dark part of the page, navy over a light part. The logo, each word of the menu and the burger choose for themselves
  const header = useRef(null)
  const [dark, setDark] = useState([])
  useEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      const el = header.current
      const { top, height } = el.getBoundingClientRect()
      const light = [...el.querySelectorAll('[data-tone]')].map((x) => {
        const r = x.getBoundingClientRect()
        if (!r.width) return 1 // not shown at this window size
        return [0.15, 0.5, 0.85].reduce((sum, at) => sum + lightAt(r.left + r.width * at, top + height / 2, el), 0) / 3
      })
      setDark((was) => {
        const now = light.map((v, i) => v < (was[i] ? 0.54 : 0.47)) // where white and navy read equally well, with a little slack against flicker
        return now.length === was.length && now.every((v, i) => v === was[i]) ? was : now
      })
    }
    const soon = () => { frame ||= requestAnimationFrame(look) }
    soon()
    const timer = setInterval(soon, 300) // photos also move without a scroll
    addEventListener('scroll', soon, { passive: true })
    return () => {
      clearInterval(timer)
      cancelAnimationFrame(frame)
      removeEventListener('scroll', soon)
    }
  }, [path])

  useEffect(() => {
    if (!open) return
    const close = (e) => e.key === 'Escape' && setOpenOn(null)
    document.documentElement.classList.add('menu')
    addEventListener('keydown', close)
    return () => {
      document.documentElement.classList.remove('menu')
      removeEventListener('keydown', close)
    }
  }, [open])

  // The water swells under the word of the page you are on, and higher under the one below the cursor
  const nav = useRef(null)
  const [over, setOver] = useState(-1)
  const at = over < 0 ? MENU.indexOf(here) : over
  const [spot, setSpot] = useState(null)
  useEffect(() => {
    const place = () => {
      const el = nav.current.children[at]
      const r = at < 0 || innerWidth <= 960 ? null : el.getBoundingClientRect()
      setSpot(r && { x: r.left + r.width / 2 - header.current.getBoundingClientRect().left + 10, width: r.width, high: over < 0 ? 0.7 : 1 }) // 10: PAD of the water
    }
    place()
    addEventListener('resize', place)
    document.fonts?.ready.then(place)
    return () => removeEventListener('resize', place)
  }, [at, over])

  // The list below a word can lie over another light than the header does
  const [darkList, setDarkList] = useState(false)
  const enter = (i) => (e) => {
    setOver(i)
    const list = e.currentTarget.querySelector('ul')
    if (!list || innerWidth <= 960) return
    const r = e.currentTarget.getBoundingClientRect()
    const light = [0.15, 0.5, 0.85].map((v) => lightAt(r.left + list.offsetWidth / 2, r.bottom + 20 + list.offsetHeight * v, header.current))
    setDarkList(light.reduce((a, b) => a + b) / 3 < 0.5)
  }
  const leave = (e) => { if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setOver(-1) }

  const tone = (name, i) => (dark[i] && !open ? `${name} ${styles.dark}` : name)

  return (
    <header ref={header} data-seen={dark.length > 0 || undefined} className={open ? `${styles.header} ${styles.open}` : styles.header}>
      <span className={styles.bar}><Liquid spot={open ? null : spot} dark={!open && dark.filter(Boolean).length > (dark[1] ? 1 : 3)} /></span>
      <Link className={styles.home} href="/" aria-label="ETUNNEL, home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img data-tone className={tone(styles.logo, 0)} src="/logo.svg" alt="" />
      </Link>
      <button data-tone className={tone(styles.burger, 1)} type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpenOn(open ? null : path)}>
        <i />
        <i />
      </button>
      <nav ref={nav} className={styles.nav} id="menu" aria-label="Main" onClick={(e) => e.target.closest('a') && setOpenOn(null)}>
        {MENU.map((m, i) => (
          <div className={styles.group} key={m.name} onPointerEnter={enter(i)} onPointerLeave={leave} onFocus={enter(i)} onBlur={leave}>
            <Link data-tone className={tone(m === here ? `${styles.link} ${styles.here}` : styles.link, i + 2)} href={m.href} aria-current={m.href === path ? 'page' : undefined}>{m.name}</Link>
            {m.items.length > 0 && (
              <ul className={darkList ? `${styles.sub} ${styles.darkSub}` : styles.sub}>
                <li className={styles.back} role="presentation"><Glass dark={darkList} bezel={26} bend={36} blur={9} className={styles.backGlass} /></li>
                {m.items.map(([name, href]) => (
                  <li key={href}>
                    <Link href={href} aria-current={path === href ? 'page' : undefined}>{name}</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        <Button solid href={INQUIRY}>Customer Inquiry</Button>
      </nav>
    </header>
  )
}
