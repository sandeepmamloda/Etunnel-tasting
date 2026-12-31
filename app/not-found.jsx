import { Button } from '@/components/Button'
import { Still } from '@/components/Sections'

export const metadata = { title: 'Page not found | ETUNNEL' }

export default function NotFound() {
  return (
    <Still first photo="scene-hall" title="Page not found" text="This address does not exist. All eight products are on the Biometric page.">
      <Button solid href="/biometric/#products">See all products</Button>
    </Still>
  )
}
