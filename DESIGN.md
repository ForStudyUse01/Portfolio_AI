# Design system: opening titles

The site plays like a film title sequence about the visitor. Tokens live in `src/app/globals.css`.
Portfolio templates have their own tokens (`--pf-*`) and do not follow this file.

## Colour

One colour owns each scene.

| Token | Value | Use |
| --- | --- | --- |
| `cobalt` | `#2b44e0` | Title cards, primary actions, active navigation |
| `night` | `#080f24` | Demo scene, credits, footer, dashboard rail |
| `paper` / `surface` | `#eef1f2` / `#ffffff` | Reading and working screens |
| `ink` / `muted` | `#0c1530` / `#4d5871` | Text on light |
| `night-muted` | `#a9b4d0` | Secondary text on night |
| `highlight` | `#ffe566` | An AI change or a selection. Nothing else |

No gradients as decoration, no purple.

## Type

- Display: Anybody. `.title-type` is its extended cut (width 140%, weight 800) for page and scene titles.
- Text: Schibsted Grotesk.
- Sizes: `text-hero` (6rem maximum), `text-scene`, `text-title`.

## Shape

Square frames: `rounded-control` 2px, `rounded-panel` 4px. Thin rules, not boxes of cards.

## Motion

- The landing page is the showpiece: titles widen in (`.title-in`), the typed name rises letter by
  letter (`.title-letter`), and `src/app/_landing/Motion.tsx` holds the scroll pieces: the tilting
  frame, the sliding words, the stacking step cards and the magnetic buttons.
- Simple scroll reveals are CSS (`.rise-on-view`, `.stretch-on-view`); a scroll progress bar is
  `.reel-progress`.
- Screens people use every day (dashboard, editor) stay calm: no entrance or scroll motion.
- All of it stops under reduced motion, and text is readable without it.

## Components

- On cobalt or night add `.on-dark` (light focus ring and caret) and use button variants `light`
  and `outline`.
- `SiteHeader dark` and `Logo light` for those scenes.
- Collapsed, editable entries use `EditSummary` inside a `details.group`, so each row says Edit.

## Copy

Plain sentences. Claim only what the code does. No invented numbers, quotes or people; sample content
is labelled "sample".
