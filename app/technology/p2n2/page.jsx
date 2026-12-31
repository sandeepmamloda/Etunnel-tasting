import { Contact, Night, Points, Split, Top } from '@/components/Sections'

export const metadata = {
  title: 'P2N2 AI engine | ETUNNEL',
  description: "One engine for face, fingerprint, finger vein, iris and palm vein.",
}

export default function Page() {
  return (
    <>
      <Top title="One engine for every biometric" text="P2N2 processes face, fingerprint, finger vein, iris and palm vein in a single module." photo="chip" />
      <Night title="Five inputs, one answer">
        <Points items={[
        ["Capture","Face, fingerprint, finger vein, iris or palm vein."],
        ["P2N2 engine","One neural network algorithm, developed in-house by ETUNNEL."],
        ["Result","The person is confirmed, or not."],
      ]} />
      </Night>
      <Split flip title="Why one engine is better" photo="engine" items={[
        ["Less training time","Training takes less than half the time of traditional neural networks."],
        ["Faster processing","Biometric data is processed more than twice as fast as with existing technologies."],
        ["Higher accuracy","The integrated PIP controller improves recognition accuracy."],
      ]} />
      <Contact />
    </>
  )
}
