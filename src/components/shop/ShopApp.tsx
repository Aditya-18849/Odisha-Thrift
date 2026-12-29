"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BRAND } from "@/lib/catalog";
import { LOOKS, SCAN_CREDIT, formatPrice } from "@/lib/looks";
import { fetchEarly, lookFile } from "@/lib/lookfiles";
import { spinState, useShop, wakeStage } from "@/lib/shop";
import { useShallow } from "zustand/react/shallow";
import { BagDrawer, BagFly, BagIcon } from "./Bag";
import Splash from "./Splash";

const SplatStage = dynamic(() => import("./SplatStage"), { ssr: false, loading: () => null });

// phones in portrait, and phones turned sideways (short + touch)
const MOBILE = "(max-width: 800px), (max-height: 520px) and (orientation: landscape)";

const noopSubscribe = () => () => {};
let webglCache: boolean | undefined;
const hasWebgl = () => {
  if (webglCache === undefined) {
    try {
      webglCache = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
};

function useMedia(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export default function ShopApp() {
  // subscribe only to what this component shows (not to every store change)
  const shop = useShop(
    useShallow((s) => ({
      view: s.view, lookIndex: s.lookIndex, pieceId: s.pieceId, size: s.size, bag: s.bag,
      add: s.add, setSize: s.setSize, openPiece: s.openPiece, closePiece: s.closePiece,
      step: s.step, stepPiece: s.stepPiece, setBagOpen: s.setBagOpen,
    })),
  );
  const { view, lookIndex, pieceId } = shop;
  const look = LOOKS[lookIndex];
  const lit = useShop((s) => s.revealAt !== null);
  const piece = look.pieces.find((p) => p.id === pieceId);
  const mobile = useMedia(MOBILE);
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const webgl = useSyncExternalStore(noopSubscribe, hasWebgl, () => true);
  const [progress, setProgress] = useState<Record<number, number>>({});
  const [onScreen, setOnScreen] = useState(true);
  const [start3d, setStart3d] = useState(false);
  const [needSize, setNeedSize] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; t: number; lastX: number; lastT: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the first model downloads while the 3D engine is still loading
  useEffect(() => {
    if (hasWebgl()) fetchEarly(lookFile(LOOKS[useShop.getState().lookIndex].scan, "main", window.matchMedia(MOBILE).matches));
  }, []);

  // start the 3D engine once the page has painted and the main thread is free
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setStart3d(true), { timeout: 400 });
      return () => window.cancelIdleCallback?.(id);
    }
    const t = setTimeout(() => setStart3d(true), 300);
    return () => clearTimeout(t);
  }, []);

  // a new look faces the camera
  useEffect(() => {
    Object.assign(spinState, { angle: 0, velocity: 0, lastInput: -1e9, wokeAt: performance.now(), dir: 1, dragging: false });
    wakeStage(2500);
  }, [lookIndex]);

  // coming back on screen: wake the stage and give the turntable another go
  useEffect(() => {
    if (!onScreen) return;
    spinState.wokeAt = performance.now();
    wakeStage(1500);
  }, [onScreen]);

  // progress arrives in many small events; only re-render in 5% steps
  const onProgress = useCallback((i: number, raw: number) => {
    const p = raw >= 1 || raw < 0 ? raw : Math.floor(raw * 20) / 20;
    setProgress((s) => (s[i] === p ? s : { ...s, [i]: p }));
  }, []);
  const activeProgress = progress[lookIndex] ?? 0;

  const size = piece ? shop.size[piece.id] : undefined;
  const addCurrent = () => {
    if (!piece) return;
    if (!size) {
      setNeedSize(true);
      setTimeout(() => setNeedSize(false), 1200);
      return;
    }
    shop.add({ pieceId: piece.id, name: piece.name, size, price: piece.price, swatch: piece.swatch });
  };

  /* drag to rotate, tap to open / add */
  const onPointerDown = (e: React.PointerEvent) => {
    // overlay buttons and links inside the stage are not taps on the model
    if ((e.target as HTMLElement).closest("button, a")) return;
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), lastX: e.clientX, lastT: performance.now(), moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    const dx = e.clientX - d.lastX;
    if (Math.abs(e.clientX - d.x) > 6) d.moved = true;
    if (d.moved) {
      const turn = dx * 0.011, dt = Math.max(0.008, (now - d.lastT) / 1000);
      spinState.dragging = true;
      spinState.angle += turn;
      // averaged, so one shaky pixel at the end can't throw the model the other way
      spinState.velocity += (turn / dt - spinState.velocity) * (1 - Math.exp(-dt / 0.06));
      spinState.lastInput = now;
      wakeStage(1500);
    }
    d.lastX = e.clientX;
    d.lastT = now;
  };
  /* let go: carry on the way the finger went, or stay put if it had stopped */
  const release = (dx: number, still: number) => {
    if (!spinState.dragging) return;
    spinState.dragging = false;
    const way = Math.abs(spinState.velocity) > 0.3 ? spinState.velocity : dx;
    if (way) spinState.dir = Math.sign(way);
    if (still > 90 || spinState.velocity * spinState.dir < 0) spinState.velocity = 0;
    spinState.velocity = Math.max(-8, Math.min(8, spinState.velocity));
    spinState.lastInput = performance.now();
    wakeStage(1500);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    release(e.clientX - d.x, performance.now() - d.lastT);
    // on touch screens a quick sideways flick changes the look (slow drags still rotate)
    const dx = e.clientX - d.x;
    const dt = performance.now() - d.t;
    if (e.pointerType !== "mouse" && view === "looks" && dt < 320 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.5) {
      shop.step(dx < 0 ? 1 : -1);
      return;
    }
    if (d.moved || performance.now() - d.t > 400 || Math.abs(e.clientY - d.y) > 10) return;
    if (view === "piece") addCurrent();
    else shop.openPiece(lookIndex, look.pieces[0].id);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const dir = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (dir && view === "piece") shop.stepPiece(dir);
    else if (dir) shop.step(dir);
    if (e.key === "Escape" && view === "piece") shop.closePiece();
  };

  const bagCount = mounted ? shop.bag.length : 0;

  return (
    <>
      <Splash ready={activeProgress >= 1 || !webgl} />

      <header className="ot3-header">
        <a href="#top" className="ot3-brand" aria-label="Odisha Thrift home">
          <Image src="/ig/logo.jpg" alt="" width={36} height={36} priority />
          <span>odisha thrift<b>.</b></span>
        </a>
        <nav className="ot3-tabs" aria-label="Shop">
          <a href="#top" aria-current={view === "looks" ? "page" : undefined} onClick={() => shop.closePiece()}>Looks</a>
          <a href="#pieces">Pieces</a>
          <a href="#drops" className="ot3-hide-sm">Drops</a>
          <a href="#visit" className="ot3-hide-sm">Visit</a>
        </nav>
        <button id="ot3-bag-btn" className="ot3-bag-btn" onClick={() => shop.setBagOpen(true)} aria-label={`Bag, ${bagCount} items`}>
          <BagIcon />
          {bagCount > 0 && <span className="ot3-badge">{bagCount}</span>}
        </button>
      </header>

      <section id="top" className={`ot3-app is-${view}${lit ? " is-lit" : ""}`} aria-label="3D looks">
        <div
          ref={stageRef}
          className="ot3-stage"
          tabIndex={0}
          role="application"
          aria-roledescription="3D viewer"
          aria-label={piece ? `${piece.name}, 3D view. Drag to rotate, tap to add to bag.` : `${look.title}, 3D look. Drag to rotate, arrow keys to change look.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; release(0, 1e3); }}
          onKeyDown={onKey}
        >
          <div className="ot3-arch" aria-hidden />
          {webgl ? (
            start3d &&
            <SplatStage mobile={mobile} reducedMotion={reducedMotion} active={onScreen} onProgress={onProgress} />
          ) : (
            <p className="ot3-nowebgl">Your browser can&rsquo;t show 3D. Scroll down for photos of our latest drops.</p>
          )}

          {webgl && activeProgress < 1 && (
            <div className="ot3-loading" aria-live="polite">
              <span className="ot3-loading-fig" aria-hidden />
              <span>Loading look {String(lookIndex + 1).padStart(2, "0")} · {Math.round(Math.max(0, activeProgress) * 100)}%</span>
            </div>
          )}

          {view === "piece" && piece ? (
            <>
              <div className="ot3-piecebar">
                <button onClick={() => shop.stepPiece(-1)} aria-label="Previous piece">←</button>
                <button onClick={() => shop.stepPiece(1)} aria-label="Next piece">→</button>
                <span />
                <button onClick={() => shop.closePiece()} aria-label="Back to the look">✕</button>
              </div>
              <p className={`ot3-hint${needSize ? " is-warn" : ""}`}>{needSize ? "Pick a size first" : "Tap the model to add it to your bag"}</p>
            </>
          ) : (
            <div className="ot3-carousel-ctl">
              <button onClick={() => shop.step(-1)} aria-label="Previous look">←</button>
              <span className="ot3-count">
                <b>{String(lookIndex + 1).padStart(2, "0")}</b> / {String(LOOKS.length).padStart(2, "0")}
              </span>
              <button onClick={() => shop.step(1)} aria-label="Next look">→</button>
            </div>
          )}
          <span className="ot3-rotate" aria-hidden>⟲ drag to rotate</span>
          {look.demo && (
            <a className="ot3-credit" href={SCAN_CREDIT.href} target="_blank" rel="noopener">
              Demo scan · {SCAN_CREDIT.text.replace("Demo scans by ", "")}
            </a>
          )}
        </div>

        <aside className="ot3-panel">
          {view === "piece" && piece ? (
            <div className="ot3-piece" key={piece.id}>
              <p className="ot3-eyebrow">{piece.kind} · from look {String(lookIndex + 1).padStart(2, "0")}</p>
              <h2>{piece.name}</h2>
              <p className="ot3-price">{formatPrice(piece.price)}</p>
              <fieldset className={`ot3-sizes${needSize ? " is-warn" : ""}`}>
                <legend>Size</legend>
                {piece.sizes.map((s) => (
                  <button key={s} aria-pressed={size === s} onClick={() => shop.setSize(piece.id, s)}>{s}</button>
                ))}
              </fieldset>
              <p className="ot3-blurb">{piece.blurb}</p>
              <button className="ot3-cta" onClick={addCurrent}>
                <BagIcon /> {size ? "Add to bag" : "Choose a size"}
              </button>
              <p className="ot3-note">Every piece is one of a kind. We confirm stock and price on WhatsApp before you pay.</p>
            </div>
          ) : (
            <div className="ot3-look" key={look.id}>
              <p className="ot3-eyebrow">Look {String(lookIndex + 1).padStart(2, "0")}{look.demo ? " · demo scan" : ""}</p>
              <h2>{look.title}</h2>
              <p className="ot3-blurb">{look.vibe}</p>
              <p className="ot3-sub">In this look</p>
              <ul className="ot3-pieces">
                {look.pieces.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => shop.openPiece(lookIndex, p.id)}>
                      <span className="ot3-swatch" style={{ background: p.swatch }} />
                      <span className="ot3-pname">
                        <b>{p.name}</b>
                        <small>{p.kind}</small>
                      </span>
                      <span className="ot3-pprice">{formatPrice(p.price)}</span>
                      <span aria-hidden>›</span>
                    </button>
                  </li>
                ))}
              </ul>
              <a className="ot3-cta ot3-cta-ghost" href={BRAND.whatsapp} target="_blank" rel="noopener">
                Ask about this look on WhatsApp
              </a>
            </div>
          )}
        </aside>
      </section>

      <BagFly />
      <BagDrawer mounted={mounted} />
    </>
  );
}
