# ETUNNEL website

The whole ETUNNEL website, made from the Figma design. Next.js (App Router), CSS Modules, three.js.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

| Path | What |
|---|---|
| `app/` | One folder per page |
| `components/Sections.jsx` | Building blocks of the ordinary pages: real photos and words |
| `components/Scene.jsx`, `Story.jsx`, `lib/scene/` | The 3D hall, the hand and the scan, taken from the project `3d-website`. `from` and `to` show a part of a product's tale |
| `components/Flight.jsx`, `lib/scene/lagoon.js`, `lib/scene/ice.js`, `lib/sound.js` | Opening of the homepage: the name on water, the arches, the products and the photo |
| `components/Home.jsx`, `Films.jsx` | The other sections of the homepage. The former homepage, the 3D hall, is `app/biometric/` |
| `lib/products.js`, `solutions.js`, `news.js`, `links.js` | Texts and links; the menu and the footer come from `links.js` |
| `tools/ice/` | Blender scripts that make `public/ice/`: `mesh.py` and `tex.py` first, then `bake.py` for each part (name, arch, bits, shore, land); `shore.py` makes the glacier banks of the ice storm version (commit 571bc8d); `scene.py` puts all together as a Blender file |
| `public/photos`, `public/products` | Photos and product pictures; their sizes are in `lib/pictures.js` |

## Before launch

- The inquiry form has no server: it opens the visitor's own email program.
- Pages are marked `noindex` in `app/layout.jsx`.
