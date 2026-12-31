import { Panel, Story } from '@/components/Story'
import { Scene } from '@/components/Scene'
import { Contact, Split, Top } from '@/components/Sections'

export const metadata = {
  title: 'Identity verification | ETUNNEL',
  description: "Compares the biometric data on the ID card with the person who holds it.",
}

export default function Page() {
  return (
    <>
      <Top title="Is this really the person on the card?" text="Compares the biometric data on the ID card with the person who stands in front of it." photo="kiosk" />
      <Scene product="iv-100m" later />
      <Story length={360} from={0.17} to={0.65}>
        <Panel at={0}>
          <h2>First, the ID card</h2>
          <p>Both sides are scanned in under 3 seconds, at 300 DPI.</p>
        </Panel>
        <Panel at={0.604}>
          <h2>Then, the face</h2>
          <p>1:1 matching in under 0.8 seconds.</p>
        </Panel>
        <Panel at={1}>
          <h2>Then, the fingerprint</h2>
          <p>1:1 matching in under 1.5 seconds.</p>
        </Panel>
      </Story>
      <Split title="What a look at the card misses" photo="itu" items={[
        ["A stolen card","Staff may not notice another person because of a similar face."],
        ["A forged card","Visual inspection alone has limits in finding tampering."],
        ["Data that is never checked","Fingerprints are stored on many ID cards, but rarely verified on site."],
      ]} />
      <Contact />
    </>
  )
}
