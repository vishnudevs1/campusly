# Campusly art & micro-interactions

Playful artwork for Campusly, in the spirit of brand.base.org: dot-matrix campus illustrations that reveal colour near the cursor, a sticky-note mascot, liquid-glass icons, frosted surfaces and small delight moments. Direction: **rhythm, not rainbow**. Mostly greyscale, one main accent, at most 3 vibrant colours plus 1 muted per layout, with colour bursts only at key moments.

## Files

| Path | What |
|---|---|
| `dot-matrix.html` | Self-contained demo: cursor-proximity colour reveal on the chai cup, motif switcher, blinking mascot whose eyes follow the cursor, Dark and **Lite mode** toggles, Replay reveal. Open it over HTTP (module imports and blob URLs). |
| `modules/dot-art.mjs` | Lazy chunk: dot-matrix engine + motif data + renderer. |
| `modules/mascot.mjs` | Lazy chunk: mascot eye states, blink, eye-follow, expression cycling. |
| `svg/<motif>.svg` | Motif silhouettes, `viewBox="0 0 256 256"`, filled outlines (even-odd holes). |
| `svg/mascot-*.svg` | Mascot states: idle, blink, happy, sleepy, curious, wink, typing. |
| `svg/mascot-sprite.svg` | All mascot states as `<symbol id="mascot-<state>">`. |
| `svg/signature-sticky-note.svg` | The signature shape. |
| `rendered/*-{static,revealed}-{light,dark}.png` | Static and revealed renders of every motif. |
| `icons/glass/`, `icons/lucide/`, `icons.md` | Icon sets and the mapping. |
| `glass.css` | Glass tokens, `.frosted`, `.glass-tile`, fallbacks, Lite mode (same content appended to `../tokens.css`). |
| `fonts/*.woff2` | 3 subset fonts, `font-display: swap`: Bricolage Grotesque (display), Geist (UI), Geist Mono (labels). |
| `checks/` | Test scripts, screenshots and results (`checks/results.md`). |
| `src/` | Generators: motif paths, mascot builder, demo builder, exporters. |

Rebuild the demo and modules: `node src/build-demo.mjs`.

## Signature shape

A rounded sticky note with a folded bottom-right corner (`svg/signature-sticky-note.svg`). Reuse it as:
- logo frame,
- sticker,
- empty-state frame (mascot sits inside or beside it),
- page-transition mask (the 9-square mosaic resolves into the note shape),
- glass tile (`.glass-tile` uses the same corner family and fold).

## Dot-matrix art

1. Rasterise the motif SVG to an alpha mask (`maskFromSvg`).
2. Sample it on a grid (cell 7 on a 512 canvas). Each column is split into vertical runs: long runs become thin rounded bars, short runs and some columns become dots, seeded so the result is stable (`buildArt`).
3. Draw the motif in grey (ink at 22% light, white at 26% dark) over a very faint dot grid (7%).
4. Colour: items within the glow radius of the pointer switch to the category colour, with a soft edge. The glow eases toward the pointer and fades when the pointer leaves. On load, a scripted reveal blooms from the centre for 1400ms and fades (Replay reveal, and on tab switch).

Category colours: notes lilac `#B69CFF`, code lime `#C6F432`, events coral `#FF6B57`, news sky `#5BC0FF`, chat sun `#FFC83D`.

Performance:
- One canvas per illustration. The loop runs only while something moves; it stops when idle.
- `IntersectionObserver` pauses drawing when the canvas is offscreen; `visibilitychange` pauses it in a hidden tab.
- Touch / coarse pointers are capped at 30fps. DPR is capped at 2.
- Reduced motion or Lite mode: one static frame with the centre revealed, no pointer tracking, no loop.

## Mascot

A chai-coloured (`#F2B35E`, fold `#D9933F`) rounded sticky note with two ink eyes. States: idle, blink, happy, sleepy, curious, wink, typing.

- Corner help button, 56px. Blinks every 2.6–5.8s for 140ms. Eyes move up to 14 units toward the pointer, eased.
- Click cycles idle → happy → curious → wink → typing → sleepy.
- Hover: lift 2px and rotate −3°, 180ms.
- Empty states: sleepy (nothing yet), curious (no results), happy (done).
- Loading: typing (three dots pulsing).
- Reduced motion or Lite mode: static idle, eyes centred, no blink loop.

Use the sprite for static states: `<svg viewBox="0 0 256 256"><use href="/art/mascot-sprite.svg#mascot-happy"/></svg>`.

## Lazy loading (Next.js)

Keep both chunks out of the main bundle. Load them with dynamic `import()` when the art is near the viewport.

