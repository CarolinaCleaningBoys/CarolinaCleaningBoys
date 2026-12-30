# CLAUDE.md — Carolina Cleaning Boys Website

Static HTML/CSS marketing site for Carolina Cleaning Boys, a pressure washing business in Greenville, NC. No build system — files are deployed directly, hosted on **GitHub Pages** (public repo), with Cloudflare sitting in front as DNS/CDN proxy (no Cloudflare Pages, no Workers). Cloudflare also sends the site's real 301 redirects (Redirect Rules + a Bulk Redirect list): see "Location pages".

## What a folder listing won't tell you

The layout is on disk: list the folders instead of trusting a tree written here. These are the parts a listing doesn't show.

- **`lp/` is LIVE, `Landing Pages/` is not.** `lp/<name>/index.html` are the paid-traffic pages the ads point to. `Landing Pages/` is the raw design-tool export they were built from: an archive, not deployed. To change a live landing page, edit the file under `lp/`.
- **`what-to-expect.html`**: the CRM stores this exact URL as a setting and texts it after booking. Don't rename or move it without updating that setting. Its standing fees (moving, cancellation) and payment wording must stay in sync with the AI agent's knowledge base, or a customer gets two different answers. No percentages since 2026-10-27: cash, check, Zelle = lowest price; card, bank transfer, Venmo include processing.
- **`our-story.html`** has dated copy: the founder bios say "master's expected spring 2027". Refresh after they graduate.
- **`data/our-work-map.json`** is a PUBLIC file (this repo is public on GitHub). Homes are nudged 160-400 m off the real address and carry only town + service types; only Zach-approved businesses are named. NEVER hand-edit it and NEVER commit raw addresses anywhere in this repo. Regenerate with the CRM script `CRM/scripts/build-our-work-map.cjs` (preview, then `--write`), which audits the output and refuses to write if it finds names, streets, zips, emails or phones. New business names go in that script's APPROVED list, only with Zach's OK.
- **`vendor/`** (Leaflet) is self-hosted on purpose, so no outside CDN can break or track the page. Keep the LICENSE files.
- **`js/quote-form.js`** is THE lead form logic for every page with `#leadForm`. The page's `<form data-form-source="...">` sets `form_source`. One file = one point of failure: see the first gotcha below.
- **`js/window-guide.js`** shows `images/how-to-count-windows.webp`, a copy of the CRM's window guide picture. Keep the two the same.
- **`js/attribution.js`** is the ONLY ad-click capture (see "Ad-click capture"). Every live page loads it with `<script src="/js/attribution.js" defer></script>` before `</head>`; new pages need it too.
- **`js/analytics-config.js`** is the one place to edit Microsoft Clarity (project zlifrawjen) and the GA4 events. It never touches Ads or Meta code.
- **`sitemap.xml` is GENERATED**: run `node scripts/build-sitemap.js` after adding or removing pages.
- **`scripts/update-review-count.js`** runs nightly (GitHub Action, 12:15 UTC) and updates every `<span data-review-count>` with the exact number. On the 1st of each month it refreshes the rounded "260+" style count in titles, meta text and `llms.txt` (Zach: Google shows titles for weeks, so they never carry the exact count). Write new titles and meta as "NNN+ five-star reviews" / "NNN+ Reviews" so the script finds them. It reads the CRM with the Supabase ANON key (secret `SUPABASE_REVIEW_KEY`; needs CRM migration 163). NEVER the service_role key: this repo is public.
- **`_redirects`** holds Cloudflare Pages 301 rules. GitHub Pages IGNORES it; it only works after a move to Cloudflare Pages.
- **`google551afceabee48996.html`** is the Search Console ownership file. Keep the exact filename.
- **`DESIGN.md` / `PRODUCT.md`** are design and brand briefs for AI design tools, not site pages.
- **`lp/quote/`** (2026-11-28) is the ONE general page for all Meta ads. It uses the shared 3-step `#leadForm` copied byte-for-byte from `index.html` (only `data-form-source="landing_page"` differs). Decisions to keep: logo-only header, no nav, no internal links, no "My account" in the footer (Zach's call); no prices; copy says "within 12 hours" (never "usually"); no card videos, only the hero has a video (Nick: too distracting); `.q-hero` uses `overflow:clip` so the form's sticky Next bar works. Test the phone path from a computer with `?ccbtouch=1`. Replaced media always gets a NEW filename (`-v2`, `-v3`...): phones and Cloudflare keep serving the cached old file under the same name. The `sw*` source clips are HDR: tone-map to SDR.

## Design System

**The style guide is `DESIGN.md`** (redesigned 2026-12-20, approved by Zach). Fonts: Plus Jakarta Sans (headings, buttons) + Inter (body). Cream `#FAF9F6`, white cards, ink `#0F172A`, one orange `#FF7A1A` with dark text.

**How it is built:** `style.css` is the old base and was not edited. `ccb-ui.css` loads LAST in `<head>` and holds the whole new look: tokens at the top, numbered sections below. Make visual changes there and **bump `?v=` on every page** when it changes, or returning visitors keep the old file for hours. `js/site-ui.js` runs the mega menu, the moving highlight and the sticky quote card; the site works without it. `lp/` ad pages use neither and keep the old look.

**Trap:** after a push, never request the new `?v=` file to see if it is live. Asked too early, Cloudflare saves the 404 under that address and the live site loses its styling (happened 2026-12-20). Poll the page HTML instead, and only open the file once the HTML shows the new number.

**Trap:** `style.css` styles the quote form with `#leadForm ...`, so overrides in `ccb-ui.css` need `#leadForm` too.

## Shared page parts (head, nav, footer)

There is no template system. For a new page, copy the head, nav, sidebar script and footer from a live page at the same folder depth. Never write them from memory or from an old copy.


**"My account" link (added 2026-10-20) - every live page has it; copy it onto any new page.** Target `https://pressure-wash-crm.vercel.app/account` (the CRM's public customer account page).
- Header: `<a href="https://pressure-wash-crm.vercel.app/account" class="nav-account">My account</a>` as the FIRST child of `.nav-contact` (plain text, not a button; `.nav-account` CSS is at the end of style.css and hides it at <=860px). The Service Areas hub (`locations/index.html`) wraps it and its quote button in a `.nav-contact` div.
- Hamburger: `<a href="...account" class="sidebar-link">My account</a>` right after the What to Expect link (no emoji).
- Footer: appended to the Privacy | Terms | ... row in `.footer-bottom` as `&nbsp;|&nbsp; <a ... class="footer-link">My account</a>`; town pages (no link row) get it as its own `<p>` after the copyright line.
- lp/ pages (no hamburger): small underlined `.lp-account` link under the service-area line in the header, and `&middot; My account` after Privacy Policy in the lp footer.

## Business Info

- **Phone:** 252-359-0002 (main since 2026-11-20, the Telnyx number logged in the CRM). Old 919-717-4653 still works as a backup but is no longer shown on the site. The lp/ ad pages use it too (all numbers moving to this one).
- **Email:** carolinacleaningboys@gmail.com
- **Location:** Greenville, NC (Pitt County, Eastern NC)
- **Facebook:** https://www.facebook.com/profile.php?id=61558735994193
- **Google Ads ID:** AW-17822819353
- **Google Maps API Key:** AIzaSyBMgQPLJlz8BrHJ7T6WJuJf54KU2JcwqN8

## Known Patterns & Gotchas

**The lead form silently breaks when its JavaScript won't parse (CRITICAL — the #1 recurring cause of lost leads):**

**Since 2026-10-14 this code lives in ONE shared file, `js/quote-form.js`, loaded by all 29 form pages, so a syntax error there kills every form on the site at once. The checker parses it too.** The script holding `submitForm` posts leads directly to the CRM (`https://pressure-wash-crm.vercel.app/api/leads/web`, normal CORS `fetch()`, real success/error JSON is read — see `ccbSendLead`/`ccbShowSuccess`/`ccbShowError`), and fires the Meta Pixel + Google Ads conversions **only after a confirmed success**. If that script has *any* syntax error, the whole block fails to load, `submitForm` never exists, and the Submit button silently does nothing: **no lead reaches the CRM, no Gmail, no conversions — all at once, with no visible error.** This has broken real lead capture at least three times (2026-06-05, 2026-07-08, and 14 location pages + soft-washing found 2026-07-12), plus a separate file-truncation incident on 2026-07-12 that left `index.html` missing its closing `</script></body></html>` in production for over a month (fixed 2026-07-16 alongside the Apps-Script-to-CRM switch).

**Two payload shapes.** The shared form (`js/quote-form.js`) sends `street_address` (not `address`), `services` as a comma-joined string (not `service_type`), a nested `attribution` object (not flat UTM/click-ID fields) and `additional_info` (no `zip`/`message`). The `lp/` pages send the flat shape described under "Landing Pages". The CRM route (`CRM/src/app/api/leads/web/route.ts`) must accept both: a mismatch shows real customers "Something went wrong".

Two failure modes seen so far:
1. **Smart/curly quotes** (`‘ ’ “ ”`) replacing straight quotes (`'` `"`) as string delimiters — happens automatically when code is pasted through Word, Google Docs, a chat window, or some AI tools. Curly quotes are invalid JS delimiters. (Curly quotes *inside* a string, e.g. `'We'll be in touch'`, are harmless — only delimiters break it.)
2. **Leftover dead code** from a bad find/replace during a form rewrite (e.g. an orphaned `function () {` fragment after the real `submitForm`).

**Guardrails (already installed — keep them):**
- `scripts/check-form-scripts.js` — extracts every inline `<script>` and verifies it parses. Run manually: `node scripts/check-form-scripts.js`. Since 2026-12-26 it also fails on: a live page without `js/attribution.js` (or with an inline copy of the capture), a wrong or missing Google Ads / Meta ID, a wrong OpenAI pixel ID, and a redirect page that drops the query string or hash.
- `.githooks/pre-commit` — runs the checker on staged HTML and blocks the commit if anything is broken. **Activate once per clone:** `git config core.hooksPath .githooks`.
- `.github/workflows/check-forms.yml` — runs the checker on every push/PR, so a broken form is caught before Cloudflare deploys it.

After ANY edit to a form or its script, run `node scripts/check-form-scripts.js` and confirm it prints `OK`. If `js/quote-form.js` changed, bump its `?v=` on every page (browsers keep the old file for hours). After an edit to `js/attribution.js`, `js/quote-form.js`, an `lp/` form or a redirect page, also run `node scripts/test-attribution.js` (offline ad-click journeys, prints the payloads).

**Reviews (updated 2026-10-13):**
- The homepage carousel (`index.html` `.reviews-carousel`) holds 50 real Google reviews, newest first, copied verbatim from Zach's Google Takeout export (first name + last initial). The carousel arrows loop at both ends (`ccbCarouselStep`).
- **Never use reviews from family members or our own team** (e.g. Nick W., Marion D.). They were removed sitewide on 2026-10-13: homepage cards, homepage JSON-LD review list, three lp/ pages, and four location pages. When adding reviews, check the reviewer isn't a Willer, Dewar, or crew member.
- lp/ and location pages reuse reviews from the homepage carousel; never invent review copy.

**Cloudflare email obfuscation:**
Email addresses in deployed HTML are replaced with Cloudflare-obfuscated spans. Write plain `mailto:` links in source — Cloudflare handles obfuscation on the CDN side.

**Path conventions:**
- Pages in `services/` reference root assets with `../` (e.g., `../style.css`, `../images/logo-256.png`)
- Pages in `locations/[city]/` use `../../` for root assets
- Root pages (`index.html`, `privacy-policy.html`, etc.) use no prefix

**Location pages (rebuilt 2026-10-14):**

All **22 original towns** use ONE template, `locations/{town}/index.html` (clean URL `/locations/{town}/`), modeled on `locations/wilson/`: hero, quote form, intro, five services, before/after, area, FAQ (+ matching FAQPage JSON-LD), reviews, nearby areas, CTA. Towns: Ayden, Bailey, Bethel, Black Creek, Farmville, Fountain, Greenville, Grimesland, Hookerton, Kenly, Kinston, Lucama, Middlesex, Saratoga, Selma, Simpson, Sims, Snow Hill, Stantonsburg, Walstonburg, Wilson, Winterville.

- The 8 towns that used to live at `locations/{town}/pressure-washing.html` (Ayden, Bethel, Farmville, Fountain, Greenville, Grimesland, Simpson, Winterville) were moved to `index.html` on 2026-10-14. Their old `pressure-washing.html`, `gutter-cleaning.html`, `roof-cleaning.html`, `soft-washing.html` and `surface-cleaning.html` are now **noindex redirect stubs** to `/locations/{town}/`. Don't edit the stubs; edit `index.html`.
- **The town is spelled Kenly.** `locations/kenly/index.html` is the page; `locations/kenley/` and `locations/kenly/pressure-washing.html` are stubs. `knightdale/` is a stub to the hub.
- Local details on town pages came from the old pages only (no invented landmarks). Keep it that way.
- Redirect stubs: NO noindex tag (removed 2026-12-15: it can stop Google passing the old page's ranking to the new one), canonical to the new URL, meta refresh, JS `location.replace("..." + window.location.search + window.location.hash)` (keeps the ad parameters; 2026-12-26), visible link. GitHub Pages can't do real 301s; `_redirects` takes over after a Cloudflare Pages move.
- **Real 301s come from the Cloudflare dashboard (checked 2026-12-19), in two layers.** (1) Redirect Rules (Free plan, 10 max): "Kenley to Kenly" (path starts with `/locations/kenley` → `/locations/kenly/`) and www→root. (2) The account Bulk Redirect list "raleighpages" (~110 entries): old service URLs of towns with no GitHub stub (Bailey, Black Creek, Hookerton, Wilson, Selma → their town page; Raleigh, Garner, Clayton and other unbuilt towns → `/locations/`). **A Redirect Rule beats a bulk entry**, so never add a wildcard rule like `/locations/*/x.html`: it would send the Raleigh-area URLs to 404s. Add per-URL entries to the bulk list instead. Check any old URL with `curl -s -o /dev/null -w "%{http_code} %{redirect_url}" <url>` (200 = GitHub stub, 301 = Cloudflare). **The bulk list drops the query string (checked 2026-12-26), so an ad click on one of those old URLs is lost** until "Preserve query string" is turned on for its entries; the two Redirect Rules keep it.

Towns like Clayton, Garner, Raleigh, Rolesville, Wake Forest, Wendell, and Zebulon do **not** have pages, despite hero photos staged in `images/locations/`. Treat them as planned, not built.

**Window SEO build (2026-12-15):**
- `services/window-cleaning.html` is THE Greenville window page. Don't make a separate Greenville window town page: the two would compete.
- Window town pages live at `locations/{town}/window-cleaning/index.html`: New Bern (covers Trent Woods), Winterville, Wilson, Grimesland. Only towns with finished window jobs in the CRM get one. `locations/new-bern/` is the 23rd town page. These five use root-absolute paths (`/style.css`).
- Every job count, neighborhood and job example on them came from completed CRM jobs on 2026-12-15. Never add a neighborhood we haven't worked in. Copy must stay unique per page, not templated.
- `reviews.html` is hand-built from the Google Takeout export (2026-12-15): word for word, first name + last initial, no family or team. Review counts: 264 was GOOGLE ALONE on that date; "143" is an old number, never use it.
- Breadcrumbs (`.ccb-crumbs`, right after `<main>`) must match the page's BreadcrumbList JSON-LD. FAQ JSON-LD must match the visible FAQ text.
- Business JSON-LD: the full LocalBusiness lives on the homepage with `@id` `https://carolinacleaningboys.com/#business`; other pages point at that id.
- `js/mobile-bar.js` = phone bar (Call / Text / Free Quote) on every normal page except What to Expect; not on lp/. Hides while the form is on screen (`body.ccb-form-in-view`).
- Footer `.footer-areas` town list is the same block on every page: change it everywhere together.

**Clarity round 2 + reviews by service + commercial pages (2026-12-15):**
- **Reviews must match the page's service (Zach's rule).** Window pages show window reviews, roof pages roof reviews, and so on: `.win-reviews` block above the FAQ on all 6 service pages, 3 cards on each `lp/` service page, labelled cards on lp/quote, `reviews.html` grouped with anchors `#windows #house-washing #driveways #roofs #gutters #decks-fences #more`. Never add a review that doesn't mention that service.
- **Form errors:** `ccbValidateSection` in js/quote-form.js marks EVERY missing box at once (`.ccb-field-error` under the box, `.ccb-bad`, one summary line). No more pop-up alerts. Enter/Go in step 1 or 2 = Next.
- **Before/after drag slider (2026-12-20):** homepage, Why Choose section (`.why-proof`, classes `ccb-ba*`), photos in `images/work/before-after/`. Its CSS is inline on the page on purpose (browsers hold style.css for 4 hours). The invisible range input is 32px wider on each side than the photo and its thumb is a full-height strip: that is what makes it draggable on iPhones and keeps the bar under the finger. Three more approved pairs (vinyl house washes only) are in `misc/renders/for-website/before-after-slider/`.
- **"Sent" / "didn't send" messages sit right above the button that was tapped (2026-12-19)** and scroll into view (`ccbPlaceMessage` in js/quote-form.js; `ccbShowError(msg, true)` + `ccbShowSuccess` on the 7 lp/ pages). They used to land off screen on phones, so a failed send looked like nothing happened. Never append them after the form.
- **Autofill:** every field in all 46 forms has `autocomplete`/`inputmode`; State is a dropdown (NC first). Google's address box turns autofill off on the street field; `ccbKeepAddressAutofill` turns it back on for touch screens only. Residential is preselected (Commercial on `/commercial/`). Keep these attributes when adding a form.
- **Ad/analytics scripts** (Google tag, Meta, OpenAI) load through `window.ccbLater` at the top of every page: 3 s after load, or 1.5 s after the first tap/scroll. Clarity does the same in analytics-config.js. Google Maps loads on form step 2 only (the eager tag on 5 service pages was removed).
- **lp/quote:** phones show only headline + review count above the form; `data-src-phone` on a `<video>` = smaller file under 900px wide (lazy-video.js); reviews are a swipe row with arrows, each review once.
- **Commercial:** `/commercial/`, `/commercial/property-managers/`, `/commercial/hoas/`, `/commercial/restaurants-retail/` (`data-form-source="commercial_page"`). Zach confirmed 2026-12-15: recurring plans, multi-property quotes, before/after photos after every job, after-hours work, proof of insurance on request. No HOA jobs in the CRM yet: don't claim any. Only businesses already on our-work.html are named.
- **All lp/ pages are noindex, follow** (Zach 2026-12-15). New town pages: `/locations/washington/` and `/locations/chocowinity/` (35 and 20 completed jobs).
- **Window scope (Zach 2026-12-15):** a standard cleaning = outside glass + trim. Inside glass, taking screens out and putting them back, washing screens, and tracks/sills are each a SEPARATE charge. Never write that they're included.
- **Consent text:** the SMS consent span on every form carries `data-nosnippet` so Google doesn't quote it in results. Keep it on new forms; never change the wording.
- **Photo alt text** on town pages describes what is in the photo (2026-12-15). `images/locations/*.webp` are photos or maps of the towns, not our work.
- **Window price range = $150 to $750** (Zach 2026-12-15; was $100 to $500).
- **Clarity baseline for lp/quote (before this change):** 480 mobile views, ~6% start the form, 18 submits, 47 Next taps for ~28 starters. Compare 2 weeks after it goes live.

**Quote form layout (2026-11-30, Clarity fixes; CSS at the end of style.css, logic in js/quote-form.js):** the 3 steps share ONE grid cell (`#leadForm{display:grid}`, inactive steps `visibility:hidden`) so the form is always as tall as its tallest step (no layout shift when Next/Back is tapped). Back/Next/Submit are `position:sticky` at the bottom on phones and short windows (<=768px wide or <=760px tall); `.hero{overflow:clip}` is needed so that works on the homepage (sticky breaks inside `overflow:hidden`). On lp/quote the fixed phone bar `.q-sticky` hides whenever any part of the form is on screen, so the two never show together; `body.ccb-form-in-view` hides the floating quote and back-to-top buttons for the same reason. After Next/Back the card scrolls to its top and focus moves into the step (text boxes only get focus with a mouse; touch screens focus the step container so no keyboard pops up).

**Quote form (standardized 2026-10-14):** every #leadForm page has the same steps: 1 contact (property type, name, email, phone, SMS consent directly under phone - unchecked, optional; wording shortened 2026-11-28 (no-sharing sentence kept in full: Telnyx checker needs it) and identical on all 37 forms. It must match CRM `src/lib/consent/website-consent-text.ts` (stored as evidence on every opt-in) and the 10DLC campaign C6IM5XD: change all three together, CRM first), 2 property + service (street, city, state, services, optional window questions), 3 details (how did you hear, notes, submit). Page-specific bits stay in the HTML: hidden `_subject`, city default on town pages, the service pre-ticked on service pages. The logic is in `js/quote-form.js`. The 7 `lp/` pages keep their own single-step form and flat payload (different design on purpose).

**Performance rules (Lighthouse audit 2026-10-14; keep these or the gains come back undone):**
- **Videos never download on page open.** Write every `<video>` as `data-src="..." preload="none"` plus a `poster`, and load `/js/lazy-video.js` (defer) on the page. It sets the real `src` when the video is within 200px of the screen (web.dev/articles/lazy-loading-video). A plain `src=` makes every visitor download the full file (the Greenville page was 8.2 MB before; 1.0 MB after).
- **Encode new videos small:** `ffmpeg -i in.mp4 -vf scale=540:-2 -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart -an out.mp4` (540 wide, no audio, playback index at the start). Videos are shown at most ~315x560; 1080p originals were 7-9 MB, encoded ones 1-3 MB.
- **Reserve space for media** (width/height or CSS aspect-ratio) or the page jumps while loading. The phone hero video needs `width: 300px` (rule at the end of style.css); without it the soft washing page's layout-shift score was 0.525 (Google's "good" is under 0.1).
- **Preload the hero image** when it's a CSS background or a video poster: `<link rel="preload" as="image" href="..." fetchpriority="high">` in the head (all pages with a background or video hero have one). Without it the browser finds the image ~1s late.
- **Size images for how they're shown.** Town pages' menu logo is `images/logo-nav.png` (440px copy of logo-1200.png; the 1200px file is 352 KB). Footer partner logos are stored 136px tall (shown 34px). Window ad page photos use `*-600.webp` copies (shown max 286px). Measure the displayed size before resizing; don't shrink heroes that stretch across tall phone screens.
- Footer links use `#c4e0f2` (WCAG AA contrast, even inside the 0.85-opacity footer). Don't revert to the darker blue.
- **The Meta Pixel is deferred** (2026-10-16, Zach approved): the snippet on every page loads fbevents.js on the first scroll/tap/key press or 3s after page load. fbq still queues init/PageView/Lead immediately, so events aren't lost. Keep this when adding pages (copy the snippet from an existing page). Homepage median 77 -> 91. Headless/automated browsers never send Meta events, so test the fbq queue, not network requests.
- **Meta "Lead" = a successful form submit ONLY, always with the shared `eventID`** (sha256 of email, else digits-only phone; the CRM's server event uses the same id). Phone/CTA taps send Meta **`Contact`** (brand-awareness LP, changed 2026-10-28; since 2026-12-28 they send Google Ads no conversion): a Lead with no eventID can never be deduplicated and inflated Meta's Lead count. Meta also has a "Business connected" web-only Conversions API (Nick, 2026-05-31) that mirrors every pixel event server-side, so Events Manager's raw "server" count ≈ browser + CRM; that is expected. To compare against reality, use the CRM's `rate_limits` keys `leads_web:ip:1h:*` (one hit per real form POST).

## Landing Pages (`lp/`)

Standalone, self-contained pages for paid traffic (Google/Meta ads) — not part of the standard site nav/footer template. Built from Claude Design HTML exports living in `Landing Pages/` (a zip per landing page, e.g. `Pressure Washing.zip`, plus its unpacked contents in a matching `Landing Pages/_extracted*/` folder), kept as their own premium visual style rather than flattened into the old site template. **`Landing Pages/` is source material only — it is not deployed.** The live, editable version of each page is under `lp/<name>/index.html`; that's the file to change if you want the ad-facing page itself to change.

**URL structure:** each page lives at `lp/<name>/index.html` (2 levels deep), so GitHub Pages serves it at the clean, extension-less URL `carolinacleaningboys.com/lp/<name>` — no `.html` in the address bar. Because these files are 2 levels deep (not 1, like the old `landing/<name>.html`), every root-relative asset reference uses `../../` (e.g. `../../style.css`, `../../images/...`, `../../index.html`, `../../privacy-policy.html`), not `../`. The `<link rel="canonical">` and `og:url` tags point to the clean URL (`https://carolinacleaningboys.com/lp/<name>`, no `.html`), matching what's actually in the address bar.

Each page:

- Inlines its own `<style>` block (own color tokens matching the exported design, e.g. `pressure-washing` uses `#3F647F` / `#6FAFD8` / `#2E4F66` / `#F4EFE9` / `#FF6B35`→`#F7C531`) — does not link `style.css`.
- Still uses real brand assets: Bevan + Libre Baskerville fonts, real logo files from `images/`, and real job photos from `images/work/<category>/` (not the export's placeholder `<image-slot>` blocks).
- Real before/after pairs exist in `images/work/`: alt text says "Before ... " / "After ...", e.g. `pressure-washing/pressure-washing-16.webp` + `-17.webp`, `driveway-concrete/driveway-concrete-06.webp` + `-07.webp`. Check alt text sitewide before picking a pair — most `work/` images are single shots, not matched pairs.
- Reviews are pulled verbatim (text + first name + last initial) from `index.html`'s `.reviews-carousel` block — never invent review copy.
- Form field `name`s match the CRM's `/api/leads/web` zod schema exactly: `first_name, last_name, email, phone, address, city, state, zip, service_type, message, sms_consent, company_website` (honeypot), plus hidden `utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, gbraid, wbraid`.
- Submits with a normal (not `no-cors`) `fetch()` POST so the real success/error JSON can be read and shown to the user. **This requires the CRM's `/api/leads/web` route to send CORS headers** (`Access-Control-Allow-Origin` for `carolinacleaningboys.com`, plus an `OPTIONS` handler) since the static site and the CRM are different origins — see `CRM/src/app/api/leads/web/route.ts`.
- On success, fires the same Meta Pixel `Lead` (SHA-256-hashed email/phone eventID) + Google Ads conversion (`AW-17822819353/JIJRCJvpxuwbEJnIyrJC`) that `index.html` fires.
- The ad click comes from `js/attribution.js`: it fills the hidden UTM/click-ID inputs and `landing_page` on load, and the form calls `ccbAttribution.fillInputs()` again at submit. These pages send flat fields, not the nested `attribution` object of the shared form. `landing_page` is the page the ad click landed on, or the current page when there is no ad.
- **Attribution lifetime + Meta cookies (2026-11-02):** `ccb_attribution` expires **90 days** after the click (was 30 days). Every lead POST to `/api/leads/web` (`js/quote-form.js` and all 7 `lp/*/index.html`) also sends flat `fbc` and `fbp` fields, read from the `_fbc`/`_fbp` cookies at submit time; if `_fbc` is missing but an `fbclid` is known (URL, hidden input, or saved attribution) `fbc` is built as `fb.1.<captured_at or now>.<fbclid>`. Missing values are omitted; wrapped in try/catch so a submit is never blocked.
- Always run `node scripts/check-form-scripts.js` after editing — same silent-form-death risk as every other page (see above).

- **`scripts/check-form-scripts.js` also fails on a page that lost its stylesheet (2026-12-15).** A generated edit cut the whole `<link>`/`<style>` block out of `services/window-cleaning.html` and every script check still passed; only opening the page showed it. After any scripted edit to many pages, open a few in a browser.

- **GA4 events go to BOTH properties (2026-12-19).** The Google tag feeds G-WTNJTD8VC9 (older, has the history) and G-DZ9MM0LCKZ (made 2026-10-17). Our own events used to go only to the older one, so the newer one showed no leads. `GA4_IDS` in `js/analytics-config.js` lists both; when one is detached in the Google tag settings, remove it there. `phone_click` and `text_click` carry `location` (phone_bar, menu, header, footer, form, hero, page).
- **Headings split into styled spans need a real space between the spans** (`</span> <span`), or Google reads "PressureWashing" (fixed on 5 service pages 2026-12-19).
- **GA4 `generate_lead` (2026-12-15).** Sent by `js/analytics-config.js` with `service`, `town`, `form_id`, `page_type`, once per page load, only after the CRM confirms the lead. It is the one to mark as a key event (`form_submit_success` stays for history). Never add name, phone, email or street to it.
- **Landing page for non-ad visitors (2026-12-15).** `ccb_attribution` is only saved when the address has an ad click ID or utm_. `js/analytics-config.js` now also saves `ccb_first_page` (30 days, first page wins) and `js/quote-form.js` uses it only when there is no ad landing page. `js/attribution.js` reads it too.

**Ad-click capture (2026-12-26, `js/attribution.js`; replaced five inline copies that could put two ads on one lead):**
- **The newest ad click replaces the older one whole.** Tags from two clicks or two platforms are never combined, and other platforms' tags are also taken out of the `landing_page` that is sent, because the CRM reads tags from there as well.
- **90 days count from the click.** Page views, reloads, Back and bookmarks of the same ad link don't extend it. Real click dates come from `_gcl_aw` / `_fbc` when the saved date is wrong.
- A tagged link that is not an ad (`utm_medium=organic`, email...) never replaces a live ad click. Any click ID counts as an ad, including the `fbclid` Facebook adds to ordinary posts.
- **Saved in two places:** localStorage `ccb_attribution` (last touch, same flat shape as before) + `ccb_first_touch`, and the cookies `ccb_attr` + `ccb_attr_first`. The forms read the address again at submit, so blocked storage still works on the page the ad opened. Safari can delete script-made cookies and storage after about 7 days without a visit; nothing on this site can prevent that.
- The shared form's `attribution` object also carries `channel`, `gad_source`, `gad_campaignid`, `utm_id` and `first_touch`. The CRM reads the `gad_*` ones for the lead source and ignores the others today. Don't add a key called `platform` or any CRM field name: the CRM merges this object over the form's fields.
- If the file fails to load, both kinds of form still send the lead (`ccbGetAttribution` in `js/quote-form.js` has the old fallback). Keep that.
- **No star rating schema (2026-12-15).** `aggregateRating` and `review` were removed from all LocalBusiness/Service schema: Google does not show stars for reviews a business posts about itself. Visible reviews stay. Don't add it back.
- **Every site footer has `.footer-find`** (Google profile + Facebook). The lp/ pages don't, on purpose.
