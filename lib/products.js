// All page text, taken from Etunnel's product pages.

const VEIN_PANELS = (first) => [
  first,
  {
    at: 0.44,
    title: 'Near-Infrared Light Transmission',
    text: 'Hemoglobin in the blood absorbs near-infrared light, allowing the detection of finger vein positions.',
  },
  { at: 0.63, title: 'Finger Vein Pattern Image Generation', text: 'Specialized sensors capture and convert finger vein patterns into images.' },
  {
    at: 0.8,
    title: 'Data Comparison and Authentication',
    text: 'The newly captured pattern is compared against the pre-registered pattern data to determine a match.',
  },
]
const SPEED = 'Based on local, max 2 fingers, 5 users.'
const VEIN_SPECS = (o) => [
  ['C-MOS sensor', o.sensor ?? 'SD, gray scale, 3.0 × 3.0 µm, global shutter'],
  ['Main chip', 'ARM Cortex-H7'],
  ['Interface', o.io],
  ['Operating system', `Embedded system (Free RTOS, bare metal). Recommended: ${o.os}`],
  ['Authentication speed', 'Less than 1 second (based on local, max 2 fingers, 5 users)'],
  ['Operating temperature / humidity', '-20 °C to 85 °C / up to 90%'],
  ['Authentication method', o.method],
  ['Dimensions', o.size],
  ['Weight', o.weight],
]
const SMALL = '33 (W) × 65 (L) × 52 (H) mm'
const LOCAL = '1:1 local (stand-alone) / up to 1,000 users registered'

