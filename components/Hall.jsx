import { begin } from '@/lib/scene/begin'
import { FIRST, lay } from '@/lib/scene/lay'
import { ALL, DRACO, picture } from '@/lib/scene/stock'
import { InlineScript } from './InlineScript'
import styles from './Hall.module.css'

const pictures = Object.fromEntries(Object.entries(FIRST).map(([kind, list]) => [kind, list.map(({ name, from, window, part }) => ({ src: picture(name), from, window, part }))]))
const setup = JSON.stringify({ files: ALL, draco: DRACO, pictures })

/** What stands there with the first paint, while the 3D scene loads: the bare structure of the showroom, from which the
 *  film of its construction goes on, or for those who do not see the film the hall inside (lib/scene/begin.js decides).
 *  Both pictures come from the scene: run tools/building/first.mjs when one of the two views changes. */
export function Hall() {
  return (
    <>
      <div className={styles.hall} data-hall={setup} suppressHydrationWarning>
        <div className={styles.first}>
          {/* eslint-disable-next-line @next/next/no-img-element -- begin.js says which picture, and where it goes */}
          <img alt="" aria-hidden="true" suppressHydrationWarning />
        </div>
        <div className={styles.film} suppressHydrationWarning>
          <p role="status" data-stage suppressHydrationWarning>Preparing the site</p>
          <i data-line aria-hidden="true" suppressHydrationWarning />
          <button type="button" data-skip>Skip intro</button>
        </div>
      </div>
      <InlineScript html={`(${begin})(${lay})`} />
    </>
  )
}
