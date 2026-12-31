import Link from 'next/link'
import { INQUIRY, productUrl } from '@/lib/links'
import { LIGHT } from '@/lib/lights'
import { SIZES } from '@/lib/pictures'
import { PRODUCTS } from '@/lib/products'
import { Button } from './Button'
import { Curve } from './Curve'
import { Showcase } from './Showcase'
import styles from './Sections.module.css'

// The ordinary pages are a tunnel, like the company's name: each begins with one that leads to a photo, and photos and products
// stand in short tunnels of their own. The tone of a section is 'wall' (white light), 'wood' (the hall's slats) or
// 'night' (a deeper blue).

export const products = (...slugs) => slugs.map((s) => PRODUCTS.find((p) => p.slug === s))
const classes = (...names) => names.filter(Boolean).join(' ')

function Picture({ name, alt = '', first = false, className }) {
  const [width, height] = SIZES[name]
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={`/${name}.webp`} alt={alt} width={width} height={height} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} />
}

/** An opening in the wall with real depth: a photo at its back, or a product standing in it under a lamp */
export function Niche({ name, first, className }) {
  const photo = name.startsWith('photos/')
  return (
    <span className={classes(styles.niche, photo && styles.window, className)} style={photo ? undefined : { '--c': LIGHT[name.slice(9)] }} data-niche>
      {photo ? <Picture name={name} first={first} className={classes(styles.back, styles[name.slice(7)])} /> : <i className={styles.back} />}
      <i className={styles.left} />
      <i className={styles.right} />
      <i className={styles.floor} />
      <i className={styles.ceiling} />
      {!photo && <Picture name={name} first={first} className={styles.product} />}
    </span>
  )
}

/** Top of an ordinary page: scrolling walks through a lit tunnel, up to the photo at its end */
export function Top({ title, text, photo }) {
  return (
    <section className={styles.tunnel} data-niche data-top>
      <div className={styles.pin} data-tunnel>
        <div className={styles.tube}>
          <Picture first name={`photos/${photo}`} className={classes(styles.end, styles[photo])} />
          <i className={styles.west} />
          <i className={styles.east} />
          <i className={styles.ground} />
          <i className={styles.sky} />
        </div>
        <div className={styles.title} data-lit="below">
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
      </div>
    </section>
  )
}

export function Points({ items }) {
  return (
    <dl className={styles.points}>
      {items.map(([name, text]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Words next to an opening that reaches to the edge of the window */
export function Split({ title, items, photo, product, tone = product ? 'wood' : 'wall', flip = false, children }) {
  return (
    <section className={classes(styles.section, styles[tone], styles.split, flip && styles.flip)}>
      <div className={styles.words}>
        <h2>{title}</h2>
        {items && <Points items={items} />}
        {children}
      </div>
      <Niche name={product ? `products/${product}` : `photos/${photo}`} />
    </section>
  )
}

export const Photos = Curve

const WAYS = [
  ['Finger vein', 'Read under the skin, no trace to copy', '/technology/finger-vein/', <path key="i" d="M17 42V17a7 7 0 0 1 14 0v25M21 38V28l6-6v-5M27 38v-8M21 22v-4" />],
  ['Fingerprint', 'Checked on your own smart card', productUrl('sc-100p'), <path key="i" d="M10 18a16 16 0 0 1 28 0M8 28v-3a16 16 0 0 1 .3-3M40 24v7M14 36c1-3 1-6 1-10a9 9 0 0 1 18 0c0 5 0 9-1 13M20 41c1.500-5 1.500-9 1.500-14a2.500 2.500 0 0 1 5 0c0 6 0 10-1.500 15" />],
  ['Face', 'Compared with the photo on the ID card', productUrl('iv-100m'), <path key="i" d="M7 16V11a4 4 0 0 1 4-4h5M32 7h5a4 4 0 0 1 4 4v5M41 32v5a4 4 0 0 1-4 4h-5M16 41h-5a4 4 0 0 1-4-4v-5M18 19v2M30 19v2M24 19v7h-2M18 31a9 9 0 0 0 12 0" />],
  ['Smart ID card', 'Used like RFID, no battery inside', '/solutions/smart-id/', <path key="i" d="M10 11h28a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V15a4 4 0 0 1 4-4ZM6 19h36M12 30h8M34 27v4" />],
]

/** The ways to identify a person, each with a link to the page about it */
export function Ways() {
  return (
    <section className={styles.ways} aria-label="Ways to identify">
      <ul>
        {WAYS.map(([name, text, href, icon]) => (
          <li key={name}>
            <Link href={href}>
              <svg viewBox="0 0 48 48" aria-hidden="true">{icon}</svg>
              <span>
                <strong>{name}</strong>
                <span>{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Facts by night: the title stays in view while the rows pass. `big` is for a year */
export function Night({ title, product, big = false, children }) {
  return (
    <section className={classes(styles.section, styles.night, styles.facts)}>
      <div className={styles.aside}>
        <h2 className={big ? styles.year : undefined}>{title}</h2>
        {product && <Niche name={product} />}
      </div>
      <div>{children}</div>
    </section>
  )
}

export function Table({ rows }) {
  return (
    <table className={styles.table}>
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export const Shelf = Showcase

export function NextProduct({ product }) {
  return (
    <Link className={classes(styles.section, styles.next)} style={{ '--c': LIGHT[product.slug] }} href={productUrl(product.slug)}>
      <span>Next product</span>
      <strong>{product.name.replace('ETUNNEL-', '')}</strong>
      <span>{product.short}</span>
      <Picture name={`products/${product.slug}`} />
    </Link>
  )
}

/** A still picture of the 3D hall, where a second running scene would be too much for the device */
export function Still({ photo, title, text, first = false, children }) {
  const H = first ? 'h1' : 'h2'
  return (
    <section className={classes(styles.wide, styles.still)} data-lit="left">
      <Picture name={`photos/${photo}`} first={first} />
      <div>
        <H>{title}</H>
        <p>{text}</p>
        {children}
      </div>
    </section>
  )
}

export function Contact() {
  return (
    <section className={styles.wide} data-lit="left">
      <Picture name="photos/touch" />
      <div>
        <h2>Tell us what you want to protect</h2>
        <Button solid href={INQUIRY}>Customer Inquiry</Button>
      </div>
    </section>
  )
}
