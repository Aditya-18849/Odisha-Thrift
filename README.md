# Odisha Thrift: 3D streetwear shop

A shop app in the style of 3D-scan fashion stores: real people scanned as Gaussian splats, spun in the browser,
tapped into a bag, and ordered over WhatsApp. Next.js 16 + React Three Fiber + Spark (`@sparkjsdev/spark`).

```
npm install
npm run dev
```

## What's in it

- **Curtain splash** (`components/shop/Splash.tsx`): parts once the first scan has loaded (shown once per visit).
- **Looks carousel** (`components/shop/SplatStage.tsx`): the active scan sits in a spotlight arch, the others fade behind it.
  Drag to rotate, arrows or left/right keys to change look. Loads the active scan first, the rest after.
- **Piece view**: the camera frames one item; pick a size and tap the model (or "Add to bag"). An Odisha Thrift paper
  bag catches it and flies to the header (`components/shop/Bag.tsx`).
- **Bag**: saved in the browser; "Send order on WhatsApp" opens a chat to +91 81178 21815 with items, sizes and total.
- **Pieces grid**, drops (reel thumbnails), retail/wholesale, how to order, visit: plain HTML for search engines.
- Looks, pieces, prices and sizes all live in `src/lib/looks.ts`.

## Replacing the demo scans (do this before launch)

The three scans in `public/scans/` are **demo captures by Christoph Schindelar (CC BY 4.0)**, from
[willeastcott/splat-fashion](https://github.com/willeastcott/splat-fashion). They are labelled "Demo scan" on the site and
credited in the footer. Swap them for the shop's own:

1. Dress a person or mannequin in a look and stand them on a plain floor in even light.
2. Walk two slow circles around them (chest height, then lower) with **Scaniverse** (free), Polycam or KIRI Engine.
3. Crop to the figure and export **.spz** or **.ply**, the best quality offered. Upright, feet at the origin, about
   1.7-1.9 m tall.
4. Run `node scripts/bake-looks.mjs path/to/scan.ply`. It writes four small files to `public/scans/`: close up, normal,
   phone and side. This is what keeps the site light, so don't skip it.
5. Point the look's `scan` at the `.look` file in `src/lib/looks.ts`, remove `demo: true`, and update the
   pieces, prices and each piece's `focus` (height on the figure in metres + how much to show).
6. Once no demo scans remain, remove the footer credit (`SCAN_CREDIT` in `page.tsx`).

The demo files were made with `scripts/pack-to-sog.mjs`, then `scripts/bake-looks.mjs`; `scan-src/` (git-ignored) holds their raw sources.

## To confirm with the owner before launch

- **Phone number:** the reels show 81178 21815, but the storefront sign shows 70779 48158. The site uses 81178 21815.
- Prices are labelled "seen on recent reels". Confirm current prices, sizes and stock.
- Exact shop address and map pin, opening hours, wholesale minimums, delivery areas, COD and returns.
- Set `metadataBase` in `src/app/layout.tsx` once the domain is known.
