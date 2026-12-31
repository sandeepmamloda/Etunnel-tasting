import { Contact, Night, Points, Split, Top } from '@/components/Sections'

export const metadata = {
  title: 'CQFramework | ETUNNEL',
  description: "Connects web pages with native libraries and programs, without ActiveX.",
}

export default function Page() {
  return (
    <>
      <Top title="Let the browser talk to the PC, without ActiveX" text="A framework that connects web pages with native libraries and programs." photo="cqf" />
      <Night title="How it connects">
        <Points items={[
        ["Web page","Calls the JavaScript API."],
        ["CQFrameworkSVC","Runs on the PC and answers over localhost."],
        ["Your program","A DLL, JAR or EXE, a USB drive or a security token."],
      ]} />
      </Night>
      <Split title="Open to every browser" photo="pki" items={[
        ["Browsers","Chrome, MS Edge and Whale, through localhost."],
        ["HTTP and HTTPS","HTTPS with an SSL certificate where security is needed."],
        ["Encryption","SEED and AES, SHA 128/256/384, and RSA in the JAR format."],
      ]} />
      <Night title="Made for developers">
        <Points items={[
        ["Start and check","The API checks if the service is running and can launch it."],
        ["Cross-origin requests","Handles CORS between your website and localhost."],
        ["Two formats","Available as EXE and JAR."],
      ]} />
      </Night>
      <Contact />
    </>
  )
}
