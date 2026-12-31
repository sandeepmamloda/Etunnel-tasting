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
| `tools/ice/` | Blender scripts that make `public/ice/`: `mesh.py` and `tex.py` first, then `shore.py` for the banks and `bake.py` for each other part (name, arch, bits, land). They read scans from Poly Haven (CC0) in `tools/ice/scan/`, which is not in the repo: `snow_field_aerial` (height and colour) and `snow_02` (height) as 2048 x 2048 float32 `aerial_h.f32`, `aerial_c.f32`, `snow_h.f32`, plus `aerial.jpg` and `sky.jpg` (`snow_field_puresky`). `arch` on the site was baked before the grey sky and is toned in the shader; `scene.py` puts all together as a Blender file |
| `public/photos`, `public/products` | Photos and product pictures; their sizes are in `lib/pictures.js` |

## Before launch

- The inquiry form has no server: it opens the visitor's own email program.
- Pages are marked `noindex` in `app/layout.jsx`.
