import { Contact, Night, Shelf, Split, Table, Top, products } from '@/components/Sections'

export const metadata = {
  title: 'KISA certification | ETUNNEL',
  description: "Finger vein and facial recognition certified by the Korea Internet & Security Agency.",
}

export default function Page() {
  return (
    <>
      <Top title="Tested by the Korea Internet & Security Agency" text="Our finger vein and facial recognition are KISA certified." photo="kisa" />
      <Split title="Why it matters to you" photo="shield" items={[
        ["Public procurement","The certification is required to integrate with government procurement and e-Government systems."],
        ["Legal compliance","It shows that the technology complies with the Electronic Signature Act and the Personal Information Protection Act."],
        ["Independent proof","KISA runs rigorous, systematic tests of biometric technologies in Korea."],
      ]} />
      <Night title="What KISA tests">
        <Table rows={[
        ["True acceptance rate","How often the system correctly recognizes the legitimate user."],
        ["False acceptance rate","How often the system takes someone else for the user."],
        ["Tampering resistance","The ability to detect photos, videos and replicas."],
        ["User convenience","Easy to use by anyone in various environments."],
        ["Recognition speed","Real-time response and fast processing."],
      ]} />
      </Night>
      <Shelf title="Products with certified recognition" list={products('st-100v', 'pl-101v', 'sw-100v', 'cw-100v', 'iv-100m')} />
      <Contact />
    </>
  )
}
