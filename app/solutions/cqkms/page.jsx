import { Contact, Night, Points, Split, Top } from '@/components/Sections'

export const metadata = {
  title: 'CQKMS | ETUNNEL',
  description: "A key management system for PKI-based digital signatures and encryption.",
}

export default function Page() {
  return (
    <>
      <Top title="Keep encryption keys where nobody can misuse them" text="A key management system for PKI-based digital signatures and encryption." photo="cqkms" />
      <Night title="How a key is kept">
        <Points items={[
        ["Client SDK","Lets your application hand over or request a private key."],
        ["Master server","Processes each request to store or return a key."],
        ["Slave server","Stores split parts of the key and returns them after approval."],
      ]} />
      </Night>
      <Split flip title="Nothing leaves without approval" photo="keyui" items={[
        ["Key escrow","Stores private keys that need the highest level of security."],
        ["Approved retrieval","Only authorized users get a key back, with administrator approval if you want it."],
        ["Encrypted transfer","Data between client and master server is encrypted with RSA 2048-bit, and SSL is used as well."],
      ]} />
      <Night title="For administrators">
        <Points items={[
        ["Key overview","See when a key was stored, by whom, and for which certificate."],
        ["Manual or automatic","Requests can be approved by a person or by rule."],
        ["Email notices","You are told about each request, and the requester about the decision."],
      ]} />
      </Night>
      <Contact />
    </>
  )
}
