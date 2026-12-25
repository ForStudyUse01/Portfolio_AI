# Asset and component credits

Everything visual that was not written for this project, with its source and license. Checked on
28 November 2026. Add a row here before adding an asset.

## 3D model

| | |
| --- | --- |
| Asset | Classic Laptop (`classic_laptop`), 1k glTF |
| Source | <https://polyhaven.com/a/classic_laptop> |
| Creator | Arrangemonk, published by Poly Haven |
| License | [CC0](https://polyhaven.com/license). Redistribution and commercial use allowed |
| Attribution | Not required; given here |
| Local path | `public/assets/3d/classic_laptop/` (glTF, `.bin`, three 1k JPEG textures, about 2.2 MB) |
| Used by | Interactive 3D template, via `src/components/visual/3d-scenes/` |

The files are unmodified. At run time the app replaces the flat display material with a canvas that
shows the portfolio owner's name and headline. The sticker on the lid is part of the original model.

## Image

| | |
| --- | --- |
| Asset | `public/assets/images/classic-laptop-poster.webp` |
| Source | Rendered in this project from the model above |
| License | CC0, same as the model |
| Used by | Fallback when 3D is off, loading, unsupported or in thumbnails |

## UI components

All from [Magic UI](https://magicui.design), [MIT license](https://github.com/magicuidesign/magicui/blob/main/LICENSE.md),
copyright Magic UI. The license text is kept in
[`src/components/visual/LICENSE-magicui.md`](../src/components/visual/LICENSE-magicui.md), which
satisfies the MIT notice requirement. Source was copied from the official registry
(`https://magicui.design/r/<name>.json`).

| Component | Docs | Local path | Used by | Changes |
| --- | --- | --- | --- | --- |
| Marquee | [marquee](https://magicui.design/docs/components/marquee) | `src/components/visual/animations/marquee.tsx` | Creative Showcase skill strip | Imports; keyframes in `globals.css` |
| Lens | [lens](https://magicui.design/docs/components/lens) | `src/components/visual/interactions/lens.tsx` | Creative Showcase and Image Gallery project images | Imports |
| Safari | [safari](https://magicui.design/docs/components/safari) | `src/components/visual/illustrations/safari.tsx` | Modern Minimal project images | Dark variants removed |
| Terminal | [terminal](https://magicui.design/docs/components/terminal) | `src/components/visual/hero/terminal.tsx` | Dark Technical hero | Template colours instead of fixed ones |

"Imports" means `motion/react` became `framer-motion` and `cn` comes from `@/lib/cn`.

## Portfolio visual effects

In `src/components/portfolio/effects/`, checked on 4 December 2026. Ported parts are MIT licensed;
the copyright lines and license text are in
[`LICENSES.md`](../src/components/portfolio/effects/LICENSES.md). No package was added.

| Effect | Based on |
| --- | --- |
| Silk Page | Silk shader by Giorgi Azmaipharashvili, as packaged by Inspira UI; recoloured |
| Pond Ripple | Water simulation from jquery.ripples; new drawing pass |
| Glass Shatter | Polygon splitting from shatter.js |
| Flashlight | Spotlight from Motion-Primitives |
| Photo Trail, Follow Text | Fancy Components |
| Book Flip | Page fold geometry from StPageFlip |
| Liquid Glass | Displacement map from liquid-glass-web-react |
| Pour Scroll, Sunset Scroll | Written for this project: no suitable existing implementation was found |

## Rendering libraries

| Library | License | Use |
| --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE), including `RoomEnvironment` and `GLTFLoader` | MIT | Studio lighting and model loading |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) | MIT | React renderer for three.js |
| [Framer Motion](https://github.com/motiondivision/motion) | MIT | Component animation |

## Fonts

Served from this app after `next/font` downloads them at build time. All are under the SIL Open Font
License: Anybody and Schibsted Grotesk (the app itself), Bricolage Grotesque, Instrument Sans, Newsreader, Manrope, Syne, IBM Plex Sans, JetBrains
Mono, Space Grotesk, Fraunces, Archivo, Instrument Serif, Source Serif 4 and Barlow Semi Condensed.

## Reviewed and not used

This repository is public and the product lets people build portfolios from templates, so anything
that restricts redistributing source was left out. This is a plain reading of the terms, not legal
advice.

| Source | Why not |
| --- | --- |
| [Aceternity UI](https://ui.aceternity.com/licence) | Forbids redistributing component source files |
| [21st.dev](https://21st.dev/terms) | Terms limit use of marketplace content; licenses differ per component |
| [React Bits](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) | MIT with Commons Clause: no redistribution of components, including in a bundle |
| [Spline](https://spline.design/terms) | No clear right to self-host exported scenes in a public repository; export needs an account |
| [Uiverse](https://github.com/uiverse-io/galaxy) | MIT and usable, but its elements did not improve any of these layouts |
| [CodePen](https://codepen.io) and Uiverse effect pages | Could not be read by the research tool, so their terms were not checked and nothing was copied |
| three.js example models | The code license does not clearly cover the model files |
| [Khronos glTF samples](https://github.com/KhronosGroup/glTF-Sample-Assets) | Licenses differ per model; none suited a developer portfolio better |
