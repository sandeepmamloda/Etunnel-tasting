import Link from 'next/link'
import { MENU } from '@/lib/links'
import styles from './Footer.module.css'

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <address className={styles.address}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="ETUNNEL" />
          <p>A-1606~1608, 201, Songpa-daero, Songpa-gu, Seoul, 05854, Republic of Korea</p>
          <p>
            <a href="tel:+8218991959">+82 1899 1959</a>
            <a href="mailto:sales@etunnel.net">sales@etunnel.net</a>
          </p>
        </address>
        {MENU.filter((m) => m.items.length).map((m) => (
          <nav className={styles.column} key={m.name} aria-label={m.name}>
            <b>{m.name}</b>
            {m.items.map(([name, href]) => (
              <Link key={href} href={href}>{name}</Link>
            ))}
          </nav>
        ))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.mark} src="/logo.svg" alt="" />
      <p className={styles.copy}>
        © 2025 ETUNNEL Co., Ltd. All rights reserved. <a href="https://etunnel.net/en/privacy-policy/">Privacy policy</a>
      </p>
    </footer>
  )
}
