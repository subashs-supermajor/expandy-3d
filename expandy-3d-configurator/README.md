# EXPANDY 3D Configurator

An interactive 3D product configurator for the **EXPANDY Shower Curtain Liner System**, built with React, Vite, Three.js, React Three Fiber and Drei. It runs on its own for development and builds to three static files for a Shopify theme.

Customers can rotate and zoom the product and choose:

- **Colour**: Clear or White
- **Curtain style**: No Curtain, SEMI (68"), FULL (78")
- **Pattern**: 15 decorative patterns (only with SEMI or FULL)

The price updates with the curtain style, and **Add to cart** adds the exact matching Shopify variant.

---

## 1. Run it locally

Requires Node.js 20 or newer.

```bash
cd expandy-3d-configurator
npm install
npm run dev
```

Open http://localhost:5173.

| URL | What it shows |
|---|---|
| `/` | Normal configurator with the mock product (every combination purchasable) |
| `/?debug=1` | Adds the mesh-mapping panel (lists the GLB node names, see section 3) |
| `/?mockCatalog=current` | Mock product with only the 12 variants in the dev store today. Patterned curtains show "no matching variant" and cannot be added |
| `/?model=./models/expandy.glb` | Loads another GLB (any URL). Here: the light product-only model |
| `/?room=0` | Hides the built-in bathroom around the product |
| `/?schematic=0` | Hides the built-in preview model, so a missing GLB shows only the "3D model will be available soon." placeholder |

Other commands:

```bash
npm run build          # standalone site      -> dist/
npm run build:shopify  # Shopify theme assets -> dist-shopify/
npm run preview        # serve dist/ locally
npm run model:bathroom # rebuild public/models/expandy-bathroom.glb (v03 + full bathroom, compressed)
npm run model:build    # regenerate public/models/expandy.glb from src/three/expandyModel.js
```

---

## 2. Project structure

```
expandy-3d-configurator/
├── public/
│   ├── models/expandy-bathroom.glb  <- default model (v03 + full bathroom, compressed)
│   ├── textures/patterns/           <- add pattern textures here
│   ├── renders/                     Gallery images (+ thumbs/), made with ?renders=1
│   └── images/favicon.svg
├── shopify/sections/
│   └── expandy-configurator.liquid  <- ready-made Shopify section
├── src/
│   ├── components/                  UI (Header, ProductViewer, ViewerControls, ConfigurationPanel,
│   │                                ColorSelector, CurtainStyleSelector, PatternSelector,
│   │                                PriceSummary, AddToCart, ImageGallery, ShotViewer, PanoramaPanel,
│   │                                CartNotification, MockCartDrawer, ...)
│   ├── three/
│   │   ├── ModelConfiguration.js    GLB mesh-name mapping, curtain visibility, camera   <- edit for the real model
│   │   ├── ModelMaterials.js        Clear / White / curtain materials
│   │   ├── ModelLoader.jsx          GLB loading, fallback and error handling
│   │   ├── ViewerEnvironment.jsx    Lighting and post-processing
│   │   ├── useBathroomFixtures.js   Live mirror reflection and tub drain
│   │   ├── MirrorReflector.js       Planar mirror (clipping-plane reflector)
│   │   ├── CameraRig.jsx            Responsive framing, reset, zoom
│   │   ├── renderShot.js            Stills through the viewer's pipeline (gallery, 360° faces)
│   │   ├── panorama.js              360° viewpoints and equirectangular capture
│   │   ├── useModelConfiguration.js Applies colour / style / pattern to the model
│   │   ├── meshRegistry.js          Finds the mapped meshes in the GLB
│   │   ├── patternTextures.js       Texture loading and generated temporary patterns
│   │   ├── expandyModel.js          The EXPANDY product built to the real dimensions (source of expandy.glb)
│   │   ├── bathroomSet.js           Built-in alcove used with the product-only model
│   │   ├── bathroomExtras.js        Walls, door, window, toilet, mirror, sink, plant added to v03
│   │   ├── bathroomProps.js         Towel bar and towel, basket and rolled towels, bath mat, toilet roll, soap pump
│   │   ├── fabricSurfaces.js        Terry, bath-mat pile and wall-paint detail (in the browser)
│   │   ├── useTweens.js             Smooth option transitions (TRANSITION timings)
│   │   └── useCutaway.js            Open front (hides the door wall), solid room shells, optional cutaway
│   ├── data/
│   │   ├── productOptions.js        Product copy, options, PRICES   <- edit prices here
│   │   ├── patterns.js              15 patterns -> texture files + Shopify option values
│   │   ├── gallery.js               The 62 gallery images (names, labels, tabs)
│   │   └── shopifyVariants.js       Shopify option-name mapping + mock variants
│   ├── services/
│   │   ├── variantResolver.js       Matches a selection to a real variant
│   │   └── shopifyCart.js           Mock cart and Shopify Ajax Cart API
│   ├── hooks/                       useConfigurator, useCart, useProductData, useFullscreen, useRenderStudio
│   ├── config/runtimeConfig.js      Runtime settings (mode, model URL, texture URL, ...)
│   ├── styles/                      global.css, configurator.css, responsive.css
│   ├── App.jsx
│   └── main.jsx                     Mounts into [data-expandy-configurator]
├── scripts/build-bathroom.mjs       v03 + bathroomExtras.js -> expandy-bathroom.glb (WebP + Meshopt)
├── scripts/build-model.mjs          Exports expandyModel.js to public/models/expandy.glb (Meshopt-compressed)
└── vite-plugins/assetManifest.js    Detects which model/texture files exist in public/
```

