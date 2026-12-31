import { EARLY, file } from '@/lib/scene/files'
import { InlineScript } from './InlineScript'
import styles from './Hall.module.css'

/** The homepage's hall as a picture: there with the first paint, and the 3D scene fades in over the same view.
 *  The pictures are screenshots of that scene at the top of the page: take new ones when the opening view changes. */
export function Hall() {
  return (
    <>
      <InlineScript html="document.documentElement.classList.add('webgl','night')" />
      <picture className={styles.hall} aria-hidden="true">
        <source media="(max-aspect-ratio: 9/10)" srcSet={file('first_tall.webp')} />
        <source media="(max-aspect-ratio: 16/9)" srcSet={file('first_desk.webp')} />
        <img src={file('first_wide.webp')} alt="" fetchPriority="high" />
      </picture>
      <InlineScript html={EARLY} />
    </>
  )
}
