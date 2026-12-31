import { Panel, Story } from '@/components/Story'
import { Scene } from '@/components/Scene'
import { Contact, Shelf, Split, Top, products } from '@/components/Sections'

export const metadata = {
  title: 'GKNOT wallet | ETUNNEL',
  description: "A crypto wallet that opens with a finger vein.",
}

export default function Page() {
  return (
    <>
      <Top title="A wallet with no words to lose" text="GKNOT creates your crypto wallet and approves each transfer with your finger vein." photo="gknot" />
      <Split title="How it protects your assets" product="cw-100v" items={[
        ["No recovery phrase","The wallet is created without a mnemonic. The finger vein is the way in."],
        ["Every transfer is checked","Finger vein authentication is required before a transfer, even if the wallet is stolen."],
        ["One app for both","Works with the ETUNNEL hardware wallet, with backup and restore."],
      ]} />
      <Split title="One app on your phone" photo="wallet" items={[
        ["Hardware wallet","Connect ETUNNEL-CW-100V and approve with your finger."],
        ["Software wallet","Use ETUNNEL-SW-100V to open the wallet on your phone."],
      ]} />
      <Scene product="cw-100v" later />
      <Story length={150} from={0.8} to={1}>
        <Panel at={1}>
          <h2>Your digital assets, protected</h2>
          <p>Your finger vein pattern gives secure access to the hardware wallet.</p>
        </Panel>
      </Story>
      <Shelf title="What works with it" list={products('sw-100v', 'cw-100v')} />
      <Contact />
    </>
  )
}
