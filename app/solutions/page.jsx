import { Contact, Photos, Top } from '@/components/Sections'
import { BIOMETRIC, PKI } from '@/lib/solutions'

export const metadata = {
  title: 'Solutions | ETUNNEL',
  description: "Biometric and PKI solutions: devices, software and servers that work together.",
}

export default function Page() {
  return (
    <>
      <Top title="Complete systems, built around the person" text="Devices, software and servers that work together." photo="bio" />
      <Photos title="Biometric solutions" items={BIOMETRIC} />
      <Photos title="PKI solutions" items={PKI} />
      <Contact />
    </>
  )
}
