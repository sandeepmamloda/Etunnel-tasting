import Link from 'next/link'
import { Button } from './Button'
import styles from './Home.module.css'
import { Niche } from './Sections'

const DOORS = [
  ['photos/company', 'Secure the Future with ETUNNEL', 'Etunnel securely connects the future through biometric-based security technology.', 'About Us', '/company/'],
  ['products/st-100v', 'Biometric ID, Reinvented.', 'Accurate, unforgeable identity verification with finger vein 100V series.', 'View Products', '/biometric/'],
  ['photos/kiosk', 'From AI Engine to Security Solutions', 'Discover integrated security solutions based on P2N2, CQKMS, and CQFramework.', 'View Solutions', '/solutions/'],
]

/** Three doorways in a wall, turned towards the visitor like the sides of a room */
export function Doors() {
  return (
    <section className={styles.doors}>
      <h2>Introducing our services</h2>
      <ul>
        {DOORS.map(([picture, title, text, more, href]) => (
          <li key={href}>
            <Link href={href}>
              <Niche name={picture} />
              <strong>{title}</strong>
              <span className={styles.text}>{text}</span>
              <span className={styles.more}>{more}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The eye of a sensor opens until its picture fills the window */
export function Vision() {
  return (
    <section className={styles.vision}>
      <div className={styles.stage}>
        <div className={styles.iris}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/vein.webp" alt="" width="1200" height="800" fetchPriority="low" />
          <div className={styles.creed}>
            <h2>A Passwordless World, Security Unique Only to You</h2>
            <p>ETUNNEL leads a safer digital future by providing uncompromisingly strong security and ultimate convenience through unforgeable finger vein and biometric technologies.</p>
          </div>
        </div>
      </div>
    </section>
  )
}

const REASONS = [
  ['sensor', 'Internal Biometric Pattern, Zero Forgery', 'Finger veins are internal vascular structures, leaving no surface traces like fingerprints. This makes replication and theft fundamentally impossible, sensing only the active blood flow of a living body.', 'Finger vein technology', '/technology/finger-vein/'],
  ['chip', 'High Precision & Fast Matching', 'Features exceptional biometric accuracy with an ultra-low False Acceptance Rate (FAR) and False Rejection Rate (FRR), delivering near real-time verification through Etunnel\u2019s lightweight matching engine.', 'P2N2 AI engine', '/technology/p2n2/'],
  ['gates', 'Security for High-Risk Facilities', 'Optimized for critical infrastructure demanding maximum physical and digital security, including strict access control for research labs, government offices, and financial centers, as well as secure PC login modules.', 'Smart ID project', '/solutions/smart-id/'],
]

/** Each reason is a slab that comes to rest on the one before, which sinks back into the room */
export function Reasons() {
  return (
    <section className={styles.reasons} aria-label="Why finger vein">
      {REASONS.map(([photo, title, text, more, href], i) => (
        <div key={photo} className={styles.slot} style={{ '--i': i }}>
          <article className={styles.slab}>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
              <Button href={href}>{more}</Button>
            </div>
            <Niche name={`photos/${photo}`} />
          </article>
        </div>
      ))}
    </section>
  )
}
