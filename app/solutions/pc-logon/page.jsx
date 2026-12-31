import { Panel, Story } from '@/components/Story'
import { Scene } from '@/components/Scene'
import { Contact, Night, Split, Table, Top } from '@/components/Sections'

export const metadata = {
  title: 'PC logon | ETUNNEL',
  description: "Fast and secure Windows logon with a finger, without a password.",
}

export default function Page() {
  return (
    <>
      <Top title="Your finger unlocks Windows" text="Fast and secure logon without a password." photo="sensor" />
      <Split title="What passwords cost you" photo="desk" items={[
        ["They are forgotten","Input mistakes and reset requests cost working time."],
        ["They leak","Keylogging and phishing expose them, and then anyone can log on."],
        ["They are shared","A password cannot tell who is really at the PC."],
      ]} />
      <Night title="How the logon runs">
        <Table rows={[
        ["Lock screen","The credential provider starts the PC logon program."],
        ["Finger scan","ETUNNEL-PL-101V reads the finger vein pattern."],
        ["Comparison","The pattern is compared with the registered data."],
        ["Windows","Logon is allowed, or blocked with a message."],
      ]} />
      </Night>
      <Split flip title="One touch, and you are in" photo="finger" items={[
        ["Nothing to type","The finger replaces the Windows password."],
        ["Nothing to share","Your finger cannot be passed on to a colleague."],
      ]} />
      <Scene product="pl-101v" later />
      <Story length={150} from={0.8} to={1}>
        <Panel at={1}>
          <h2>Logged on. No password.</h2>
          <p>Authentication in less than 1 second. Based on local, max 2 fingers, 5 users.</p>
        </Panel>
      </Story>
      <Night title="What is in the solution">
        <Table rows={[
        ["ETUNNEL-PL-101V","Identity verification through finger vein recognition"],
        ["Credential provider DLL","Integrated with the Windows lock screen to handle user authentication"],
        ["Administrator program","Registers, changes and deletes finger vein data"],
        ["PC logon program","Sends the authentication result to the PC"],
      ]} />
      </Night>
      <Contact />
    </>
  )
}
