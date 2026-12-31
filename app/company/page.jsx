import { Contact, Night, Split, Table, Top } from '@/components/Sections'
import { Button } from '@/components/Button'

export const metadata = {
  title: 'Company | ETUNNEL',
  description: "Biometric security from Seoul, with branches in the U.S., India and Singapore.",
}

export default function Page() {
  return (
    <>
      <Top title="ETUNNEL builds a safer world" text="Biometric security from Seoul, with branches in the U.S., India and Singapore." photo="company" />
      <Split title="A world without passwords" photo="ces" items={[
        ["What we believe","Security should belong only to you."],
        ["Patents","Filed for finger vein authentication in the US, Japan, Europe and South Korea."],
        ["In use","At the Ministry of Defense, government offices and companies."],
      ]}>
        <Button href="/company/history/">Our history</Button>
      </Split>
      <Night title="Where to find us">
        <Table
          rows={[
            ['Head office', 'A-1606~1608, 201, Songpa-daero, Songpa-gu, Seoul, 05854, Republic of Korea'],
            ['CEO', 'Youngkug Kim'],
            ['Telephone', <a key="t" href="tel:+8218991959">+82 1899 1959</a>],
            ['Fax', '+82 2 6281 8777'],
            ['Customer support', <a key="c" href="tel:+8216681873">+82 1668 1873</a>],
            ['Business', <a key="b" href="mailto:business@etunnel.net">business@etunnel.net</a>],
            ['Sales', <a key="s" href="mailto:sales@etunnel.net">sales@etunnel.net</a>],
          ]}
        />
      </Night>
      <Contact />
    </>
  )
}
