import { Contact, Shelf, Split, Top, products } from '@/components/Sections'
import { Button } from '@/components/Button'
import { productUrl } from '@/lib/links'

export const metadata = {
  title: 'Products | ETUNNEL',
  description: "Finger vein, fingerprint and multimodal authentication devices.",
}

export default function Page() {
  return (
    <>
      <Top title="Eight devices, one idea: you are the key" text="Finger vein, fingerprint and multimodal devices." photo="face" />
      <Shelf title="Finger vein" list={products('st-100v', 'pl-101v', 'sw-100v', 'cw-100v')} />
      <Shelf title="Fingerprint" list={products('sc-100p', 'cc-100', 'cr-100')} />
      <Split title="Made to be carried" photo="card" items={[
        ["One card","A smart ID card that checks your fingerprint by itself."],
        ["No battery in the card","It is used like an RFID card, so there is nothing to charge."],
      ]} />
      <Split flip title={<>Multimodal: <span>ETUNNEL-IV-100M</span></>} product="iv-100m" items={[
        ["Card","Reads the ID card on both sides."],
        ["Face","Compares the photo on the card with the person."],
        ["Fingerprint","Compares the finger with the one on record."],
      ]}>
        <Button solid href={productUrl('iv-100m')}>See how it works</Button>
      </Split>
      <Contact />
    </>
  )
}
