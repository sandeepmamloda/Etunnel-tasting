import { IBM_Plex_Mono, Space_Grotesk } from 'next/font/google'
import { Depth } from '@/components/Depth'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import './globals.css'

const sans = Space_Grotesk({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-sans' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: '500', variable: '--font-mono', preload: false })

export const metadata = {
  robots: { index: false }, // until launch
}
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
        <Depth />
      </body>
    </html>
  )
}
