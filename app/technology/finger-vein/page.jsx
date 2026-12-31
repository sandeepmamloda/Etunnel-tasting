import { Panel, Story } from '@/components/Story'
import { Scene } from '@/components/Scene'
import { Contact, Night, Points, Split, Top } from '@/components/Sections'

export const metadata = {
  title: 'Finger vein technology | ETUNNEL',
  description: "How a sensor reads the vein pattern under the skin with near-infrared light.",
}

export default function Page() {
  return (
    <>
      <Top title="Your vein pattern is under the skin" text="A sensor reads it with near-infrared light. It cannot be seen or left behind like a fingerprint." photo="vein" />
      <Scene product="st-100v" later />
      <Story length={210} from={0.55} to={0.8}>
        <Panel at={0.32}>
          <h2>A picture made with light</h2>
          <p>Hemoglobin in the blood absorbs near-infrared light, so veins appear dark. The picture is turned into biometric data and stored in an encrypted format.</p>
        </Panel>
        <Panel at={1}>
          <h2>Compared in less than a second</h2>
          <p>The new pattern is compared with the registered one. It can be combined with passwords and RFID.</p>
        </Panel>
      </Story>
      <Split title="Hard to copy, easy to use" photo="hand" items={[
        ["Uniqueness","Finger vein patterns are unique to each individual, even among identical twins."],
        ["Hard to forge","The pattern comes from blood vessels under the skin, so it is difficult to replicate from outside."],
        ["Living finger only","The system verifies that blood is flowing, which stops artificial models."],
      ]} />
      <Night title="Made for every day">
        <Points items={[
        ["Weather and work","Humidity, temperature, dust, cuts, sweat and oil have little effect."],
        ["Lasting accuracy","Veins do not wear off like a fingerprint, so accuracy is kept over the years."],
        ["Fast","The process is completed within one second."],
      ]} />
      </Night>
      <Contact />
    </>
  )
}
