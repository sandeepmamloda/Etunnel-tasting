import { Films } from '@/components/Films'
import { Flight } from '@/components/Flight'
import { Doors, Reasons, Vision } from '@/components/Home'
import { Contact } from '@/components/Sections'

export const metadata = {
  title: 'ETUNNEL | Tunnel of Biometric Security Technology',
  description: 'A partner that safely protects the present and future of you and your family.',
}

export default function Home() {
  return (
    <>
      <Flight />
      <Doors />
      <Vision />
      <Reasons />
      <Films />
      <Contact />
    </>
  )
}