export const PRODUCTS = [
  {
    slug: 'st-100v',
    name: 'ETUNNEL-ST-100V',
    kind: 'Finger Vein',
    lead: 'An embedded finger vein recognition module optimized for authentication devices. Compact, powerful, and built for seamless integration.',
    short: 'Finger vein recognition for hardware wallets, software wallets and login.',
    panels: VEIN_PANELS({
      at: 0.19,
      title: 'Contactless and hygienic',
      text: 'Recognizes the unique finger vein patterns of individuals. It operates in a contactless manner, ensuring hygiene.',
    }),
    end: { title: 'Authentication in less than 1 second', note: SPEED },
    features: [
      {
        title: 'Purpose',
        text: 'Recognizes the unique finger vein patterns of individuals with high security and accuracy. It is the foundation for passwordless, contact-free identity verification.',
      },
      { title: 'Reliability', text: 'Integrated with a server-based system, it provides a stable and fast authentication environment.' },
      {
        title: 'Future scalability',
        text: 'Contactless operation ensures hygiene. It can be applied in finance, security, access control and electronic payments.',
      },
    ],
    specs: VEIN_SPECS({
      sensor: 'PAG7820LT (SD, gray scale, 3.0 × 3.0 µm, global shutter)',
      io: 'Bluetooth / HID',
      os: 'Windows 10/11',
      method: LOCAL,
      size: SMALL,
      weight: '45 g',
    }),
  },
  {
    slug: 'pl-101v',
    name: 'ETUNNEL-PL-101V',
    kind: 'Finger Vein',
    lead: 'An embedded finger vein authentication module optimized for PC logon.',
    short: 'Log on to your PC with a finger. No password required.',
    panels: VEIN_PANELS({
      at: 0.19,
      title: 'It sits in its cradle, next to your PC',
      text: 'Connects over USB 2.0. The base model weighs 45 g, the cradle 15 g.',
    }),
    end: { title: 'Logged on. No password.', note: `Authentication in less than 1 second. ${SPEED}` },
    features: [
      { title: 'Purpose', text: 'Uses the unique finger vein patterns of individuals for passwordless login across enterprise environments.' },
      { title: 'Reliability', text: 'Integrated with a server-based system, it provides a stable and fast authentication environment.' },
      {
        title: 'Future scalability',
        text: 'Contactless operation ensures hygiene. It can be applied in finance, security, access control and electronic payments.',
      },
    ],
    specs: VEIN_SPECS({ io: 'USB 2.0 / HID', os: 'Windows 10/11', method: LOCAL, size: SMALL, weight: '60 g (base model 45 g + cradle 15 g)' }),
  },
  {
    slug: 'sw-100v',
    name: 'ETUNNEL-SW-100V',
    kind: 'Finger Vein',
    lead: 'An embedded finger vein authentication module optimized for managing mobile software wallets. Wireless, portable, and built for digital asset security.',
    short: 'Opens your software wallet with a finger. Wireless and portable.',
    panels: VEIN_PANELS({
      at: 0.19,
      title: 'The wireless pack snaps on',
      text: 'A 550 mAh lithium battery, fully charged within 2 hours, gives more than 60 authentications.',
    }),
    end: { title: 'Your software wallet opens', note: `Authentication in less than 1 second. ${SPEED}` },
    features: [
      {
        title: 'Purpose',
        text: 'Recognizes your finger vein pattern to support secure access to software wallets. It serves as a physical key to your digital assets.',
      },
      { title: 'Reliability', text: 'Unique vein information protects personal keys and assets. The wireless design enables authentication anywhere.' },
      { title: 'Future scalability', text: 'Hygienic, contactless use for financial services and digital asset management on mobile.' },
    ],
    specs: [
      ...VEIN_SPECS({ io: 'Bluetooth', os: 'Android / iOS (app)', method: LOCAL, size: SMALL, weight: '70 g (base model 45 g + wireless pack 25 g)' }),
      ['Battery', 'Lithium, 550 mAh. Full charge within 2 hours'],
      ['Authentications per charge', 'More than 60'],
    ],
  },
  {
    slug: 'cw-100v',
    name: 'ETUNNEL-CW-100V',
    kind: 'Finger Vein',
    lead: 'An embedded finger vein authentication module optimized for digital asset management.',
    short: 'A hardware wallet that only your finger can open.',
    panels: VEIN_PANELS({
      at: 0.19,
      title: 'A hardware wallet with one key: you',
      text: 'Your finger vein pattern gives secure access and authentication for the hardware wallet.',
    }),
    end: { title: 'Your digital assets, protected', note: `Authentication in less than 1 second. ${SPEED}` },
    features: [
      { title: 'Purpose', text: 'Recognizes your finger vein pattern to provide secure access and authentication for hardware wallets.' },
      { title: 'Reliability', text: 'Unique vein information protects personal keys and digital assets from external threats.' },
      { title: 'Future scalability', text: 'Hygienic, contactless use for financial and blockchain-based services.' },
    ],
    specs: [
      ...VEIN_SPECS({ io: 'Bluetooth', os: 'Android / iOS (app)', method: '1:1 local (stand-alone)', size: '67 (W) × 40 (L) × 65.3 (H) mm', weight: '70 g' }),
      ['Battery', 'Lithium, 550 mAh. Full charge within 2 hours'],
      ['Authentications per charge', 'More than 50'],
    ],
  },
  {
    slug: 'sc-100p',
    name: 'ETUNNEL-SC-100P',
    kind: 'Fingerprint',
    lead: 'A smart authentication card with fingerprint recognition for identity verification and security.',
    short: 'A smart ID card that checks your fingerprint by itself.',
    panels: [
      { at: 0.18, title: 'No battery in the card', text: 'It harvests its energy from the RFID field of the reader.' },
      { at: 0.46, title: 'One finger on the sensor', text: 'Simple and accurate authentication using only the fingerprint, without a password.' },
      { at: 0.63, title: 'Your fingerprint stays on the card', text: 'The registered fingerprint is stored safely on the card itself.' },
      {
        at: 0.81,
        title: 'Green means yes',
        text: 'When the registered fingerprint matches, the green LED lights up and access is granted. When it does not, the red LED lights up and access is denied.',
      },
    ],
    end: { title: 'Access granted', note: 'For finance, access control and electronic payments.' },
    features: [
      { title: 'Purpose', text: 'Stores fingerprint information safely on the card and verifies identity through fingerprint recognition.' },
      { title: 'Reliability', text: 'Authentication with only the fingerprint, no password, while preventing tampering and theft.' },
      { title: 'Future scalability', text: 'Can be applied in finance, access control and electronic payments.' },
    ],
    specs: [
      ['Power source', 'Energy harvesting from the RFID field'],
      ['Cycle life', 'RF IC read/write 100,000 times'],
      ['Card format', 'ISO 7816-1, type ID-1'],
      ['Dimensions', '85.6 (W) × 54 (H) × 0.74 ± 0.04 mm'],
      ['Sensing area', '4 × 4 mm, 56 × 56 pixels'],
      ['Sensor pixel size', '70 × 70 µm'],
      ['Resolution', '363 DPI, 14-bit gray scale'],
      ['FRR / FAR', '2% / 0.01%'],
      ['ESD', '± 8 kV (contact mode)'],
      ['Operating temperature', '0 °C to 45 °C'],
      ['Contactless RFID chips', 'HID iClass, i-code SLI, Tag-it, Mifare Classic, DesFire EV1, FeliCa'],
    ],
  },
  {
    slug: 'cc-100',
    name: 'ETUNNEL-CC-100',
    kind: 'Fingerprint',
    lead: 'A case that powers the Fingerprint Smart ID Card, for identity verification and security.',
    short: 'The case that carries and powers your fingerprint ID card.',
    panels: [
      { at: 0.18, title: 'Your card slides in', text: 'A dedicated case for the Fingerprint Smart ID Card.' },
      { at: 0.38, title: 'The case brings the power', text: 'A CR2016 battery supplies the card, so fingerprint recognition works anywhere.' },
      { at: 0.57, title: 'Verify without a password', text: 'The sensor stays open at the back. Place your finger, and that is all.' },
      { at: 0.8, title: 'Checked against the card', text: 'Your fingerprint is stored on the card, for high security.' },
    ],
    end: { title: 'Ready to wear', note: 'Compatible with existing smart card readers. The color can be customized.' },
    features: [
      { title: 'Purpose', text: 'Supplies power to the Fingerprint Smart ID Card, ensuring the smooth operation of fingerprint recognition.' },
      { title: 'Reliability', text: 'Easy to carry and use, for reliable fingerprint authentication anytime and anywhere.' },
      { title: 'Future scalability', text: 'Use it with the Fingerprint Smart ID Card for a safer and more convenient authentication system.' },
    ],
    specs: [
      ['Material', 'Polycarbonate + ABS'],
      ['Dimensions', '105 (W) × 63 (H) × 10 (T) mm'],
      ['Battery', 'CR2016'],
      ['Color', 'Customizable'],
      ['Compatibility', 'Works with existing smart card readers, reducing infrastructure costs'],
    ],
  },
  {
    slug: 'cr-100',
    name: 'ETUNNEL-CR-100',
    kind: 'Fingerprint',
    lead: 'Fingerprint registration device and software. Register fingerprints for the Fingerprint Smart ID Card conveniently and quickly.',
    short: 'Registers your fingerprint on your smart ID card.',
    panels: [
      { at: 0.18, title: 'Insert the card', text: 'The terminal holds the fingerprint ID card and leaves its sensor free.' },
      { at: 0.46, title: 'Place your finger', text: 'The device captures an accurate image of your fingerprint.' },
      { at: 0.63, title: 'See it on screen', text: 'The software shows the registration as it happens.' },
      { at: 0.79, title: 'Stored in the card', text: 'The fingerprint is encrypted and kept in the secure area of the card, preventing external leakage.' },
    ],
    end: { title: 'Registered and ready to use' },
    features: [
      { title: 'Purpose', text: 'Securely registers the user’s fingerprint on the Fingerprint Smart ID Card.' },
      { title: 'Reliability', text: 'Captures accurate fingerprint images and stores them in the secure area of the card.' },
      { title: 'Future scalability', text: 'A reliable base for fingerprint authentication in finance, access control and electronic payments.' },
    ],
    specs: [
      ['Registration terminal', 'Insert the fingerprint ID card and register by touching the sensor'],
      ['Storage', 'Fingerprint data is encrypted and stored directly on the card'],
      ['Works with', 'Fingerprint Smart ID Card'],
    ],
  },
  {
    slug: 'iv-100m',
    name: 'ETUNNEL-IV-100M',
    kind: 'Multimodal',
    lead: 'A high-performance identity authentication device that verifies real users by matching ID cards with biometric information.',
    short: 'Matches your ID card with your face and fingerprint.',
    panels: [
      { at: 0.17, title: 'First, the ID card', text: 'Both sides are scanned in under 3 seconds, at 300 DPI.' },
      { at: 0.46, title: 'Then, the face', text: 'AI-based facial recognition matches in under 0.8 seconds.' },
      { at: 0.65, title: 'Then, the fingerprint', text: 'A high-performance sensor matches in under 1.5 seconds.' },
      { at: 0.82, title: 'All three must agree', text: 'This prevents forged identification cards and proxy authentication.' },
    ],
    end: { title: 'Identity verified', note: 'For finance, public institutions and access control.' },
    features: [
      { title: 'Purpose', text: 'Verifies the real user by matching an ID card or passport with biometric information: face and fingerprint.' },
      { title: 'Reliability', text: 'AI-based facial recognition and high-performance fingerprint sensors prevent forged ID cards and proxy authentication.' },
      {
        title: 'Future scalability',
        text: 'Suited to places that require high-trust authentication, such as finance, public institutions and access control.',
      },
    ],
    specs: [
      ['Card size', 'ISO/IEC 7810 ID-1 (85.60 × 53.98 mm)'],
      ['Scanner', 'Double-sided CIS, under 3 s, 300 DPI, 24-bit color / 8-bit grayscale'],
      ['Face', '1:1 matching in under 0.8 s, KISA certified'],
      ['Fingerprint', '1:1 matching in under 1.5 s, KISA certification ongoing'],
      ['Display', '10.1” color LCD, 800 × 1280'],
      ['Processor', 'Broadcom BCM2712, 2.4 GHz quad-core 64-bit Arm Cortex-A76'],
      ['Memory', '8 GB RAM + 32 GB flash'],
      ['Power', '220 VAC 60 Hz, 12 V DC 3 A'],
      ['Dimensions', '204 (W) × 376 (H) × 214 (D) mm'],
    ],
  },
]
