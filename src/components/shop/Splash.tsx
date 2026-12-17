"use client";

import { useEffect, useRef, useState } from "react";
import { useShop } from "@/lib/shop";
import { eio, eo, seg } from "@/lib/motion";

/*
  Theatre-curtain intro. Each half is a stack of pleats. The whole thing is one timeline:
  every transform below is a pure function of `t` (ms since the curtain started to open).

     0 ms   badge drifts back and fades, a line of light spills through the centre seam
   500 ms   pleats begin to draw back, inner pleats first, so the fabric gathers and swings
  1500 ms   models start to rise into the spotlight (SplatStage reads `revealAt`)
  3000 ms   the valance lifts away
  4600 ms   curtain gone
*/

const PLEATS = 9;
const OPEN_START = 500;
const PLEAT_DUR = 2900;
const PLEAT_STAGGER = 110;
const REVEAL_AT = 1500;
const VALANCE = [3000, 4300] as const;
const END = 4600;
const MIN_HOLD = 1800; // let the badge be seen
const MAX_HOLD = 7000; // never block the shop for long on a slow connection

export default function Splash({ ready }: { ready: boolean }) {
  const startReveal = useShop((s) => s.startReveal);
  const [phase, setPhase] = useState<"closed" | "opening" | "gone">("closed");
  const [held, setHeld] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // hold closed until the first scan is in (or the timeout, or a tap)
  useEffect(() => {
    const t1 = setTimeout(() => setHeld(true), MIN_HOLD);
    const t2 = setTimeout(() => setPhase((p) => (p === "closed" ? "opening" : p)), MAX_HOLD);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);
  if (phase === "closed" && ready && held) setPhase("opening");

  // while closed, the curtain breathes a little
  useEffect(() => {
    if (phase !== "closed") return;
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      el.querySelectorAll<HTMLElement>(".ot3-pleat").forEach((p, i) => {
        p.style.transform = `skewX(${Math.sin(t * 1.1 + i * 0.7) * 0.35}deg)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // the opening timeline
  useEffect(() => {
    if (phase !== "opening") return;
    const el = root.current;
    if (!el) return;
    const t0 = performance.now();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      startReveal(t0);
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: "forwards" }).onfinish = () => setPhase("gone");
      return;
    }
    startReveal(t0 + REVEAL_AT);

    const badge = el.querySelector<HTMLElement>(".ot3-splash-badge")!;
    const seam = el.querySelector<HTMLElement>(".ot3-seam")!;
    const valance = el.querySelector<HTMLElement>(".ot3-valance")!;
    const halves = [...el.querySelectorAll<HTMLElement>(".ot3-curtain")];
    let raf = 0;

    const frame = () => {
      const t = performance.now() - t0;

      const b = eo(seg(t, 0, 900));
      badge.style.opacity = String(1 - b);
      badge.style.transform = `scale(${1 - 0.08 * b}) translateY(${b * -10}px)`;

      seam.style.opacity = String(eo(seg(t, 0, 500)) * (1 - seg(t, 1400, 2600)));

      halves.forEach((half, side) => {
        const dir = side === 0 ? -1 : 1; // left half travels left
        // pleat j counts from the outer edge; the inner ones leave first and pile up on the outer ones
        half.querySelectorAll<HTMLElement>(".ot3-pleat").forEach((pleat, j) => {
          const fromOuter = side === 0 ? j : PLEATS - 1 - j;
          const start = OPEN_START + fromOuter * PLEAT_STAGGER * 0.35;
          const p = eio(seg(t, start, start + PLEAT_DUR - fromOuter * PLEAT_STAGGER * 0.5));
          const travel = (fromOuter + 1) * 100 + 40; // % of its own width, enough to clear the screen
          const swing = Math.sin(Math.PI * p) * 5 * -dir; // the hem trails behind the rail
          const lift = p * p * 5; // a little tableau lift as it gathers
          pleat.style.transform = `translateX(${dir * p * travel}%) translateY(${-lift}%) skewX(${swing}deg)`;
        });
      });

      valance.style.transform = `translateY(${-eio(seg(t, VALANCE[0], VALANCE[1])) * 110}%)`;

      if (t >= END) {
        setPhase("gone");
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, startReveal]);

  if (phase === "gone") return null;
  return (
    <div ref={root} className={`ot3-splash is-${phase}`} onClick={() => phase === "closed" && setPhase("opening")} role="presentation">
      <div className="ot3-seam" aria-hidden />
      {[0, 1].map((side) => (
        <div key={side} className={`ot3-curtain ot3-curtain-${side === 0 ? "l" : "r"}`} aria-hidden>
          {Array.from({ length: PLEATS }, (_, j) => (
            <div key={j} className="ot3-pleat" />
          ))}
        </div>
      ))}
      <div className="ot3-valance" aria-hidden />
      <div className="ot3-splash-badge">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ig/logo.jpg" alt="" width={120} height={120} />
        <span>odisha thrift<b>.</b></span>
        <small>streetwear in 3D</small>
        {!ready && <em>setting the stage…</em>}
      </div>
    </div>
  );
}
