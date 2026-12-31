import { PRODUCTS } from './products'

export const INQUIRY = '/inquiry/'
export const productUrl = (slug) => `/products/${slug}/`

/** The menu, the footer and the phone menu all come from this list */
export const MENU = [
  { name: 'Biometric', href: '/biometric/', items: [] },
  { name: 'Products', href: '/products/', items: PRODUCTS.map((p) => [p.name, productUrl(p.slug)]) },
  {
    name: 'Technology',
    href: '/technology/finger-vein/',
    items: [
      ['Finger vein', '/technology/finger-vein/'],
      ['P2N2 AI engine', '/technology/p2n2/'],
      ['KISA certification', '/technology/kisa/'],
    ],
  },
  {
    name: 'Solutions',
    href: '/solutions/',
    items: [
      ['Smart ID project', '/solutions/smart-id/'],
      ['PC logon', '/solutions/pc-logon/'],
      ['Identity verification', '/solutions/identity-verification/'],
      ['GKNOT wallet', '/solutions/gknot-wallet/'],
      ['CQKMS', '/solutions/cqkms/'],
      ['CQFramework', '/solutions/cqframework/'],
    ],
  },
  {
    name: 'Company',
    href: '/company/',
    items: [
      ['Overview', '/company/'],
      ['History', '/company/history/'],
      ['News and media', '/news/'],
      ['Customer inquiry', INQUIRY],
    ],
  },
  { name: 'News', href: '/news/', items: [] },
]
