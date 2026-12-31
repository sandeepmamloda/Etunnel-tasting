import Link from 'next/link'
import styles from './Button.module.css'

/** A link that looks like a button. Pages of this site open without a reload. */
export function Button({ href, solid = false, children }) {
  const className = solid ? `${styles.button} ${styles.solid}` : styles.button
  return href.startsWith('/') ? <Link className={className} href={href}>{children}</Link> : <a className={className} href={href}>{children}</a>
}
