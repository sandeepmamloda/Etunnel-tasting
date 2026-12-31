import { Rail } from './Rail'
import styles from './Story.module.css'

/** The scroll story. Its length is in percent of the window height; from and to are the part of the 3D tale it shows. */
export function Story({ length, from = 0, to = 1, steps, children }) {
  return (
    <div id="story" className={styles.story} style={{ '--len': length }} data-from={from} data-to={to}>
      {children}
      {steps && <Rail steps={steps} />}
    </div>
  )
}

/** A block of text at a fixed point of the story: 0 is the start, 1 the end */
export function Panel({ at, id, children }) {
  return (
    <section id={id} data-panel className={styles.panel} style={{ '--at': at }}>
      <div className={styles.text}>{children}</div>
    </section>
  )
}
