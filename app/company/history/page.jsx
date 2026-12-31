import { Contact, Night, Table, Top } from '@/components/Sections'

export const metadata = {
  title: 'History | ETUNNEL',
  description: "What happened since ETUNNEL was founded in December 2021.",
}

export default function Page() {
  return (
    <>
      <Top title="From VEIN-X to the first finger vein hardware wallet" text="What happened since ETUNNEL was founded in December 2021." photo="since" />
      <Night big title="2025" product="products/cw-100v">
        <Table rows={[
        ["December","Agreement with RaonSecure on a biometric authentication platform"],
        ["July","Agreement with G-Knot for global market expansion"],
        ["January","CES Las Vegas: the first finger vein hardware wallet"],
      ]} />
      </Night>
      <Night big title="2024" product="products/st-100v">
        <Table rows={[
        ["October","JAPAN IT WEEK, Tokyo"],
        ["August","Selected as a supplier of smart cards for ITU employees. KISA certification for finger vein recognition"],
        ["June","Identity Week Europe, Amsterdam, and InfoSecurity Europe, London"],
        ["February","MWC, Barcelona"],
        ["January","Contract with GKNOT DMCC for global marketing and supply"],
      ]} />
      </Night>
      <Night big title="2023" product="products/iv-100m">
        <Table rows={[
        ["November","Disposable fingerprint self-enrollment device for payment cards"],
        ["September","KISA certification for facial recognition"],
        ["May","Development of the P2N2 AI engine begins"],
      ]} />
      </Night>
      <Night big title="2022 and 2021" product="photos/start">
        <Table rows={[
        ["December 2022","Grand Prize for R&D innovation, Korea Enterprise Awards"],
        ["November 2022","Grand Prize, 14th Seoul Success Awards"],
        ["October 2022","MOU with Busan. Blockchain Week in Busan"],
        ["December 2021","ETUNNEL Inc. is founded and launches VEIN-X"],
      ]} />
      </Night>
      <Contact />
    </>
  )
}
