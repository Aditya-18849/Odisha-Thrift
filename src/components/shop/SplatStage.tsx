"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import { LOOKS } from "@/lib/looks";
import { loadLook } from "@/lib/lookfile";
import { lookFile, savesData } from "@/lib/lookfiles";
import { driftStage, spinState, stageClock, useShop, wakeStage } from "@/lib/shop";
import { eio, eo, lerp, seg } from "@/lib/motion";

const FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

export type StageProps = {
  mobile: boolean;
  reducedMotion: boolean;
  active: boolean;
  onProgress: (lookIndex: number, p: number) => void;
};

export default function SplatStage(props: StageProps) {
  return (
    <Canvas
      className="ot3-canvas"
      frameloop={props.active ? "demand" : "never"}
      dpr={props.mobile ? [1, 1.75] : [1, 1.5]}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, position: [0, 1, 4.6], near: 0.05, far: 40 }}
    >
      <Spark />
      <Driver />
      <Quality />
      <Retired />
      <Rig mobile={props.mobile} />
      <Floor />
      {LOOKS.map((l, i) => (
        <LookScan key={l.id} index={i} url={l.scan} {...props} />
      ))}
    </Canvas>
  );
}

const sorter: { current: SparkRenderer | null } = { current: null };

function Spark() {
  const { gl, scene } = useThree();
  useEffect(() => {
    // Spark's defaults are soft: these draw each point at its true size, with no added blur.
    const s = new SparkRenderer({ renderer: gl, focalAdjustment: 2, blurAmount: 0, maxStdDev: 2.5, enableLod: false });
    sorter.current = s;
    scene.add(s);
    return () => {
      scene.remove(s);
      sorter.current = null;
    };
  }, [gl, scene]);
  return null;
}

/** The same angle within half a turn either way. */
const shortTurn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/* If the device can't keep up, step the resolution down. */
function Quality() {
  const setDpr = useThree((s) => s.setDpr);
  const run = useRef({ last: 0, n: 0, late: 0, since: 0 });
  useFrame(({ viewport }) => {
    const r = run.current, now = performance.now(), gap = now - r.last;
    r.last = now;
    r.since ||= now;
    // starting up, or coming back from a pause, says nothing about speed
    if (now - r.since < 4000 || gap > 250) return;
    if (gap > (now < stageClock.until ? 34 : 52)) r.late++;
    if (++r.n < 60) return;
    const slow = r.late > 30;
    r.n = r.late = 0;
    if (!slow || viewport.dpr <= 1) return;
    r.since = now;
    setDpr(Math.max(1, viewport.dpr * 0.75));
  });
  return null;
}

/* Keeps frames coming only while stageClock says something is moving. */
function Driver() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    stageClock.invalidate = invalidate;
    wakeStage(3000);
    const unsub = useShop.subscribe(() => wakeStage(2500));
    return () => {
      unsub();
      stageClock.invalidate = null;
    };
  }, [invalidate]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useFrame(() => {
    const now = performance.now(), full = now < stageClock.until;
    clearTimeout(timer.current);
    if (full) invalidate();
    else if (now < stageClock.driftUntil) timer.current = setTimeout(invalidate, 24); // about 30 a second
    // putting the points in depth order is the costly part; a slow turn hardly changes it
    if (sorter.current) sorter.current.minSortIntervalMs = full ? 0 : 150;
  });
  return null;
}

/* Camera: frame the whole figure (and its neighbours on wide screens), or one piece close up. */
function Rig({ mobile }: { mobile: boolean }) {
  const { camera, size } = useThree();
  const view = useShop((s) => s.view);
  const lookIndex = useShop((s) => s.lookIndex);
  const pieceId = useShop((s) => s.pieceId);
  const target = useRef(new THREE.Vector3(0, 0.95, 0));
  const pos = useRef(new THREE.Vector3(0, 1, 4.6));

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20); // after a pause, don't jump
    const aspect = size.width / size.height;
    const piece = view === "piece" ? LOOKS[lookIndex].pieces.find((p) => p.id === pieceId) : undefined;
    let ty: number, tx: number, d: number;
    if (piece) {
      const span = piece.focus.span;
      ty = Math.max(piece.focus.y, span * 0.42);
      tx = piece.focus.x ?? 0;
      d = Math.max((span * 0.78) / TAN, (span * 0.7) / (TAN * aspect));
    } else {
      // leave room under the feet for the carousel controls
      ty = mobile ? 0.86 : 0.98;
      tx = 0;
      const wide = mobile ? 0.9 : 3.7; // metres of width to show
      d = Math.max((mobile ? 1.24 : 1.12) / TAN, wide / 2 / (TAN * aspect));
    }
    target.current.lerp(new THREE.Vector3(tx, ty, 0), 1 - Math.exp(-dt * 4));
    pos.current.lerp(new THREE.Vector3(tx, ty + (piece ? 0.05 : 0.08), d), 1 - Math.exp(-dt * 4));
    if (pos.current.distanceToSquared(new THREE.Vector3(tx, ty + (piece ? 0.05 : 0.08), d)) > 1e-6) wakeStage(400);
    camera.position.copy(pos.current);
    camera.lookAt(target.current);
  });
  return null;
}

