"use client";

import { useEffect, useRef } from "react";
import { BRAND } from "@/lib/catalog";
import { formatPrice } from "@/lib/looks";
import { useShop } from "@/lib/shop";

export function BagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
    </svg>
  );
}

/* The branded paper bag the garment drops into. */
function PaperBag() {
  return (
    <svg viewBox="0 0 200 230" className="ot3-paperbag" aria-hidden>
      <defs>
        <clipPath id="otlogo">
          <circle cx="100" cy="140" r="38" />
        </clipPath>
        <linearGradient id="kraft" x1="0" x2="1">
          <stop offset="0" stopColor="#d9b98a" />
          <stop offset="0.55" stopColor="#e8cfa4" />
          <stop offset="1" stopColor="#c9a573" />
        </linearGradient>
      </defs>
      <path d="M70 70 C70 20 130 20 130 70" fill="none" stroke="#0f4a48" strokeWidth="7" strokeLinecap="round" />
      <path d="M30 70 H170 L182 222 H18 Z" fill="url(#kraft)" />
      <path d="M30 70 H170 L172 84 H28 Z" fill="#000" opacity="0.08" />
      <image href="/ig/logo.jpg" x="62" y="102" width="76" height="76" clipPath="url(#otlogo)" />
      <circle cx="100" cy="140" r="38" fill="none" stroke="#0f4a48" strokeWidth="3" />
      <text x="100" y="205" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f4a48" letterSpacing="2">ODISHA THRIFT</text>
    </svg>
  );
}

/* On every add: a bag pops up over the stage, catches the garment, then flies to the header bag. */
export function BagFly() {
  const addPulse = useShop((s) => s.addPulse);
  const first = useRef(addPulse);
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (addPulse === first.current || !el.current) return;
    const node = el.current;
    const stage = document.querySelector(".ot3-stage")?.getBoundingClientRect();
    const btn = document.getElementById("ot3-bag-btn")?.getBoundingClientRect();
    if (!stage || !btn) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cx = stage.left + stage.width / 2;
    const cy = stage.top + stage.height * 0.55;
    const bx = btn.left + btn.width / 2;
    const by = btn.top + btn.height / 2;
    node.style.left = `${cx}px`;
    node.style.top = `${cy}px`;
    const anim = node.animate(
      reduce
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
        : [
            { transform: "translate(-50%,-50%) scale(0.2) rotate(-8deg)", opacity: 0 },
            { transform: "translate(-50%,-50%) scale(1.08) rotate(3deg)", opacity: 1, offset: 0.16 },
            { transform: "translate(-50%,-50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.24 },
            { transform: "translate(-50%,-56%) scale(0.96,1.04)", opacity: 1, offset: 0.33, easing: "ease-in" }, // the garment lands
            { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.4 },
            { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.55, easing: "cubic-bezier(.6,0,.4,1)" },
            { transform: `translate(calc(-50% + ${bx - cx}px), calc(-50% + ${by - cy}px)) scale(0.12)`, opacity: 0.9 },
          ],
      { duration: reduce ? 900 : 1700 },
    );
    anim.onfinish = () => {
      document.getElementById("ot3-bag-btn")?.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }],
        { duration: 380 },
      );
    };
    return () => anim.cancel();
  }, [addPulse]);

  return (
    <div ref={el} className="ot3-fly" style={{ opacity: 0 }}>
      <PaperBag />
    </div>
  );
}

export function BagDrawer({ mounted }: { mounted: boolean }) {
  const { bag, bagOpen, setBagOpen, remove, clear } = useShop();
  const items = mounted ? bag : [];
  const total = items.reduce((a, b) => a + b.price, 0);
  const msg = encodeURIComponent(
    `Hi Odisha Thrift! I'd like to order:\n` +
      items.map((b, i) => `${i + 1}. ${b.name} (size ${b.size}) - ${formatPrice(b.price)}`).join("\n") +
      `\nTotal: ${formatPrice(total)}\n\nName:\nDelivery address & PIN:\n`,
  );

  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!bagOpen) return;
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    document.body.style.overflow = "hidden"; // no page scroll behind the sheet on phones
    const restore = () => {
      document.body.style.overflow = "";
      back?.focus?.();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBagOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      restore();
    };
  }, [bagOpen, setBagOpen]);

  return (
    <div className={`ot3-drawer${bagOpen ? " is-open" : ""}`} aria-hidden={!bagOpen}>
      <div className="ot3-drawer-scrim" onClick={() => setBagOpen(false)} />
      <div className="ot3-drawer-sheet" role="dialog" aria-modal="true" aria-label="Your bag">
        <div className="ot3-drawer-head">
          <h2>Your bag</h2>
          <button ref={closeBtn} onClick={() => setBagOpen(false)} aria-label="Close bag" tabIndex={bagOpen ? 0 : -1}>✕</button>
        </div>
        {items.length === 0 ? (
          <p className="ot3-empty">Nothing here yet. Tap a model in the 3D view to drop it in your bag.</p>
        ) : (
          <>
            <ul className="ot3-bag-list">
              {items.map((b) => (
                <li key={b.key}>
                  <span className="ot3-swatch" style={{ background: b.swatch }} />
                  <span className="ot3-pname">
                    <b>{b.name}</b>
                    <small>Size {b.size}</small>
                  </span>
                  <span className="ot3-pprice">{formatPrice(b.price)}</span>
                  <button onClick={() => remove(b.key)} aria-label={`Remove ${b.name}`} tabIndex={bagOpen ? 0 : -1}>✕</button>
                </li>
              ))}
            </ul>
            <p className="ot3-total"><span>Total</span><b>{formatPrice(total)}</b></p>
            <a className="ot3-cta" href={`https://wa.me/${BRAND.phone.replace("+", "")}?text=${msg}`} target="_blank" rel="noopener" tabIndex={bagOpen ? 0 : -1}>
              Send order on WhatsApp
            </a>
            <button className="ot3-clear" onClick={clear} tabIndex={bagOpen ? 0 : -1}>Clear bag</button>
            <p className="ot3-note">No payment here. We confirm stock, delivery and price on WhatsApp first.</p>
          </>
        )}
      </div>
    </div>
  );
}
