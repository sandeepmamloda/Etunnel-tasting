import { Button } from '@/components/Button'
import { Hall } from '@/components/Hall'
import { Scene } from '@/components/Scene'
import { Contact, Photos, Shelf, Split, Still, Ways } from '@/components/Sections'
import { Panel, Story } from '@/components/Story'
import { productUrl } from '@/lib/links'
import { PRODUCTS } from '@/lib/products'
import { BIOMETRIC } from '@/lib/solutions'

export const metadata = {
  title: 'Biometric products | ETUNNEL',
  description: 'Finger vein, fingerprint and multimodal authentication devices and solutions from ETUNNEL.',
}

const STEPS = [['start', 'Welcome'], ...PRODUCTS.map((p) => [p.slug, p.name.replace('ETUNNEL-', '')])]

export default function Page() {
  return (
    <>
      <Hall />
      <Scene product="" />
      <Story length={PRODUCTS.length * 130} steps={STEPS}>
        <Panel at={0} id="start">
          <h1>A Passwordless World, Security Unique Only to You</h1>
          <p>Eight products. Scroll to see each of them up close.</p>
          <Button solid href="/products/">Explore Products</Button>
        </Panel>
        {PRODUCTS.map((p, i) => (
          <Panel key={p.slug} at={(i + 1) / PRODUCTS.length} id={p.slug}>
            <h2>{p.name}</h2>
            <p>{p.short}</p>
            <Button solid href={productUrl(p.slug)}>See how it works</Button>
          </Panel>
        ))}
      </Story>
      <Ways />
      <Shelf id="products" title="All products" list={PRODUCTS} />
      <Still photo="scene-scan" title="The lights go down, and your finger is the key" text="Finger veins lie under the skin. A sensor reads them with near-infrared light.">
        <Button href="/technology/finger-vein/">Finger vein technology</Button>
      </Still>
      <Split
        title="Safer than a fingerprint, with nothing to remember"
        photo="finger"
        items={[
          ['No trace to copy', 'The pattern sits inside the finger. Nothing is left on the sensor.'],
          ['Only a living finger', 'The system checks that blood is flowing.'],
          ['Works in daily life', 'Humidity, dust, small cuts, sweat and oil have little effect.'],
        ]}
      />
      <Photos title="Complete solutions" items={BIOMETRIC} />
      <Contact />
    </>
  )
}
