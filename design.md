# Mohammed Amin Akkacha portfolio

## System

Use the black and blue palette by default and honor the saved theme. Headings use the serif display face; the CV keeps Instrument Sans so it matches the PDF. Give work the first section after the introduction. Deep blue gradients and light blue accents tie the portfolio, case study and printable résumés together.

## Tokens

Use tokens.css as the source of truth. The desktop container is 1352px including the gutters. Use the shared scale and the same left edge for the wordmark, introduction and section headings.

- Instrument Sans for headings and the MAA wordmark
- Figtree for paragraphs, controls and captions
- Violet for navigation, focus and the parametric curve
- Ink for the primary action, an outlined pill for the secondary action
- Hairline dividers between sections and rounded corners on project images

## Controls

Keep the menu and theme controls keyboard accessible. Place visible labels above contact fields. Preserve standard links, form submission and printing with JavaScript disabled where possible.

## Motion

Use native scrolling, one-time section reveals and short press feedback. The first home visit plays a brief MAA wordmark animation. Theme changes crossfade when supported. Respect reduced motion. Keep the introduction readable immediately. The knot is drawn with real code, the `reserve()` method from HappyShop. It turns slowly and follows the pointer with its fine orbital rings. It pauses off screen, and a still picture covers reduced motion and browsers without WebGL 2. The learning roadmap uses accessible tabs and shows all stages without scripts.

## Exports

The HTML pages import style.css, which loads tokens.css and base.css. The project uses local WOFF2 files and inline Lucide icons. Print styles set dark ink on paper and hide screen controls.
