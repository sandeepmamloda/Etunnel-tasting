# ETUNNEL light-blue theme: short design

Approved in conversation on 2026-12-31, with the user's three corrections below.

## Intent
Make the site look premium and 3D in the user's light-blue palette. The concept, pages, texts and animations stay.

## The user's corrections (these win over everything else)
1. The header is **liquid, not glass**: it should read as a body of clear water with refraction, a wet moving highlight and soft uneven edges, not a flat frosted panel.
2. **Leave the animations as they are for now.** This includes the 3D hall: its colours, camera, light and models do not change.
3. The reference image is **only an idea**. Do not rebuild it as it is.

## Must not change
- Anything in `lib/scene/`, `public/`, `components/Scene.jsx`, `Hall.jsx`, `Depth.jsx`, `Rail.jsx`.
- Every `@keyframes`, `animation*`, `transition` of a moving part, `transform`, `perspective`, scroll length and timeline in the CSS.
- The motion code in `Curve.jsx` and `Showcase.jsx`. Only the placeholder fill colour in `Curve.jsx` may change.
- Menu items, routes and existing texts.

## Palette
Background #B9E4FF, light blue #D5F0FF, glass blue #C6E8FF, deep blue #0863E8, primary button #0866F5, heading #071A3D,
body #173451, white #FFFFFF, glass border #EAF8FF, glass highlight #FFFFFF, glass shadow #6DB9ED, cyan glow #00C8FF, success #35E6B5.
Success green is for marks and borders only: as text on light blue it cannot be read.

## Design
- **Header:** floating liquid capsule, navy logo and links, blue inquiry button, on every page. Over the 3D hall it stays readable without the old dark shade. Submenus and the phone menu follow the palette.
- **3D stories:** the scene is untouched. The story's words sit on light-blue panels so that they read over both the dark hall and the light scenes. The panels must not cover the product.
- **Other sections:** tunnel, niches, carousel, photo wall, tables, next product, contact, form and footer get the palette, with depth from highlights and blue shadows. Product accent lights stay, on a light base.
- **Homepage:** one strip after the tour with fingerprint, face recognition, RFID / smart card and access control. The image's three cards are left out: the carousel and the photo wall already do that work.
- Not added, as nothing stands behind them: Industries, search, account, Watch Demo.

## Approaches
- **Palette and surfaces in the existing CSS Modules (picked):** motion stays where it is and every page changes together.
- Rebuild the pages after the image: ruled out by correction 3.
- Recolour the 3D hall too: ruled out by correction 2; can be a later step.

## Done when
- `npm run build` passes, and the homepage, a product, a solution, a technology page, the inquiry form and the phone menu are checked in screenshots, on desktop and phone.
- Text contrast is at least 4.5:1, keyboard focus is visible, reduced motion is respected.
- A comparison with the backup shows no change in the files and motion rules listed above.
