# Handoff: Secret Santa — Christmas Card Picker

## Overview
An internal Secret Santa page. An employee opens a personal link and sees a closed Christmas card with their name on the cover. Tapping the card opens it with a 3D page-turn. Inside, the left page has the message and the right page has a realistic 3D Christmas tree with 10 red and gold baubles. The employee taps **one** bauble: it cracks open with a burst of sparks, the name of the colleague they're buying for appears on the left page with a "LOCKED IN" stamp, and every other bauble dims and stops responding. The pick can't be undone.

## About the design files
The files in this bundle are **design references built in HTML**. They are prototypes that show the intended look and behaviour, not production code to ship as-is. Rebuild them in the target codebase's existing setup (React/Next, Vue, etc.) using its own patterns. If there is no codebase yet, pick a suitable framework; React + Vite or Next.js is a good fit. The 3D tree (`santa-tree.js`) is plain three.js and can be ported almost unchanged into a component.

## Fidelity
**High-fidelity.** Colours, type, spacing, motion and the 3D scene are final. Recreate them pixel-accurately.

---

## Screens / views

### 1. Closed card (cover)
- **Purpose:** greet the employee and invite them to open the card.
- **Layout:** one card panel centred in the viewport on a dark pine background.
  - Desktop (≥720px available width): panel **470 × 640px**.
  - Mobile: panel **min(440px, viewport − 28px) × 610px**.
- **Panel:** red card stock: `radial-gradient(120% 90% at 30% 20%, #86262B 0%, #68111C 55%, #4C0613 100%)`.
  - Corner radius: `6px 16px 16px 6px` on desktop (spine on the left); `6px 6px 16px 16px` on mobile (spine on top).
  - Shadow: `0 30px 60px -18px rgba(0,0,0,.7), 0 6px 14px rgba(0,0,0,.3)`.
  - Gold foil frame made of two hairlines:
    - outer: inset 12px, 1px `#DCAF61` at 85% opacity, radius 8px
    - inner: inset 17px, 1px `#DCAF61` at 40% opacity, radius 5px
  - Snow texture: 26 dots per panel, 1.5–4px, `#F8F5EE` at 12–34% opacity, scattered pseudo-randomly with a fixed seed. Static, no animation.
- **Content** (centred column, 40px side padding):
  1. **Stamp label** "NEXT CHRISTMAS · 2026": Space Mono 700, 15px, letter-spacing .14em, uppercase, colour `#F0CC83`. Box: 1.5px dashed `#E1B767`, radius 5px, padding 10px 22px, rotated −1°. 34px gap below.
  2. **"Secret / Santa"** on two lines: Playfair Display italic 700, 68px, line-height 1.1. Gold-foil gradient text: `linear-gradient(100deg, #FCE39F 0%, #DEA645 45%, #FADB90 70%, #D39747 100%)` with `background-clip:text`.
  3. **Divider:** 44px line, then a 7px gold diamond (a square rotated 45°), then a 44px line. Gold `#E1B767`. 26px above, 20px below.
  4. **"A card for {employeeName}":** Playfair Display italic 400, 18px, colour `#EDE3D2`.
  5. **"TAP THE CARD TO OPEN":** Space Mono 700, 11px, letter-spacing .18em, uppercase, colour `#F0CC83`, 40px above. Its opacity pulses between .55 and 1 on a 2.6s ease-in-out loop. **This is deliberately not a button.** The whole cover is the tap target.

### 2. Open card: left page (message)
This is the back of the cover. After opening it sits to the left of the tree page on desktop, or above it on mobile.
- Same card stock, foil frame and snow. Radius `16px 6px 6px 16px` on desktop, `16px 16px 6px 6px` on mobile. Padding 56px 52px on desktop, 44px 32px on mobile. Content is vertically centred and left-aligned.
- **Spine shading** on the edge next to the fold: a 36px gradient from `rgba(0,0,0,.28)` to transparent.
- **Content:**
  1. The stamp label "NEXT CHRISTMAS · 2026", same as the cover, **horizontally centred** on the page, 26px below.
  2. "Pick an ornament to find your": Inter 500, 17px/1.5, `#F1EADD`.
  3. "Secret Santa": Playfair Display italic 700, 48px/1.25, same gold-foil gradient. 14px below the H1.
  4. "Every ornament looks the same from here – only your click reveals who's waiting.": Playfair Display italic 400, 15.5px/1.6, `#E2D6C2`, max-width 330px, `text-wrap: pretty`. 22px below.
  5. "Choosing as **{employeeName}**": Inter 400, 13px, `#D5C9B5`. The name is Inter 600, `#FAF5EA`, with a 1.5px `#DCAF61` underline (bottom border plus 1px padding).
  6. **Result area:** stretches to max-width 400px, 30px above, 22px top padding, top border 1px `#DCAF61` at 35%, min-height 96px.
     - Before the pick: "Tap any ornament on the tree – go with your gut. You only get one pick." Inter 400, 13px/1.55, `#D5C9B5`, max-width 320px. On mobile it says "…on the tree below…".
     - After the pick (fades/slides in: opacity 0 → 1 and translateY 10px → 0, 0.5s ease):
       - "YOU ARE GIVING A GIFT TO": Space Mono 700, 10.5px, letter-spacing .14em, `#E5BE77`, 12px below.
       - **{recipientName}**: Playfair Display italic 700, 38px/1.25, `#FAF5EA`, 96px right padding so it never runs under the stamp.
       - "This result can't be changed – no re-picking.": Inter 400, 12.5px, `#CEC2AF`.
       - **"LOCKED IN" stamp:** absolutely positioned at top 34px, right 0. 2px solid `#F0CC83` border, radius 6px, padding 6px 10px, rotated −9°, `white-space: nowrap`. Text is Space Mono 700, 10px, .08em, uppercase.

