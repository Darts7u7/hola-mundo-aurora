# Hola, Mundo — Aurora Studio

The best "Hola, Mundo" in the world: a single self-contained `index.html` with a
cinematic GSAP entrance, Motion micro-interactions, modern CSS, full
accessibility and a 60fps target.

## Run it

Just open `index.html` in a browser. No build step. The GSAP and Motion
libraries load from CDN; the design degrades gracefully to system fonts if the
webfont can't load.

```
open index.html      # macOS
xdg-open index.html  # Linux
```

## What's inside

- **Cinematic entrance** — a GSAP master timeline (~2.4s) reveals the headline
  letter-by-letter (per-`.char` cascade, `expo.out`, stagger 0.045) after the
  aurora "lights" come up, the kicker settles, the accent line draws and a sheen
  sweeps the title.
- **Micro-interactions with Motion** (motion.dev) — spring-physics hover on each
  letter. A cursor-following spotlight glow, a 3D parallax tilt and per-layer
  depth are driven through GSAP's ticker (lerp-smoothed) so every transform
  composes on the GPU.
- **Modern CSS** — custom properties (full design-token system), grid centering,
  layered radial-gradient aurora, SVG grain, vignette, glassmorphism chips.
- **Accessibility (WCAG POUR)** — real `<h1 aria-label="Hola, Mundo.">` with
  decorative letter spans `aria-hidden`, `lang="es"`, AAA contrast, visible
  `:focus-visible` rings, ≥44px targets, skip link.
- **`prefers-reduced-motion`** — every animation has a reduced variant
  (`gsap.matchMedia`): no cascade, no parallax, no loops — a single 0.4s fade
  with all content final from frame 1, plus a global CSS safety net.
- **Performance** — animates only `transform` / `opacity` / `background-position`;
  `will-change` is set during the intro and cleared on completion.

## Architecture notes

- The gradient fill lives on each `.char` (not the parent) because
  `background-clip: text` only paints the text rendered by the element itself —
  the per-letter spans need their own clipped gradient.
- Pointer-driven motion (parallax, glow) uses GSAP's `x`/`y` channels while the
  entrance uses `yPercent` and the float loop uses `yPercent`, so the engines
  compose instead of clobbering each other's `transform`.

## Tech

- [GSAP 3.12.5](https://gsap.com/) — entrance timeline, idle loops, transform engine.
- [Motion 11](https://motion.dev/) — spring-physics letter hover.
- Vanilla HTML + CSS. One file. No dependencies to install.
