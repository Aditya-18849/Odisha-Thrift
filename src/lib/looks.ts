// Looks = full-outfit 3D scans (Gaussian splats). Pieces = the items in each look.
// The three scans below are DEMO captures (Christoph Schindelar, CC BY 4.0) standing in until
// Odisha Thrift's own scans arrive: bake them with scripts/bake-looks.mjs, change `scan` and update pieces.

export type Piece = {
  id: string;
  name: string;
  kind: string;
  price: number;
  sizes: string[];
  blurb: string;
  /** framing for the close-up: point on the figure (metres, feet at y=0) and how much to show */
  focus: { y: number; x?: number; span: number };
  swatch: string;
};

export type Look = {
  id: string;
  title: string;
  vibe: string;
  /** a .look file with its -mid, -low and -side sizes beside it (scripts/bake-looks.mjs), or any .spz */
  scan: string;
  demo?: boolean;
  pieces: Piece[];
};

const TOPS = ["S", "M", "L", "XL", "XXL"];
const BOTTOMS = ["28", "30", "32", "34", "36"];

export const LOOKS: Look[] = [
  {
    id: "night-shift",
    title: "Night Shift",
    vibe: "All-black zip hoodie over a boxy tee, relaxed cargos.",
    scan: "/scans/casual_01.look",
    demo: true,
    pieces: [
      { id: "zip-hoodie", name: "Sleeve-Print Zip Hoodie", kind: "Hoodie", price: 349, sizes: TOPS, blurb: "Heavy black zip hoodie with a white sleeve print and drawcords.", focus: { y: 1.3, span: 0.85 }, swatch: "#151515" },
      { id: "boxy-tee", name: "Boxy Black Tee", kind: "T-shirt", price: 249, sizes: TOPS, blurb: "Thick cotton, boxy cut, small chest graphic.", focus: { y: 1.38, span: 0.5 }, swatch: "#1d1d1f" },
      { id: "tan-cargo", name: "Tan Baggy Cargo", kind: "Pants", price: 349, sizes: BOTTOMS, blurb: "Loose straight-leg cargo in a washed tan.", focus: { y: 0.55, span: 1.05 }, swatch: "#8a6a4a" },
      { id: "work-boots", name: "Brown Work Boots", kind: "Shoes", price: 499, sizes: ["7", "8", "9", "10"], blurb: "Lace-up leather boots, surplus stock.", focus: { y: 0.08, span: 0.4 }, swatch: "#5a3a24" },
    ],
  },
  {
    id: "market-day",
    title: "Market Day",
    vibe: "Short-sleeve camp shirt, sling bag and dark baggy denim.",
    scan: "/scans/casual_02.look",
    demo: true,
    pieces: [
      { id: "camp-shirt", name: "Khaki Camp-Collar Shirt", kind: "Shirt", price: 299, sizes: TOPS, blurb: "Boxy short-sleeve shirt in a soft khaki weave.", focus: { y: 1.22, span: 0.7 }, swatch: "#9a8670" },
      { id: "sling-bag", name: "Canvas Sling Bag", kind: "Accessory", price: 199, sizes: ["One size"], blurb: "Cross-body canvas sling with a leather trim.", focus: { y: 1.25, x: 0.02, span: 0.55 }, swatch: "#b49a74" },
      { id: "dark-denim", name: "Dark Baggy Denim", kind: "Jeans", price: 350, sizes: BOTTOMS, blurb: "Deep indigo, baggy through the leg, stacks at the ankle.", focus: { y: 0.5, span: 1.0 }, swatch: "#1f2c48" },
    ],
  },
  {
    id: "monsoon",
    title: "Monsoon",
    vibe: "Two-tone rain shell, beanie and tough trail pants.",
    scan: "/scans/outdoor_01.look",
    demo: true,
    pieces: [
      { id: "rain-shell", name: "Two-Tone Rain Shell", kind: "Jacket", price: 349, sizes: TOPS, blurb: "Waterproof blue and navy shell with a full zip and hood.", focus: { y: 1.3, span: 0.85 }, swatch: "#2f6fb0" },
      { id: "beanie", name: "Rib Beanie", kind: "Accessory", price: 99, sizes: ["One size"], blurb: "Chunky rib-knit beanie with a fold-up cuff.", focus: { y: 1.82, span: 0.35 }, swatch: "#2b3240" },
      { id: "trail-pants", name: "Grey Trail Pants", kind: "Pants", price: 349, sizes: BOTTOMS, blurb: "Stretch trail pants with reinforced lower legs.", focus: { y: 0.55, span: 1.05 }, swatch: "#5d6166" },
    ],
  },
];

export const ALL_PIECES = LOOKS.flatMap((l, li) => l.pieces.map((p) => ({ ...p, lookIndex: li })));

export const SCAN_CREDIT = {
  text: "Demo scans by Christoph Schindelar, CC BY 4.0",
  href: "https://superspl.at/user/schindelar3d",
};

/** The photo on each piece card is public/pieces/<piece id>.webp (4:5). These are demo photos, free to use under the
    Unsplash License, cropped to the clothes; replace each file with the shop's own photo of the piece.
    Sources, unsplash.com/photos/<id>: zip-hoodie yFwEQMYRF_0, boxy-tee iiqg2xbmvk0, tan-cargo joLi8vrlPG8,
    work-boots 8cT5ja0P_N4, camp-shirt AiPFSYTZmgM, sling-bag s6M63HPGb5E, dark-denim mDNnBckB6Gk,
    rain-shell MiAX_a8Qtns, beanie MNzyXXfnnCg, trail-pants DpW3H5rhCsA */
export const PHOTO_CREDIT = { text: "Demo piece photos from Unsplash", href: "https://unsplash.com/license" };

export const formatPrice = (n: number) => `₹${n.toLocaleString("en-IN")}`;
