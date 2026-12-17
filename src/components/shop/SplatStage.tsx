"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import { LOOKS } from "@/lib/looks";
import { spinState, stageClock, useShop, wakeStage } from "@/lib/shop";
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
      dpr={props.mobile ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, position: [0, 1, 4.6], near: 0.05, far: 40 }}
    >
      <Spark />
      <Driver />
      <Rig mobile={props.mobile} />
      <Floor />
      {LOOKS.map((l, i) => (
        <LookScan key={l.id} index={i} url={l.scan} {...props} />
      ))}
    </Canvas>
  );
}

function Spark() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const s = new SparkRenderer({ renderer: gl });
    scene.add(s);
    return () => {
      scene.remove(s);
    };
  }, [gl, scene]);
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
  useFrame(() => {
    if (performance.now() < stageClock.until) invalidate();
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

/* One look: loads lazily (active first, neighbours after), glides between carousel slots. */
function LookScan({ index, url, mobile, reducedMotion, onProgress }: StageProps & { index: number; url: string }) {
  const lookIndex = useShop((s) => s.lookIndex);
  const view = useShop((s) => s.view);
  const addPulse = useShop((s) => s.addPulse);
  const n = LOOKS.length;
  let offset = index - lookIndex;
  if (offset > n / 2) offset -= n;
  if (offset < -n / 2) offset += n;
  const isActive = offset === 0;

  // load the active look immediately, the others once it is in
  const [load, setLoad] = useState(isActive);
  if (isActive && !load) setLoad(true);
  useEffect(() => {
    if (load) return;
    // on phones the other looks are hidden, so fetch them late to save data and memory
    const t = setTimeout(() => setLoad(true), mobile ? 8000 : 900);
    return () => clearTimeout(t);
  }, [load, mobile]);

  const mesh = useMemo(() => {
    if (!load) return null;
    const m = new SplatMesh({
      url: new URL(url, window.location.href).href,
      onProgress: (e) => e.total && onProgress(index, e.loaded / e.total),
    });
    m.initialized.then(() => onProgress(index, 1)).catch(() => onProgress(index, -1));
    m.opacity = 0;
    return m;
  }, [load, url, index, onProgress]);
  const meshRef = useRef<SplatMesh | null>(null);
  useEffect(() => {
    meshRef.current = mesh;
    return () => mesh?.dispose();
  }, [mesh]);

  const group = useRef<THREE.Group>(null);
  const pulse = useRef({ seen: addPulse, t: 1 });
  const ready = useRef(false);
  const readyAt = useRef(0);
  const revealAt = useShop((s) => s.revealAt);

  useEffect(() => {
    if (!mesh) return;
    let alive = true;
    mesh.initialized.then(() => {
      if (!alive) return;
      ready.current = true;
      readyAt.current = performance.now();
      wakeStage(4000);
    });
    return () => {
      alive = false;
    };
  }, [mesh]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const g = group.current;
    const mesh = meshRef.current;
    if (!g || !mesh) return;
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
    mesh.opacity += (targetOpacity - mesh.opacity) * (p < 1 || intro < 1 ? 1 : k);
    const settling =
      (revealAt !== null && ready.current && intro < 1) || p < 1 ||
      Math.abs(tx - g.position.x) > 1e-3 || Math.abs(targetOpacity - mesh.opacity) > 2e-3;
    if (settling) wakeStage(400);
    g.visible = mesh.opacity > 0.01;

    // rotation: user spin on the active look, idle sway otherwise
    const sp = spinState;
    if (isActive) {
      const now = performance.now();
      const idle = now - sp.lastInput > 2500;
      // the turntable never stops (it pauses only while the user is dragging, or with reduced motion)
      const turntable = idle && !reducedMotion;
      sp.velocity *= Math.exp(-dt * 3);
      sp.angle += sp.velocity * dt;
      if (turntable) sp.angle += dt * 0.25;
      if (turntable || Math.abs(sp.velocity) > 0.01) wakeStage(300);
      g.rotation.y = sp.angle - (1 - introMove) * 0.9; // turns to face you as it appears
    } else {
      const want = -offset * 0.45 + (reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.4 + index) * 0.15);
      g.rotation.y += (want - g.rotation.y) * k;
      if (g.visible && (!reducedMotion || Math.abs(want - g.rotation.y) > 1e-3)) wakeStage(300);
    }
  });

  return <group ref={group}>{mesh && <primitive object={mesh} />}</group>;
}
