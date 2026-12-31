'use client'

/** A script that runs while the page is read, before anything is painted; React leaves it alone afterwards */
export function InlineScript({ html }) {
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
}