### 3. Open card: right page (3D tree)
- This page sits underneath the cover the whole time. Same card stock and frame; radius matches the cover. Padding 44px 40px on desktop, 36px 28px on mobile. Spine shading on the fold edge.
- **Tree viewport:** width 100%, max-width 330px, aspect ratio **771 / 1222**, centred.
  - Behind the tree, a warm glow: an ellipse 120% × 80% centred at 44% from the top, `radial-gradient(closest-side, rgba(197,106,62,.35), transparent)`.
  - Ground shadow: an ellipse 92% × 9%, 4% from the bottom, `radial-gradient(closest-side, rgba(18,1,2,.55), transparent)`.
  - The `<santa-tree>` canvas fills the viewport and has a transparent background.

### Page background
Deep pine: `radial-gradient(140% 100% at 50% 0%, #0B1D13 0%, #04110A 60%, #010603 100%)`, min-height 100vh, 40px 14px padding, card centred both ways, `overflow-x: hidden`. The prototype's Tweaks panel also has these alternatives:
- pine: `#…` (oklch .28/.22/.16, chroma ~.05, hue 155)
- warm charcoal: oklch .24/.18/.12, chroma ~.01, hue 50
- midnight: oklch .24/.18/.12, chroma ~.035, hue 255

The client chose **deep pine**.

---

## Interactions & behaviour

### Opening the card
- Clicking anywhere on the cover opens it. Enter or Space also open it when the cover has keyboard focus (`role="button"`, `tabindex=0`, `aria-label="Open your card"`). It can only open once.
- **Mechanics:** the cover is a two-sided "flap" in a 3D scene. Front face = cover, back face = message page. The back face is pre-rotated 180° and both faces use `backface-visibility: hidden`.
  - Desktop: the flap rotates `rotateY(0 → -180deg)` around its **left** edge.
  - Mobile: the flap rotates `rotateX(0 → 180deg)` around its **top** edge, like a tent-fold card.
  - Parent: `perspective: 2400px`, `transform-style: preserve-3d`.
- **Recentring:** the stage starts at one panel wide (desktop) or one panel tall (mobile). It grows to two panels in step with the flip, so the closed card is centred and then the open spread is centred. The book is anchored right/bottom inside the stage.
- **Timing:** 1.3s, `cubic-bezier(.62,.04,.24,1)`, for both the flip and the stage size.
- **Shading during the flip:**
  - The cover face fades in a dark overlay (gradient from `rgba(0,0,0,.5)` to `rgba(0,0,0,.15)`, opacity 0 → 1).
  - The message face fades out a `rgba(0,0,0,.45)` overlay (opacity 1 → 0).
- After opening, the cover face gets `pointer-events: none`.

### Picking an ornament (3D tree)
- **Hover (pointer devices):** the bauble swings (damped pendulum on z: amplitude .35rad × e^(−1.4t) × sin(8t), re-triggered after 1.5s while still hovered) and grows to 1.1× scale. The cursor becomes a pointer over baubles.
- **Click/tap:** a raycast on pointerup counts only if the pointer moved ≤6px. Only the first pick counts.
  - The picked bauble's ball and cap are hidden and replaced by **two hemispheres** that separate along the vertical axis (±0.09 units), slide sideways (±0.03), and rotate ±0.9rad over 0.7s with ease-out-cubic. They fade out between 0.35s and 0.85s.
  - **22 additive glow sparks** burst out with random velocities under gravity (−1.6/s²) and fade over 1.1s.
  - A flash sprite grows and fades over about 0.65s.
  - **Every other bauble** switches to a dimmed matte material (red `#5A2A2C`, gold `#6B5D3E`).
  - The component dispatches `document` event **`santa-pick`** with `{ detail: { index, color } }`.
- The page listens for `santa-pick`. It sets phase to `cracking`, then after **900ms** sets phase to `revealed`, which shows the result block on the left page.
- **No camera controls.** The client explicitly does not want the tree to rotate or zoom. The camera is fixed.
- **Twinkling lights:** 44 string-light bulbs plus 20 star bulbs, each with an additive glow sprite. Bulb glow opacity is .5 + .4·sin(t·speed + phase), with speed 1.5–3.5. The star halo is .17 + .05·sin(1.3t).