/* Soft contact shadow: a radial gradient disc under each figure slot. */
function Floor() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(40,30,20,0.42)");
    grd.addColorStop(0.5, "rgba(40,30,20,0.16)");
    grd.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0.02]} renderOrder={-1}>
      <planeGeometry args={[1.1, 0.75]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

/* Models taken off the stage. The renderer works a few frames behind (it sorts in the background), and freeing a
   model it still holds stops it for good. So they are freed only after enough new frames without them. */
const leaving: { mesh: SplatMesh; frames: number; since: number }[] = [];
function retire(mesh: SplatMesh) {
  mesh.visible = false;
  leaving.push({ mesh, frames: 0, since: performance.now() });
  wakeStage(1500);
}
function Retired() {
  useFrame(() => {
    const now = performance.now();
    for (let i = leaving.length - 1; i >= 0; i--) {
      const l = leaving[i];
      if (++l.frames > 20 && now - l.since > 1000) {
        leaving.splice(i, 1);
        l.mesh.dispose();
      }
    }
  });
  return null;
}

/* One scan, fetched when `when` turns true. */
function useScan(url: string, when: boolean, onProgress?: (part: number) => void) {
  const [mesh, setMesh] = useState<SplatMesh | null>(null);
  useEffect(() => {
    if (!when) return;
    const stop = new AbortController();
    let made: SplatMesh | null = null;
    (async () => {
      const look = url.endsWith(".look") ? await loadLook(url, stop.signal, onProgress) : null;
      const m = look // the encoding has to be given again: SplatMesh resets it, and the cloth turns see-through
        ? new SplatMesh({ packedSplats: look, splatEncoding: look.splatEncoding })
        : new SplatMesh({ url: new URL(url, window.location.href).href, onProgress: (e) => e.total && onProgress?.(e.loaded / e.total) });
      m.opacity = 0;
      if (stop.signal.aborted) return m.dispose(); // never shown
      made = m;
      await m.initialized;
      if (stop.signal.aborted) return;
      setMesh(m);
      onProgress?.(1);
      wakeStage(1500);
    })().catch(() => !stop.signal.aborted && onProgress?.(-1));
    return () => {
      stop.abort();
      if (made) retire(made);
      setMesh(null);
    };
  }, [url, when, onProgress]);
  return mesh;
}

/* One look, in up to three sizes: a tiny one while it stands faintly at the side, the normal one in the middle,
   and a finer one once a piece is opened close up. */
function LookScan({ index, url, mobile, reducedMotion, onProgress }: StageProps & { index: number; url: string }) {
  const lookIndex = useShop((s) => s.lookIndex);
  const view = useShop((s) => s.view);
  const addPulse = useShop((s) => s.addPulse);
  const n = LOOKS.length;
  let offset = index - lookIndex;
  if (offset > n / 2) offset -= n;
  if (offset < -n / 2) offset += n;
  const isActive = offset === 0;

  // the active look loads at once; the others follow, so they are there when asked for
  const [load, setLoad] = useState(isActive);
  if (isActive && !load) setLoad(true);
  const [loadSide, setLoadSide] = useState(false);
  useEffect(() => {
    const later = [
      setTimeout(() => !mobile && setLoadSide(true), 900),
      setTimeout(() => !savesData() && setLoad(true), mobile ? 8000 : 5000),
    ];
    return () => later.forEach(clearTimeout);
  }, [mobile]);

  const baked = url.endsWith(".look");
  const report = useCallback((part: number) => onProgress(index, part), [index, onProgress]);
  const mesh = useScan(lookFile(url, "main", mobile), load, report);
  const side = useScan(lookFile(url, "side", mobile), baked && loadSide);
  const [opened, setOpened] = useState(false);
  if (isActive && view === "piece" && !opened) setOpened(true);
  if (!isActive && opened) setOpened(false);
  const close = useScan(lookFile(url, "close", mobile), baked && opened);
  const opacity = useRef(0);

  const group = useRef<THREE.Group>(null);
  const pulse = useRef({ seen: addPulse, t: 1 });
  const ready = useRef(false);
  const wasActive = useRef(isActive);
  const turnIn = useRef(0);
  const readyAt = useRef(0);
  const revealAt = useShop((s) => s.revealAt);

  const loaded = !!(mesh || side);
  useEffect(() => {
    ready.current = loaded;
    if (!loaded) return;
    readyAt.current = performance.now();
    wakeStage(4000);
  }, [loaded]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const g = group.current;
    if (!g || !loaded) return;
    const k = 1 - Math.exp(-dt * 5);
    const hide = view === "piece" ? !isActive : mobile && !isActive;
    const tx = offset * 1.25;
    const tz = -Math.abs(offset) * 0.9;
    g.position.x += (tx - g.position.x) * k;
    g.position.z += (tz - g.position.z) * k;

    // "tap to bag": the active figure is drawn into the bag, then comes back
    if (isActive && pulse.current.seen !== addPulse) {
      pulse.current = { seen: addPulse, t: 0 };
    }
    if (pulse.current.t < 1) pulse.current.t = Math.min(1, pulse.current.t + dt / 1.6);
    const p = isActive ? pulse.current.t : 1;
    // 0 → 0.35 shrink and drop into the bag, 0.35 → 0.7 gone, 0.7 → 1 grow back
    const suck = p < 0.35 ? p / 0.35 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    const ease = suck * suck * (3 - 2 * suck);

    // intro: once the curtain is half open, the centre model rises into the light, then its neighbours
    let intro = 0;
    if (ready.current && revealAt !== null) {
      const start = Math.max(revealAt, readyAt.current) + (isActive ? 0 : 900);
      intro = reducedMotion ? 1 : seg(performance.now(), start, start + (isActive ? 2200 : 1800));
    }
    const introOpacity = eio(intro);
    const introMove = eo(intro);

    const baseScale = (isActive ? 1 : 0.84) * lerp(0.96, 1, introMove);
    const s = baseScale * (1 - 0.82 * ease);
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, s, p < 1 || intro < 1 ? 1 : k));
    g.position.y = (isActive ? ease * 0.55 : 0) - (1 - introMove) * 0.12;

    const targetOpacity = !ready.current || hide ? 0 : (isActive ? 1 : 0.07) * (1 - ease) ** 3 * introOpacity;
    opacity.current += (targetOpacity - opacity.current) * (p < 1 || intro < 1 ? 1 : k);
    const settling =
      (revealAt !== null && ready.current && intro < 1) || p < 1 ||
      Math.abs(tx - g.position.x) > 1e-3 || Math.abs(targetOpacity - opacity.current) > 2e-3;
    if (settling) wakeStage(400);
    g.visible = opacity.current > 0.01;
    const full = !!mesh && (!side || isActive || opacity.current > 0.15);
    const near = full && !!close && view === "piece";
    for (const [m, on] of [[mesh, full && !near], [close, near], [side, !full]] as const) {
      if (!m) continue;
      m.visible = on;
      if (on) m.opacity = opacity.current;
    }

    // rotation: user spin on the active look, idle sway otherwise
    const sp = spinState;
    if (isActive) {
      if (!wasActive.current) {
        // coming in from the side: carry on from the way it already faces, by the short way round
        wasActive.current = true;
        turnIn.current = shortTurn(g.rotation.y);
      }
      turnIn.current *= Math.exp(-dt * 5);
      // the turntable never stops: a push slows into it, always in the direction last dragged
      if (!sp.dragging) {
        const cruise = reducedMotion ? 0 : 0.25 * sp.dir;
        sp.velocity = cruise + (sp.velocity - cruise) * Math.exp(-dt * 3);
        sp.angle += sp.velocity * dt;
        if (Math.abs(sp.velocity - cruise) > 0.05 || Math.abs(turnIn.current) > 0.01) wakeStage(100);
        else if (cruise) driftStage();
      }
      g.rotation.y = sp.angle + turnIn.current - (1 - introMove) * 0.9; // turns to face you as it appears
    } else {
      const want = -offset * 0.45 + (reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.4 + index) * 0.15);
      if (wasActive.current) {
        // drop whole turns, so it doesn't unwind on its way out
        wasActive.current = false;
        g.rotation.y = want + shortTurn(g.rotation.y - want);
      }
      g.rotation.y += (want - g.rotation.y) * k;
      if (g.visible && (!reducedMotion || Math.abs(want - g.rotation.y) > 1e-3)) driftStage();
    }
  });

  return <group ref={group}>{mesh && <primitive object={mesh} dispose={null} />}{close && <primitive object={close} dispose={null} />}{side && <primitive object={side} dispose={null} />}</group>;
}
