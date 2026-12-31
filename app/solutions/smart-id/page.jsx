import { Panel, Story } from '@/components/Story'
import { Scene } from '@/components/Scene'
import { Contact, Night, Photos, Points, Shelf, Split, Top, products } from '@/components/Sections'

export const metadata = {
  title: 'Smart ID project | ETUNNEL',
  description: "A fingerprint smart ID card for access control, PC logon and electronic payments.",
}

export default function Page() {
  return (
    <>
      <Top title="One card, and only your finger wakes it" text="A fingerprint smart ID card for access control, PC logon and electronic payments." photo="gates" />
      <Night title="What is wrong with cards today">
        <Points items={[
        ["Cards are cloned","RFID data is easy to copy, and low-cost systems lack encryption."],
        ["Cards get lost","A lost or stolen card can be used at once by someone else."],
        ["Shared sensors","Many people touch the same reader, which is slow and unhygienic."],
      ]} />
      </Night>
      <Split title="What changes with a smart ID" photo="card" items={[
        ["Stays inside the card","Fingerprint data is stored and processed in the card and is never sent to external systems."],
        ["Useless to others","Only the person who registered the fingerprint can activate the card."],
        ["Used like an RFID card","No built-in battery is required, so there is nothing to charge."],
      ]} />
      <Photos title="One card through the day" items={[
        ["enrol","Register the fingerprint"],
        ["gate","Open the door"],
        ["desk","Log on to the PC"],
      ]} />
      <Scene product="sc-100p" later />
      <Story length={150} from={0.6} to={0.845}>
        <Panel at={1}>
          <h2>Green means yes</h2>
          <p>When the registered fingerprint matches, the green LED lights up and access is granted.</p>
        </Panel>
      </Story>
      <Shelf title="What you need" list={products('sc-100p', 'cc-100', 'cr-100')} />
      <Contact />
    </>
  )
}