### Responsive behaviour
- The breakpoint is measured on the container's available width (parent width − 28px): under **720px** the card uses the vertical (mobile) layout.
- Tap targets: the baubles are 3D objects. Make sure their on-screen size stays ≥ ~28px on small phones. If needed, cast against slightly enlarged invisible proxy spheres.

### Accessibility (not done in the prototype; please add)
- The baubles live inside a `<canvas>` and can't be reached by keyboard. Add visually hidden `<button>`s, one per bauble ("Ornament 1 of 10, red"…), that call the same pick logic.
- Respect `prefers-reduced-motion`: open instantly (or crossfade) and skip the swing and sparks.

---

## State
- `opened: boolean`: has the card been opened.
- `phase: 'idle' | 'cracking' | 'revealed'`.
- `pickedIndex: number | null`.
- Inputs: `employeeName`, `recipientName`.

### Real-app requirements (not in the prototype)
- The personal link should resolve the employee, for example `/santa/:token`.
- **The assignment comes from the server**, not from the ornament. Whichever ornament is tapped reveals the same pre-assigned recipient, and the ornament is purely a ritual.
- Lock on the server: `POST /api/santa/reveal` records `revealedAt` (and optionally the ornament index).
- On reload, if the reveal already happened, skip straight to the open card in its revealed state:
  - render that ornament as already cracked
  - dim the other ornaments
  - show the recipient

---

## Design tokens
| Token | Hex |
|---|---|
| Card stock: highlight / mid / edge | `#86262B` / `#68111C` / `#4C0613` |
| Gold foil line | `#DCAF61` |
| Gold stamp border | `#E1B767` |
| Gold text | `#F0CC83` |
| Gold small label | `#E5BE77` |
| Foil gradient stops | `#FCE39F`, `#DEA645`, `#FADB90`, `#D39747` |
| Cream (strong → faint) | `#FAF5EA`, `#F1EADD`, `#EDE3D2`, `#E2D6C2`, `#D5C9B5`, `#CEC2AF` |
| Background, deep pine (top → edge) | `#0B1D13`, `#04110A`, `#010603` |
| Tree glow | `#C56A3E` |
| Snow | `#F8F5EE` |

- **Type:**
  - Playfair Display (italic 400/700): display text and body sentences.
  - Inter (400/500/600): UI text.
  - Space Mono (700): stamps and labels.
  - All three are Google Fonts.
- **Radii:** card 16px outer / 6px at the spine; foil frame 8px / 5px; stamps 5–6px.
- **Shadows:** card `0 30px 60px -18px rgba(0,0,0,.7), 0 6px 14px rgba(0,0,0,.3)`.

## 3D scene (`santa-tree.js`)
- three.js **r184**. The prototype loads it from `https://esm.sh/three@0.184.0`. In production, install it from npm and bundle it.
- Everything is built procedurally from the client's own model (see `reference/`):
  - needle foliage
  - branch wood and trunk (trunk shortened to 1.7m so it doesn't poke through the top)
  - stand
  - 44 string lights
  - outlined gold star with 20 bulbs, turned to face the camera
  - 12 red and gold gifts
  - 10 clickable baubles in front-facing rows: 1 / 2 / 3 / 4, alternating red/gold, scaled 1.3×
- **Materials:**
  - red bauble: MeshPhysical `#D0141F`, roughness .16, metalness .4, clearcoat 1
  - gold bauble: `#FFD36A`, roughness .2, metalness .6, clearcoat .7
- **Lighting:**
  - hemisphere `#C9CBE0` / `#2A2422` at .7
  - key light `#FFF0DC` at 2.6 from (4,7,5)
  - fill `#A9B6FF` at .8 from (−5,3,−4)
  - 3 warm point lights inside the tree (`#FFB45A` at .6)
  - environment: a PMREM studio box at intensity .85
  - tone mapping: NeutralToneMapping, exposure 1.12
  - renderer: `alpha: true`, pixel ratio capped at 2
- **Camera:** perspective, FOV 28°. Direction (0.57, 0.12, 0.82), normalised. Target (0, 1.1, 0). Distance = max(1.45/tan14°, (0.9/aspect)/tan14°) × 1.1.
- **Performance:**
  - The foliage generates about 100k+ triangles at load. Test on low-end phones.
  - If it's slow, export the tree once to GLB (gzip/Draco/meshopt) and load that instead.
  - Pause the render loop when the canvas is off-screen.

## Assets
- No raster images are needed for the final build; the 3D tree replaces them. The fonts come from Google Fonts.
- `reference/Christmas Tree (original 3D model).html` is the client's original 3D model page. It's the source for the tree generator.

## Files
- `Secret Santa Reveal - Cover.dc.html`: **the final design** (cover → open → pick).
- `Secret Santa Reveal.dc.html`: the same open card without the cover, for comparison.
- `santa-tree.js`: the `<santa-tree>` custom element (3D tree, picking, crack animation, `santa-pick` event).
- `support.js`: the runtime the `.dc.html` prototypes need to open in a browser. Serve the folder over HTTP rather than opening it from `file://`. It isn't needed in production.
- `reference/`: the original 3D model.
