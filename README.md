# Kohir Mattresses: demo site

A one-page site for Kohir Mattresses, a mattress factory in Uppal, Hyderabad. Plain HTML, CSS and JavaScript. No framework, and nothing to install to host it: GitHub Pages serves this folder as it is.

## What is on the page

1. **Hero journey** (drawn live in code, no video): 2:47 am in a Hyderabad bedroom, down through the latex, HR foam and bonded core, back up to sunrise, ending on "Who is this for?" with four buyer types.
2. **Our honest pick** for the chosen buyer, with who it is not for.
3. **Layer explorer** in 3D: drag to turn, slide to pull the layers apart, tap a layer to read what it does. It falls back to Kohir's own spec render where 3D isn't available.
4. **Three-tap quiz** that ends on one model and its price range.
5. **Size and price**: every model, Kohir's seven sizes or custom inches, one plain price.
6. **Factory, proof, the gift flow for parents, the FAQ and one final WhatsApp button.** On phones, a WhatsApp bar stays at the bottom.

Every WhatsApp button opens a pre-filled message carrying the model, size and buyer type the visitor picked.

## Changing prices, sizes or terms

Edit `products.json`. The page reads it on every load, so a price change shows up on reload. Anything marked `"confirm": true` is treated as unverified: its price shows as "Price on WhatsApp for your size".

Then refresh the copy baked into `index.html` (used for the first paint, search engines and opening the file directly):

```bash
python3 tools/build.py
```

The FAQ answers live in `index.html`. `tools/build.py` copies them into the FAQ schema.

## Tracking

Paste the IDs into `window.KOHIR_CONFIG` near the top of `index.html`:

```js
window.KOHIR_CONFIG = { GA4_ID: "G-XXXXXXX", META_PIXEL_ID: "1234567890" };
```

Events: `whatsapp_click` and `call_click` (Meta: Contact), `configurator_used` (Meta: CustomizeProduct), `quiz_completed`, `persona_chosen`, `directions_click`, `language_switched`, `explorer_model`, `layer_tapped`, `exit_nudge_shown`. All of them are pushed to `dataLayer` too.

## Ad landing links

Add `?for=` to send each ad's audience to a page that is already set up for them:

| Link | Opens with |
|---|---|
| `?for=back` | "Wake up without the stiffness." Blue Morning |
| `?for=parents` | "Better mornings for Amma and Papa." Blue Morning |
| `?for=couple` | "The first big thing you buy together." Softy |
| `?for=diwan` | "Cut to the inch." Extreme |

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `products.json` | Prices, sizes, layers, buyer types, terms |
| `assets/css/site.css` | All styles |
| `assets/js/hero.js` | The night-to-morning hero, drawn on a canvas |
| `assets/js/app.js` | Everything else: data, quiz, prices, WhatsApp links, tracking, languages |
| `assets/js/explorer.js` | The 3D explorer (built from `tools/explorer.src.js`, loaded only near that section) |
| `assets/vendor/` | GSAP, ScrollTrigger and Lenis, loaded after the page is ready |
| `assets/fonts/` | Fraunces, Atkinson Hyperlegible Next, IBM Plex Mono, plus Telugu and Devanagari heading subsets that load only when someone switches language |
| `llms.txt`, `robots.txt`, `sitemap.xml` | For search engines and AI assistants |
| `tools/` | `build.py` (inlines data, logo and schema), `build.sh` (also rebuilds the 3D bundle with esbuild) |

## Honesty rules this site keeps

No invented reviews, no countdown timers or "only 3 left", no cure claims, no competitor names, one price per size with no slashed MRP. Spots waiting on real material from Kohir carry a small "Demo" tag. The footer says the illustrations and 3D views were drawn for this site.
