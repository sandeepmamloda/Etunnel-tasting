import { Contact, Night, Split, Table, Top } from '@/components/Sections'
import { DOWNLOADS, VIDEOS } from '@/lib/news'

export const metadata = {
  title: 'News and media | ETUNNEL',
  description: "Films, news and documents from ETUNNEL.",
}

export default function Page() {
  return (
    <>
      <Top title="News, films and documents" text="See what we are working on, and download our brochures." photo="media" />
      <Night title="Videos">
        <Table rows={VIDEOS.map(([date, name, href]) => [date, <a key={href} href={href}>{name}</a>])} />
      </Night>
      <Split title="Downloads" photo="papers">
        <Table rows={DOWNLOADS.map(([name, size, href]) => [<a key={href} href={href}>{name}</a>, size])} />
      </Split>
      <Contact />
    </>
  )
}
