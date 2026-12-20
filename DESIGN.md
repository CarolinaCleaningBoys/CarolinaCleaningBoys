# DESIGN.md — Carolina Cleaning Boys

Design-system reference for the Carolina Cleaning Boys marketing site (static HTML/CSS, no build system). Used as brand/design context for design tooling (e.g. Impeccable) and future work.

## Brand identity
- **Business:** Carolina Cleaning Boys — pressure washing & exterior cleaning in Greenville, NC and Eastern NC (Pitt County + surrounding).
- **Story:** Student-owned and operated by ECU students. Tagline: *"Turning Dirt into Degrees."*
- **Positioning:** Local, scrappy, trustworthy, professional-quality work at a fair price. Not a faceless franchise.
- **Audience:** Eastern NC homeowners (and some landlords/rentals near ECU) needing driveways, siding, roofs, gutters, and concrete cleaned.

## Voice & tone
- Concrete, human, specific. Reference real local geography (roads, neighborhoods, counties, NC climate) over generic marketing filler.
- Confident but down-to-earth; "student-owned crew" pride.
- Avoid AI-generic phrasing, hype, and filler. Favor plain, believable language (it also converts better).

## Style guide ("Warm Editorial + Bento", live since 2026-12-20, approved by Zach)
Source of truth: the tokens at the top of `ccb-ui.css`. The rule behind all of it: **remove, don't decorate.** If an effect doesn't help someone read or get a quote, leave it out.

### Typography (Google Fonts)
- **Headings, buttons, nav:** `Plus Jakarta Sans`, weight 700, letter-spacing -0.02em.
- **Body, forms:** `Inter`.
- Two fonts only. Bevan, Libre Baskerville and Open Sans are retired.

### Color
| Role | Token | Hex |
|---|---|---|
| Page background (warm cream) | `--ccb-bg` | `#FAF9F6` |
| Cards | `--ccb-card` | `#FFFFFF` |
| Headings, text, dark bands, footer | `--ccb-ink` | `#0F172A` |
| Secondary text | `--ccb-muted` | `#475569` |
| Hairline borders | `--ccb-line` | ink at 8% |
| The one accent (quote / call buttons) | `--ccb-accent` | `#FF7A1A`, 1px `#D9600B` edge, **dark ink text** (white fails contrast) |
| Review stars | none | `#D97706` |
- One orange, and it means "act now". No per-service colors, no orange-to-gold gradient, no light blue.

### Shape, depth, motion
- **Corners:** outer radius = inner radius + padding (16 + 8 = 24). Buttons are full pills.
- **Cards:** white, 1px hairline, very light neutral shadow. No colored top bars.
- **Buttons:** no glow, pulse, shimmer or bounce. Hover lifts 2px.
- **Motion:** 12px fade-in on scroll, 0.3 to 0.5s, `cubic-bezier(.16,1,.3,1)`. Hover effects only for mouse users; everything off for reduced motion.
- **Retired:** bubbles, suds, spray, foam, leaves, wave dividers, the scroll progress bar.

### Layout & components
- **Header:** floating glass pill (menu links from 1100px up, hamburger below), "Our Services" mega menu, highlight pill that follows the mouse (`js/site-ui.js`).
- **Homepage services:** bento grid, two large cards then four small; on phones the four become compact rows.
- **Service pages:** details on the left, quote card that stays in view on the right (from 1024px). Phones: hero, form, then the rest.
- **Town / commercial pages:** cream hero, copy left, real job photo right, dark closing band.
- **Before/After:** `.ba-pair`, always side by side, BEFORE (left) + AFTER (right).
- **Reveal animation:** `.animate-on-scroll` scoped to `.js-loaded`, so content shows without JS.

## Imagery
- **Use real job photos** (in `images/work/`), organized by service. Before/after pairs and "split" (half-dirty/half-clean) shots are the highest-trust assets.
- Prefer concrete/vinyl/brick on pressure-washing contexts; avoid over-using wood-deck shots. Avoid soapy/mid-treatment ("post-treat") shots as "result" images.
- No stock-looking or AI-generated imagery. All `.webp`, web-optimized.

## Do / Don't
- ✅ Real photos, real reviews, real local detail, fast-loading media.
- ✅ Consistent hero + section structure across all location pages.
- ❌ Emoji standing in for icons in primary nav/CTAs (reads as template-default / "AI-made").
- ❌ Fabricated reviews, testimonials, or before/after claims.
- ❌ Heavy/uncompressed video or images (hurts Core Web Vitals).

## Technical notes
- Static HTML/CSS; `style.css` (base) + `ccb-ui.css` (the design layer, loads last); deployed via GitHub Pages behind Cloudflare (`main` auto-deploys).
- Path conventions: root pages use `images/…`; `services/` use `../`; `locations/[city]/` use `../../`.
