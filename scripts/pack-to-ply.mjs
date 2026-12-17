// Convert splat-fashion "pack v2" outfits (CC BY 4.0 captures by Christoph Schindelar)
// into standard 3D Gaussian Splatting .ply files.
// Usage: node scripts/pack-to-ply.mjs <pack dir> <out dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";

const [, , srcDir, outDir] = process.argv;
const meta = JSON.parse(readFileSync(join(srcDir, "meta.json"), "utf8"));
const PLANES = meta.planes ?? 18;
const SH_C0 = 0.28209479177387814;
const [lnMin, lnMax] = meta.scaleRange;
mkdirSync(outDir, { recursive: true });

for (const [name, fig] of Object.entries(meta.figures)) {
  const bytes = gunzipSync(readFileSync(join(srcDir, fig.file)));
  const n = fig.gaussians;
  if (bytes.length !== n * PLANES) throw new Error(`${name}: unexpected size`);
  const plane = (i) => bytes.subarray(i * n, (i + 1) * n);

  // positions: zigzag deltas, low/high byte planes
  const pos = new Float32Array(n * 3);
  for (let a = 0; a < 3; a++) {
    const lo = plane(a * 2), hi = plane(a * 2 + 1);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const z = lo[i] | (hi[i] << 8);
      acc += (z >>> 1) ^ -(z & 1);
      pos[i * 3 + a] = meta.pos.min[a] + acc * meta.pos.step;
    }
  }
  const c3 = [plane(6), plane(7), plane(8)], which = plane(9), fix = plane(10);
  const s0 = plane(11), s1 = plane(12), s2 = plane(13);
  const g = plane(14), rg = plane(15), bg = plane(16), al = plane(17);

  // binary little-endian PLY: x y z, f_dc_0..2, opacity, scale_0..2, rot_0..3 (w x y z)
  const props = ["x", "y", "z", "f_dc_0", "f_dc_1", "f_dc_2", "opacity", "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"];
  let kept = 0;
  const body = new Float32Array(n * props.length);
  const toLn = (b) => lnMin + (b / 255) * (lnMax - lnMin);
  for (let i = 0; i < n; i++) {
    const alpha = al[i] / 255;
    if (alpha < 0.02) continue; // invisible: drop
    // quaternion xyzw from smallest-three
    const m = which[i] & 3;
    const q = [0, 0, 0, 0];
    let sum = 0, r = 0;
    for (let j = 0; j < 4; j++) {
      if (j === m) continue;
      q[j] = c3[r++][i] / 127.5 - 1;
      sum += q[j] * q[j];
    }
    const neg = which[i] & 4;
    const pred = Math.round((neg ? -1 : 1) * Math.sqrt(Math.max(0, 1 - sum)) * 127.5 + 127.5);
    q[m] = (((pred + fix[i]) & 255) / 127.5) - 1;
    const ln0 = toLn(s0[i]), ln1 = toLn((s1[i] + s0[i]) & 255), ln2 = toLn((s2[i] + s0[i]) & 255);
    const R = ((rg[i] + g[i]) & 255) / 255, G = g[i] / 255, B = ((bg[i] + g[i]) & 255) / 255;
    const a = Math.min(alpha, 0.999);
    body.set([
      pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2],
      (R - 0.5) / SH_C0, (G - 0.5) / SH_C0, (B - 0.5) / SH_C0,
      Math.log(a / (1 - a)),
      ln0, ln1, ln2,
      q[3], q[0], q[1], q[2],
    ], kept * props.length);
    kept++;
  }
  const header =
    "ply\nformat binary_little_endian 1.0\n" +
    `comment ${name}: capture by Christoph Schindelar, CC BY 4.0, via willeastcott/splat-fashion\n` +
    `element vertex ${kept}\n` +
    props.map((p) => `property float ${p}`).join("\n") +
    "\nend_header\n";
  const out = Buffer.concat([Buffer.from(header, "ascii"), Buffer.from(body.buffer, 0, kept * props.length * 4)]);
  writeFileSync(join(outDir, `${name}.ply`), out);
  console.log(`${name}: ${kept} gaussians, top ${fig.topY} m -> ${(out.length / 1e6).toFixed(1)} MB`);
}
