import { notFound } from 'next/navigation'
import { Button } from '@/components/Button'
import { Scene } from '@/components/Scene'
import { NextProduct, Night, Shelf, Split, Table } from '@/components/Sections'
import { Panel, Story } from '@/components/Story'
import { INQUIRY } from '@/lib/links'
import { PRODUCTS } from '@/lib/products'

export const dynamicParams = false // only the products we have
export const generateStaticParams = () => PRODUCTS.map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }) {
  const { slug } = await params
  const p = PRODUCTS.find((x) => x.slug === slug)
  return p ? { title: `${p.name}: ${p.kind} authentication`, description: p.lead } : {}
}

export default async function ProductPage({ params }) {
  const { slug } = await params
  const i = PRODUCTS.findIndex((x) => x.slug === slug)
  if (i < 0) notFound()
  const p = PRODUCTS[i]
  const steps = [['start', p.name.replace('ETUNNEL-', '')], ...p.panels.map((s, n) => [`step-${n + 1}`, s.title]), ['end', p.end.title]]
  return (
    <>
      <Scene key={slug} product={slug} />
      <Story length={700} steps={steps}>
        <Panel at={0} id="start">
          <h1>{p.name}</h1>
          <p>{p.lead}</p>
        </Panel>
        {p.panels.map((s, n) => (
          <Panel key={s.at} at={s.at} id={`step-${n + 1}`}>
            <h2>{s.title.replace('-', '\u2060-\u2060')}</h2>
            <p>{s.text}</p>
          </Panel>
        ))}
        <Panel at={1} id="end">
          <h2>{p.end.title}</h2>
          {p.end.note && <p>{p.end.note}</p>}
          <Button solid href={INQUIRY}>Request a Demo</Button>
        </Panel>
      </Story>
      <Split tone="wall" title={<>What <span>{p.name}</span> is for</>} items={p.features.map((x) => [x.title, x.text])} product={slug} />
      <Night title="Product specifications">
        <Table rows={p.specs} />
      </Night>
      <NextProduct product={PRODUCTS[(i + 1) % PRODUCTS.length]} />
      <Shelf title="All other products" list={PRODUCTS.filter((x) => x !== p)} />
    </>
  )
}