---

## 3. The 3D model

### What ships

| File | What it is |
|---|---|
| `public/models/expandy-bathroom.glb` (2 MB) | **Default.** Your v03 model plus the rest of the bathroom (side and back walls with tiled skirting on the floor's 60 cm grid (also along the front wall either side of the alcove), door, frosted window, close-coupled vitreous-china toilet (sculpted pedestal and elongated bowl, cistern on a rear deck, soft-close seat and lid on chrome hinges, dual-flush button), toilet roll on its holder, mirror, vessel sink and faucet, snake plant, towel bar with a draped towel, lidded seagrass basket (braided loop handle) with two rolled towels on the lid, two-drawer vanity fronts, a chrome pop-up drain in the vessel sink, tufted bath mat, amber-glass room spray on the shelf), compressed with WebP textures and Meshopt geometry. Built by `npm run model:bathroom`. |
| `public/models/EXPANDY_configurator_v03.glb` (7.4 MB) | Your original v03 file, the source of the default model. Never modified. |
| `public/models/expandy.glb` (318 KB) | A light product-only model, built from `src/three/expandyModel.js` with `npm run model:build`, shown in the built-in bathroom. Open `/?model=./models/expandy.glb`. The viewer also builds it in the browser if the GLB fails to load. |

To change the bathroom, edit `src/three/bathroomExtras.js` and run `npm run model:bathroom`. Pieces whose material is named `USE:<name>` take the v03 material of that name (`USE:M_Wall_Paint` and so on), so new walls match the original exactly. If you export a new v03 file, keep its name (or change `inFile` in `scripts/build-bathroom.mjs`) and run the script again.

All files use the same space: metres, floor at y = 0, the rod along x at about y = 2.0, the shower towards -z. A GLB exported differently can be fitted with `MODEL_PLACEMENT` (`normalize`, `offset`, `rotationY`).

The viewer has four camera views (`CAMERA_VIEWS`): Front, Side (an angle from the open front along the left wall), Inside the shower, and an Expander close-up. A fifth tab, **360°**, shows real 360° panoramas of the current configuration from three spots (Room, Entrance, In the shower; `VIEWPOINTS` in `src/three/panorama.js`). Each of the six cube faces is rendered through the viewer's own pipeline (`src/three/renderShot.js`: the same lights, shadows, ambient occlusion, tone mapping and anti-aliasing as the 3D view), then the faces are joined into a standard 2:1 equirectangular image (4096 × 2048, or 2048 × 1024 on phones). Like the 3D model, the room stays open at the front: the door wall is not shown. In the panel you drag to look around and scroll to zoom. The panorama is rendered again whenever an option changes. The room is open at the front: the door wall is always hidden (`SCENE.openNodes`); the ceiling and every other wall stay put and are solid from both sides (`SCENE.solidShellNodes`), so nothing pops in or out as you orbit. You can orbit all the way round and look down from above, but never from below the floor (`CAMERA_LIMITS.outside`, `SCENE.cameraBounds.minY`). Walls, ceiling and the tub are solid to the camera (`SCENE.cameraBounds`: the building as one solid box, with the room and the alcove above the tub as open air): zooming stops 6 cm short of a surface, and orbiting slides along it, so the camera never ends up behind the tub's back wall or inside a wall. Only the cloth (curtain and liner) can be zoomed through, into the shower. (A line-of-sight cutaway is still available: set `SCENE.cutawayNodes`.) Zoom goes right up to things (down to 10 cm), towards whatever is under the pointer (`zoomToCursor` in `CAMERA_LIMITS.outside`). While the model downloads, the viewer shows only the loading bar. The built-in placeholder room is drawn only if the model is missing or fails twice, because a failed download is retried once. `npm run model:bathroom` writes the model to a temporary file and swaps it in, and the dev server reloads the page once the file has settled. Local models are loaded with their version on the URL (`?v=`, from the file's size and date), so after `npm run model:bathroom` the browser never shows a stale cached model. From outside, the room sits in a solid building shell: thick walls and a flat roof, 4 mm outside the room's own walls (`SHELL` in `src/three/bathroomExtras.js`). Because of that, nothing fixed to a wall (skirting, mirror, window frame, tub rim) can flicker against a wall's back face. The camera's near plane scales with the orbit distance (`CAMERA.nearPerMetre`), which keeps depth precision when you are far out, and the build sets v03's alcove returns 2 mm back from the tiled side walls they used to share a face with.

Option changes play out smoothly (`src/three/useTweens.js`, timings in `TRANSITION`): Clear/White cross-fades the expander and liner, a curtain unrolls down from the rod (and rolls back up when you pick No Curtain, or stretches between SEMI and FULL), and patterns cross-fade on the fabric. With the system's "reduce motion" setting on, changes are instant.

### Images (gallery)

Under Add to cart, an **Images** section shows a rendered photo of every look, in three tabs: **No curtain** (the liner alone, Clear and White), **SEMI 68"** and **FULL 78"** (all 15 curtain styles at that length, for the liner colour chosen with the Clear / White toggle). The tab and liner follow the current selection. Clicking a photo shows it large in the viewer, with previous / next (or the arrow keys), **Show in 3D** (applies that look) and close (Esc, or any view tab). The list of images is `src/data/gallery.js`: 62 in all (2 + 2 × 2 × 15), as `public/renders/<name>.webp` (1600 × 1000) plus `public/renders/thumbs/<name>.webp` (480 × 300), named `no-curtain-<colour>` or `<semi|full>-<colour>-<pattern id>`. The section lists only images that exist, and hides itself if there are none.

To render them again (after changing the model, a pattern or the lighting), run `npm run dev` and open `http://localhost:5173/?renders=1`. The page steps through every look, renders each from the Front view and saves it through the dev server (`/__expandy/renders`, dev only), then reloads. `?renders=missing` renders only the missing ones. It takes about two minutes.

### Lighting and realism

`src/three/ViewerEnvironment.jsx` (`LIGHTING`) sets the look:

- interior image-based light from three.js's `RoomEnvironment` (generated locally, no HDR download);
- a warm window key light from the upper left with soft shadows, a cool fill, and a floor bounce that lifts the ceiling;
- ambient occlusion (N8AO), neutral tone mapping (curtain colours stay true) and SMAA, via `@react-three/postprocessing`. Phones get half-resolution AO and smaller shadow maps.

The curtain keeps the fabric detail authored in the GLB (v03's linen-weave normal map and sheen), and every pattern texture is printed with linen threads, so prints read as cloth. Sheen is capped (`CURTAIN_TEXTURE.maxSheen`) so dark prints such as burgundy stay rich. Texture orientation is detected from the curtain's UVs, so glTF-convention meshes (v03) and three.js-convention meshes both show patterns the right way up. The Block patterns follow the product: light upper two-thirds, dark lower third.

Clear vinyl (expander and liner) gets soft vertical folds from a generated normal map (`wrinkle` in `PRODUCT_MATERIALS`; planar UVs are added at runtime to meshes that have none) and reflects the room at its own strength, so the clear film is visible like in the product photos. The expander's seams are clear vinyl too; the hooks are chrome and the pegs satin-silver grommets (`material: 'chrome'`, `finish` in `MESH_ROLES`).

Live fixtures (`src/three/useBathroomFixtures.js`, settings in `FIXTURES`): the mirror above the vanity is a real planar reflection (`src/three/MirrorReflector.js`), re-rendered from the mirrored camera whenever the view changes, so it shows whatever is opposite at any angle, including the door wall the open front leaves out. It renders only while the mirror is on screen. The tub has a chrome drain with a grate, placed on the tub floor under the valve end. The ceiling light's frosted bulbs glow warm and each throws a soft, short-range halo on the ceiling (`FIXTURES.ceilingLight`).

The toilet is glazed vitreous china (clearcoated porcelain, `M_Vitreous_China`), and the vanity plant is a modelled snake plant (banded, yellow-edged leaves coloured per vertex) that replaces v03's flat-leaf plant when `npm run model:bathroom` builds the GLB. The same build swaps v03's simple towel, bar, basket, towel rolls and shelf jar for modelled ones (`src/three/bathroomProps.js`): a thick towel draped over a chrome bar with soft folds and a woven band, a coiled and stitched seagrass basket, rolled towels with spiral ends, a tufted bath mat, a toilet roll with its core and a hanging sheet, and a stoneware soap pump. In the browser, `src/three/fabricSurfaces.js` gives the towels terry loops and sheen, the mat a soft pile, and tones v03's stucco wall texture down to a smooth painted finish.

The Front view is straight on and framed to the whole alcove (rod to floor, both sides) at any viewer shape (`CAMERA_VIEWS.front.framing`).

### Using another GLB

1. Copy it to **`public/models/`** and set `modelUrl` in `src/config/runtimeConfig.js` (or load it with `?model=<url>`). Draco- and Meshopt-compressed files are supported.
2. Open **http://localhost:5173/?debug=1**. The *Mesh mapping* panel and the browser console list every node in the file and show which role each one matched.
3. Add the node names to `MESH_ROLES` in **`src/three/ModelConfiguration.js`**. A role can list several names; the defaults already cover both bundled files:

   ```js
   expander:    { names: ['Expander', 'Expander_White'],          material: 'product' },
   liner:       { names: ['Liner', 'Liner_White'],                material: 'product' },
   buttonholes: { names: ['Buttonholes', 'Liner_Buttonholes'],    material: 'product' },
   curtainSemi: { names: ['Curtain_SEMI'],                        material: 'curtain' },
   curtainFull: { names: ['Curtain_FULL'],                        material: 'curtain' },
   rod:         { names: ['Rod'],                                 material: 'keep' },
   hooks:       { names: ['Hooks', 'Hoops'],                      material: 'keep' },
   ```

   - A name can be a mesh or a group; every mesh inside a matched group belongs to the role.
   - `material: 'product'` gets the Clear/White material; `'curtain'` gets the selected pattern; `'keep'` leaves the GLB's own material.
   - Only the expander, liner, buttonholes and splash guards become Clear/White. The curtain and hardware are never touched by the colour option.
   - Missing names are skipped; nothing crashes. Unmatched meshes are listed in the debug panel.
   - **Only one curtain?** If the file has just one of `Curtain_SEMI` / `Curtain_FULL` (or a single mesh in the `curtain` role), that mesh is shown for both styles and stretched to 68" or 78", keeping its hem in place. `CURTAIN_AUTHORED_LENGTH` says how long each role is modelled.
   - **Own room?** If the file has walls/floor (`SCENE.ownRoomNodes`, e.g. `wall_back`, `tubfloor`), the built-in bathroom is hidden automatically.

When the GLB is missing (or fails to load), the viewer shows **"3D model will be available soon."**. With `schematicPreview` on (the default here), the same model is then built in the browser from `expandyModel.js`, so every option still works. The Shopify section has it off by default.

---

## 4. Adding the pattern textures

1. Put the files in **`public/textures/patterns/`** with the names in `src/data/patterns.js` (for example `dotted-sage.jpg`, `ombre-blue-denim.jpg`, `block-pink-burgundy.jpg`).
2. They are picked up automatically, for both the swatch thumbnail and the 3D curtain. Patterns without a file keep their generated temporary texture.
3. Tune each pattern in `patterns.js` → `texture`:
   - `repeat: [u, v]`: tiles across the curtain (assumes curtain UVs span 0–1 across its width),
   - `rotation` (radians), `offset`,
   - `wrap: 'repeat'` for seamless tiles, `'clamp'` for full-panel designs (Ombre, Block).
   - If the real curtain's UVs need a different scale, change `CURTAIN_TEXTURE.repeatMultiplier` in `ModelConfiguration.js` once instead of editing all 15 patterns.

Recommended: seamless square tiles at 1024–2048 px (JPG/WebP); full-panel images for Ombre/Block at about 1024 × 1100 px.

---

## 5. Prices

All prices live in **`src/data/productOptions.js` → `PRICING`** (in cents):

| Curtain style | Reference price |
|---|---:|
| No Curtain | $42.50 |
| SEMI | $57.50 |
| FULL | $59.50 |

Clear and White cost the same, and the pattern does not change the price. **These are development reference prices.** Inside Shopify, the price shown is the **matched variant's real price**; the reference price is only shown (and labelled as such) when no variant matches.

---

## 6. Shopify variants

### How matching works

`src/services/variantResolver.js` reads the product's real variants and looks for the one whose options equal:

| Option (name in Shopify) | Value |
|---|---|
| `Color` | `Clear` / `White` |
| `Curtain Style` | `No Curtain` / `SEMI` / `FULL` |
| `Pattern` | `No Pattern` for No Curtain; otherwise the pattern's `shopifyValue`, e.g. `Dotted Sage`, `Ombre Blue Denim`, `Block Pink / Burgundy` |

The mapping lives in `src/data/shopifyVariants.js` (`SHOPIFY_OPTION_MAP`, with aliases such as `Colour`) and `src/data/patterns.js` (`shopifyValue`). Option names are compared case-insensitively; values must match exactly, apart from capital letters and surrounding spaces.

**No variant ID is hardcoded.** If nothing matches, the configurator shows *"This configuration is not available to purchase yet"*, lists the values it looked for, and disables Add to Cart. Line-item properties are never used as a substitute.

### The current development store (12 variants)

Today the store has, per colour: `No Curtain / No Pattern`, `No Curtain / Add the 15 curtain patterns later`, and the same two for `SEMI` and `FULL`. So:

- **No Curtain** (Clear or White) matches `No Pattern` and can be added to the cart.
- **SEMI/FULL + any pattern** has no matching variant yet, so it is blocked with a clear message. Run `?mockCatalog=current` locally to see exactly this.

### To finish the pattern variants

For each colour × (SEMI, FULL), create one variant per pattern with `Pattern` set to the pattern's `shopifyValue` (60 variants, plus the 2 No Curtain ones: 62 in total). If you prefer different value text, change `shopifyValue` in `patterns.js` to match. Nothing else needs to change.

> The `SEMI / No Pattern` and `FULL / No Pattern` variants are never selected by the configurator, because every curtain has a pattern. You can delete them, or tell us if a plain curtain should become a 16th option.

---

## 7. Cart modes

| | `mock` (local) | `shopify` |
|---|---|---|
| Product data | `getMockProduct()` (IDs start with `MOCK-`) | Passed in from Liquid (`{{ product | json }}`), or fetched from `/products/<handle>.js` |
| Add to cart | Local cart in `localStorage`, with a drawer to view/edit it. Clearly labelled; nothing is sent to Shopify | `POST {root}cart/add.js` with `{ items: [{ id, quantity: 1 }] }` |
| After adding | Confirmation toast with View cart | Opens the theme cart drawer (Dawn-style `<cart-drawer>` / `<cart-notification>`), otherwise the configurator's toast; or redirects to the cart, if configured |

The services refuse each other's IDs: the Shopify cart never sends a `MOCK-` ID, and the mock cart rejects real IDs. After a Shopify add, the document receives `expandy:cart:added` (with the cart in `event.detail`) and `cart:refresh`, so non-Dawn themes can update their cart count.

---

## 8. Shopify integration guide

### 8.1 Build the assets

```bash
npm run build:shopify
```

The output in `dist-shopify/` has fixed file names (no hashes) and only relative URLs:

```
expandy-configurator.js     (~1.35 MB, ~380 KB gzipped: React + Three.js)
expandy-configurator.css
```

There is no font file: on Shopify the configurator uses `Inter, Arial, sans-serif` (the store's Inter if it has one, otherwise Arial). The standalone site and the Android app bundle Inter.

### 8.2 Copy them into the theme

Use a **development theme** or a duplicate of the live theme.

- **Shopify CLI:** copy the two files into the theme's `assets/` folder, copy `shopify/sections/expandy-configurator.liquid` into `sections/`, then `shopify theme dev` (or `shopify theme push --unpublished`).
- **Admin code editor:** *Online Store → Themes → … → Edit code*. Upload the two files under **Assets**, then create a section `expandy-configurator.liquid` and paste the file contents.

Pattern textures (optional): upload them to **Assets** with the same file names, then tick *Pattern textures are uploaded* in the section settings.

### 8.3 Upload the model

*Content → Files → Upload* `expandy-bathroom.glb`, copy its URL, and paste it into the section's **GLB model URL** setting. (Files are served from Shopify's CDN; theme assets have a smaller size limit, so Files is better for models.) While the setting is empty, customers see "3D model will be available soon."

### 8.4 Add the section to the product page

*Customize → Products → (EXPANDY template) → Add section → EXPANDY 3D configurator.* Consider assigning the EXPANDY product its own template, and hiding the theme's default product form there so there is only one Add to Cart.

### 8.5 What the section passes in

The section renders a mount element with a JSON config (see `shopify/sections/expandy-configurator.liquid`):

```liquid
<div data-expandy-configurator>
  <script type="application/json" data-expandy-config>
    {
      "mode": "shopify",
      "product": {{ product | json }},
      "modelUrl": {{ section.settings.model_url | json }},
      "texturesBaseUrl": "…/assets/",
      "routes": { "root": {{ routes.root_url | json }}, "cart": {{ routes.cart_url | json }} },
      "currency": {{ cart.currency.iso_code | json }},
      "showHeader": false
    }
  </script>
</div>
<script type="module" src="{{ 'expandy-configurator.js' | asset_url }}"></script>
```

Every option in `src/config/runtimeConfig.js` can be set here. The most useful ones:

| Key | Purpose |
|---|---|
| `mode` | `"shopify"` or `"mock"` |
| `product` / `productHandle` | Inline product JSON, or a handle to fetch |
| `modelUrl`, `modelAvailable` | Model location; `false` shows the placeholder |
| `texturesBaseUrl`, `textureFiles` | Texture folder; `true` = all uploaded, or a list of file names |
| `rendersBaseUrl`, `renderFiles` | Gallery images: the folder holding `<name>.webp` and `thumbs/<name>.webp`; `renderFiles`: `true` = all 62 uploaded, or a list of file names. Leave `renderFiles` out to hide the Images section |
| `dracoDecoderPath` | Self-host the Draco decoder for a strict CSP |
| `afterAdd` | `"drawer"`, `"notification"` or `"redirect"` |
| `initial` | Initial selection, e.g. `{ "color": "white", "curtainStyle": "full", "patternId": "boho-blue" }` |
| `showHeader`, `loadFont`, `schematicPreview`, `debug` | Layout and diagnostics |

The script can be loaded once per page. It mounts every `[data-expandy-configurator]`, re-mounts on `shopify:section:load` (theme editor), and exposes `window.ExpandyConfigurator.mount(element)`. All CSS is scoped to `.ex-root` / `ex-` classes, so it does not restyle the theme. Set `--ex-sticky-top` to clear a sticky theme header.

### 8.6 Test Add to Cart

1. Open the product page in the development theme's preview.
2. Choose **Clear → No Curtain** (this variant exists today). Click **Add to cart**: the theme cart drawer should open (Dawn), or the configurator's confirmation appears. Check `/cart` for the right variant and price.
3. Choose **SEMI + a pattern**: until the pattern variants exist, the panel shows *"no matching product variant"* and the button is disabled. This is expected.
4. In DevTools → Network, the request to `cart/add.js` must send a numeric variant ID, a `properties` object (the chosen Color / Curtain Style / Pattern, plus an internal `_configuratorSelection` key), and the response must be 200. The properties show up on the cart page and carry through to the order; the `_` key is hidden from the customer but visible to the merchant in the order's line item.

### 8.7 Troubleshooting

| Symptom | Check |
|---|---|
| Nothing renders | The `.js` must be loaded with `type="module"`. Look for a 404 on `expandy-configurator.js` (asset name). |
| Unstyled | `expandy-configurator.css` missing from Assets, or the `stylesheet_tag` line was removed. |
| "No Shopify product data was provided" | The section is not on a product template, or `"product": {{ product | json }}` is missing. |
| Every option says "no matching variant" | Option names or values differ from `SHOPIFY_OPTION_MAP` / `shopifyValue`. The message lists the exact values it looked for; compare them with the variant titles in the admin. |
| "The 3D model could not be loaded." | Wrong URL, or a CSP blocking `cdn.shopify.com` / the Draco decoder. Open the model URL directly; self-host the decoder via `dracoDecoderPath`. |
| Model too small, rotated or off-centre | `MODEL_PLACEMENT` (`targetHeight`, `rotationY`) and `CAMERA` in `ModelConfiguration.js`. |
| Colour changes the wrong part / nothing | Mesh names. Run locally with `?debug=1` and fix `MESH_ROLES`. |
| Pattern stretched | Per-pattern `repeat`, or `CURTAIN_TEXTURE.repeatMultiplier`; check the curtain's UVs in Blender. |
| Cart drawer does not open | The theme has no Dawn-style drawer. Listen for `expandy:cart:added` in the theme, or set `afterAdd` to `"notification"`/`"redirect"`. |
| Cart count does not update (non-Dawn) | Update it from the `expandy:cart:added` event (`event.detail.cart.item_count`). |
| 422 error on add | Shopify's message is shown as-is (sold out, quantity limits, variant deleted). |

### 8.8 Recommended alternative: install as a theme app extension

Sections 8.1–8.7 describe the **manual** route: copy two built files and a Liquid section into the theme's own code. There is also an **app route** that needs no manual copying and is versioned/CDN-hosted by Shopify: `../expandy-shopify-app/` (a sibling folder to this project) is a Shopify app whose only extension is a **theme app extension** wrapping this same configurator as an app block.

It reuses this project's build and the same runtime config contract (`src/config/runtimeConfig.js`) — no code in `src/` is duplicated or rebuilt for it.

1. **Build and sync the extension's assets**, from this folder:
   ```bash
   npm run build:extension
   ```
   This runs `vite build --mode shopify` (same as 8.1) and then `scripts/sync-extension-assets.mjs`, which copies the two files into `../expandy-shopify-app/extensions/expandy-configurator/assets/`.
2. **From `../expandy-shopify-app/`**, with the [Shopify CLI](https://shopify.dev/docs/api/shopify-cli) installed and logged in (`shopify auth login`):
   ```bash
   npm run dev      # shopify app dev — links/creates the app on first run, previews on a dev store
   npm run deploy   # shopify app deploy — ships a new extension version
   ```
   No Admin API scopes are requested (`scopes = ""` in `shopify.app.toml`): the extension only reads `{{ product | json }}` from Liquid template scope and calls the public Storefront Ajax Cart API, same as the manual route.
3. **In the theme editor**: Product template → *Add block* → **Apps** → **EXPANDY 3D configurator**. The block exposes the same settings as the Liquid section (GLB model URL from Content → Files, texture/font toggles, after-add behaviour, sticky offset, Draco path) — see `extensions/expandy-configurator/blocks/expandy-configurator.liquid` in the app folder.
4. Re-run step 1 after every change to this project's Shopify build; re-run `npm run deploy` in the app folder to ship it.

Re-check this after changing the build: the app's `assets/` folder is generated by the sync script, not hand-edited — if it looks stale, re-run `npm run build:extension`.

---

## 9. Android app (APK)

The configurator also ships as an Android app, using Capacitor (`capacitor.config.json`, the native project in `android/`). The app is the standalone build (`dist/`, mock cart) inside a WebView, so it works offline.

Build tools: JDK 21 and the Android SDK (platform `android-37.0`, build tools 37). On this PC they are in `%LOCALAPPDATA%\Expandy-build\jdk` and `%LOCALAPPDATA%\Android\Sdk`; `android/local.properties` points Gradle at the SDK (it is not committed).

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA\Expandy-build\jdk\jdk-21.0.13.1+2"
npm run android:apk
```

That rebuilds the web app, copies it into the Android project (`npm run android:sync`) and writes `android/app/build/outputs/apk/debug/app-debug.apk`. It is a debug build: install it on a phone for testing (allow installs from unknown sources). A Play Store release needs a signed release build (`gradlew bundleRelease` with your own keystore).

## 10. Performance notes

- Renders on demand (`frameloop="demand"`): no constant 60 fps loop, so phones stay cool.
- Lower pixel ratio and shadow/environment resolution on phones and low-core devices.
- The 3D viewer is memoised and does not re-render on price or cart changes.
- The GLB is cached by URL (`useGLTF`) and loaded once; textures are cached per pattern. Materials, textures and built-in geometry are disposed of on unmount.
- Clear uses alpha blending with a fresnel edge rather than physical transmission (an extra render pass that is slow on phones).
- Locally generated studio environment: no HDR download.
- The model and texture files are detected at build/dev time (`vite-plugins/assetManifest.js`), so missing files never cause 404s.
