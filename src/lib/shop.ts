"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { LOOKS } from "./looks";

export type BagItem = { key: string; pieceId: string; name: string; size: string; price: number; swatch: string };

type ShopState = {
  view: "looks" | "piece";
  lookIndex: number;
  pieceId: string | null;
  size: Record<string, string>;
  bag: BagItem[];
  bagOpen: boolean;
  /** bumps every time something is added: drives the fly-to-bag animation */
  addPulse: number;
  /** performance.now() at which the models may start to appear (set by the curtain intro) */
  revealAt: number | null;
  startReveal: (at: number) => void;
  setLook: (i: number) => void;
  step: (d: number) => void;
  openPiece: (lookIndex: number, pieceId: string) => void;
  stepPiece: (d: number) => void;
  closePiece: () => void;
  setSize: (pieceId: string, s: string) => void;
  add: (item: Omit<BagItem, "key">) => void;
  remove: (key: string) => void;
  clear: () => void;
  setBagOpen: (o: boolean) => void;
};

const wrap = (i: number, n: number) => ((i % n) + n) % n;

export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      view: "looks",
      lookIndex: 0,
      pieceId: null,
      size: {},
      bag: [],
      bagOpen: false,
      addPulse: 0,
      revealAt: null,
      startReveal: (at) => set((s) => (s.revealAt === null ? { revealAt: at } : {})),
      setLook: (i) => set({ lookIndex: wrap(i, LOOKS.length) }),
      step: (d) => set((s) => ({ lookIndex: wrap(s.lookIndex + d, LOOKS.length), view: "looks", pieceId: null })),
      openPiece: (lookIndex, pieceId) => set({ lookIndex, pieceId, view: "piece" }),
      stepPiece: (d) => {
        const { lookIndex, pieceId } = get();
        const pieces = LOOKS[lookIndex].pieces;
        const i = pieces.findIndex((p) => p.id === pieceId);
        set({ pieceId: pieces[wrap(i + d, pieces.length)].id });
      },
      closePiece: () => set({ view: "looks", pieceId: null }),
      setSize: (pieceId, s) => set((st) => ({ size: { ...st.size, [pieceId]: s } })),
      add: (item) =>
        set((s) => ({
          bag: [...s.bag, { ...item, key: `${item.pieceId}-${item.size}-${Date.now()}` }],
          addPulse: s.addPulse + 1,
        })),
      remove: (key) => set((s) => ({ bag: s.bag.filter((b) => b.key !== key) })),
      clear: () => set({ bag: [] }),
      setBagOpen: (bagOpen) => set({ bagOpen }),
    }),
    { name: "ot-bag", partialize: (s) => ({ bag: s.bag }) },
  ),
);

/** Rotation of the active look. Written by pointer handlers, read every frame by the 3D stage. */
export const spinState = {
  angle: 0, velocity: 0, lastInput: -1e9, wokeAt: 0,
  /** which way the turntable goes: the way it was last dragged (1 = right, -1 = left) */
  dir: 1,
  dragging: false,
};

/** The 3D view only draws while something moves. Anything that starts motion calls wakeStage(). */
export const stageClock = { until: 0, driftUntil: 0, invalidate: null as null | (() => void) };
export function wakeStage(ms = 1500) {
  stageClock.until = Math.max(stageClock.until, performance.now() + ms);
  stageClock.invalidate?.();
}
/** Slow movement nobody is steering (the turntable): keeps drawing, at half the frames. */
export function driftStage(ms = 300) {
  stageClock.driftUntil = Math.max(stageClock.driftUntil, performance.now() + ms);
}

