"use client";

import { ALL_PIECES, LOOKS, formatPrice } from "@/lib/looks";
import { useShop } from "@/lib/shop";

export default function PiecesGrid() {
  const openPiece = useShop((s) => s.openPiece);
  return (
    <ul className="ot3-grid">
      {ALL_PIECES.map((p) => (
        <li key={p.id}>
          <a
            href="#top"
            onClick={() => openPiece(p.lookIndex, p.id)}
            aria-label={`${p.name}, ${formatPrice(p.price)}. View in 3D`}
          >
            <span className="ot3-grid-swatch" style={{ background: p.swatch }}>
              <span>{p.kind}</span>
              <em>View in 3D ↗</em>
            </span>
            <small>Look {String(p.lookIndex + 1).padStart(2, "0")} · {LOOKS[p.lookIndex].title}</small>
            <b>{p.name}</b>
            <span>{formatPrice(p.price)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