```tsx
"use client";
import { useEffect, useRef } from "react";

export function DotArtStage() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let cleanup: (() => void) | undefined;
    const io = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const [{ mountDotArt }, { mountMascot }] = await Promise.all([
        import("@/art/modules/dot-art.mjs"),
        import("@/art/modules/mascot.mjs"),
      ]);
      const root = document.documentElement;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)");
      const env = {
        root,
        coarse: matchMedia("(pointer: coarse)").matches,
        isStatic: () => reduce.matches || root.dataset.lite === "true" || root.classList.contains("low-power"),
      };
      const art = mountDotArt(env);
      const mascot = mountMascot(env);
      cleanup = () => { /* remove listeners if you unmount: keep AbortController in the modules if needed */ };
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => { io.disconnect(); cleanup?.(); };
  }, []);
  return <div ref={ref}>{/* canvas#art, #stage, #mascotBtn … same ids as the demo */}</div>;
}
```

The modules look up the demo's element ids (`art`, `stage`, `headline`, `motifs`, `chips`, `mascotBtn`, `mascotEyes`, `mascotRow`). Keep those ids or adapt them. `next/dynamic` with `ssr: false` also works for a component wrapper.

The demo itself is one file, so it stores the two chunks as `<script type="text/plain">` and imports them through blob URLs with `import()`. Same lazy behaviour, no extra requests.

## Lite mode

The team's low-power mode is **Lite mode**. Set `data-lite="true"` on `<html>`. `class="low-power"` on `<html>` is kept as an alias.

```js
export function setLiteMode(on: boolean) {
  const root = document.documentElement;
  if (on) root.dataset.lite = "true"; else delete root.dataset.lite;
  localStorage.setItem("campusly-lite", on ? "1" : "0");
}
```

Lite mode (CSS in `tokens.css`):
- turns off every animation and transition, and sets the duration tokens to 0;
- makes `.frosted` and `.glass-tile` opaque (`--glass-fallback`, `--glass-tile-fallback`) with no backdrop blur;
- the art and mascot scripts read the attribute and render static frames.

Turn it on by default when `navigator.hardwareConcurrency <= 4`, `navigator.deviceMemory <= 4`, or Save-Data is on, and always offer the toggle.

## Motion rules

- Easing `cubic-bezier(0.4, 0, 0.2, 1)`. Feedback 120–240ms. Small overshoots only.
- `prefers-reduced-motion: reduce` already zeroes durations in `tokens.css`.

## Micro-interactions (spec)

| # | Interaction | Trigger | Motion | Duration | Easing | Reduced motion / Lite |
|---|---|---|---|---|---|---|
| 1 | Dot-art colour reveal | Pointer moves over illustration | Grey bars/dots inside a ~20% radius turn category colour; glow eases after pointer | follow ~180ms, fade out 900ms after leave | cubic-bezier(0.4, 0, 0.2, 1) | Static centre reveal, no tracking |
| 2 | Reveal replay on tab switch | Switching motif or tab | Colour blooms from centre, holds, fades to grey | 1400ms total (in 30%, hold 35%, out 35%) | ease in-out | Show revealed frame instantly |
| 3 | Tech scramble headline | Headline enters viewport or tab switch | Characters cycle through `<>/{}01` and settle left to right | < 800ms | linear steps, settle with standard easing | Final text immediately |
| 4 | Grid-mosaic transition | Route change | 9 squares scale in from centre in a staggered wave, cover, then scale out revealing the new page; squares use the sticky-note radius | 2 × 240ms + 30ms stagger | cubic-bezier(0.4, 0, 0.2, 1) | Crossfade 120ms or instant cut |
| 5 | Mascot blink | Idle timer | Eyes squash to lines and back | 140ms | standard | No blink |
| 6 | Mascot eye-follow | Pointer move | Eyes translate toward pointer, max 14 units | ~160ms lag | standard | Eyes centred |
| 7 | Mascot click expression | Click / tap corner mascot | Eyes swap to next expression with a 1.06 squash | 180ms | standard, slight overshoot | Instant swap |
| 8 | Mascot hover | Hover corner button | Lift 2px, rotate −3° | 180ms | standard | None |
| 9 | Sticky-note tile hover | Hover category tile | Lift 2px, rotate −1.5°, fold brightens | 180ms | standard | Colour change only |
| 10 | Press feedback | Pointer down on buttons, tiles, chips | Scale 0.97 | 120ms | standard | None |
| 11 | Send message | Send in composer | Paper-plane motif nudges 4px up-right and returns; bubble rises 6px and fades in | 200ms | standard | Bubble appears, no travel |
| 12 | Reaction pop | Add emoji reaction | Chip scales 0.8 → 1.08 → 1 | 220ms | standard with overshoot | Instant |

## Assets and budget

- SVGs optimised with SVGO (`svgo.config.mjs`); ids kept so gradients and sprite symbols still resolve. Mascot sprite kept unminified because SVGO dropped hidden symbols.
- Fonts: 3 files, subset woff2, `font-display: swap`.
- Backdrop blur: at most 3 surfaces per screen.
- Canvas art pauses offscreen, 30fps on touch devices, static under reduced motion and Lite mode.

## Checks

See `checks/results.md` for the verification run.
