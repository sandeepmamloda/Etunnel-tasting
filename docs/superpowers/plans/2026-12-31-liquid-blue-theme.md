# Liquid blue theme: implementation plan

**Goal:** the light-blue premium theme with a liquid header, with every existing animation and 3D scene left alone.

**Spec:** `docs/superpowers/specs/2026-12-31-liquid-blue-theme-design.md` (its "Must not change" list applies to every task)

**Execution:** in this session, by the user's go-ahead. Not a git repository, so a backup of the source replaces commits.

## Review focus
- Navy words over the dark 3D hall: header and story panels must stay readable.
- Browsers without SVG backdrop filters (Safari, Firefox): the header must still look like water and be readable.
- The phone menu opens over the full window, also on pages where the header sits over a scene.
- Long product names and titles inside the story panel on a phone.
- Reduced motion: the header's highlight stands still.

## Tasks
- [x] 1. Palette, base type colours, button: `app/globals.css`, `Button.module.css`
- [x] 2. Liquid header and menus: `Header.jsx`, `Header.module.css`, `Water.jsx`, `Water.module.css`
- [x] 3. Story words on light panels: `Story.module.css` (colours, size of the words only)
- [x] 4. Sections, carousel, photo wall, form, footer: their `.module.css`, and the fill colour in `Curve.jsx`
- [x] 5. Homepage strip of four ways to identify: `Sections.jsx`, `Sections.module.css`, `app/page.jsx`
- [x] 6. Check: build, motion rules compared with the backup, screenshots on desktop and phone, contrast
