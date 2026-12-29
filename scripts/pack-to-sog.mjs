// Convert splat-fashion packs WITH view-dependent colour (public/morph-1m, CC BY 4.0 captures by
// Christoph Schindelar) into single .sog files: twice the detail of the .spz scans, and cloth that
// catches the light as it turns.
// Usage: node scripts/pack-to-sog.mjs <pack dir> <out dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync, crc32 } from "node:zlib";
import { join } from "node:path";
import sharp from "sharp";

const [, , srcDir, outDir] = process.argv;
const meta = JSON.parse(readFileSync(join(srcDir, "meta.json"), "utf8"));
const SH_C0 = 0.28209479177387814, PLANES = 18, K = 15;
const [lnMin, lnMax] = meta.scaleRange;
mkdirSync(outDir, { recursive: true });

// Bands 1-3 in the order and signs 3DGS uses.
const basis = ([x, y, z]) => {
  const xx = x * x, yy = y * y, zz = z * z, c1 = 0.4886025119029199;
  return [-c1 * y, c1 * z, -c1 * x,
    1.0925484305920792 * x * y, -1.0925484305920792 * y * z, 0.31539156525252005 * (2 * zz - xx - yy), -1.0925484305920792 * x * z, 0.5462742152960396 * (xx - yy),
    -0.5900435899266435 * y * (3 * xx - yy), 2.890611442640554 * x * y * z, -0.4570457994644658 * y * (4 * zz - xx - yy), 0.3731763325901154 * z * (2 * zz - 3 * xx - 3 * yy),
    -0.4570457994644658 * x * (4 * zz - xx - yy), 1.445305721320277 * z * (xx - yy), -0.5900435899266435 * x * (xx - 3 * yy)];
};
const turnBack = ([qx, qy, qz, w], v) => { // rotate v by the inverse of the quaternion
  const x = -qx, y = -qy, z = -qz;
  const c = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]];
  return [v[0] + 2 * (y * c[2] - z * c[1]), v[1] + 2 * (z * c[0] - x * c[2]), v[2] + 2 * (x * c[1] - y * c[0])];
};
function solve(A, B) { // A X = B, Gauss-Jordan
  const n = A.length, M = A.map((r, i) => [...r, ...B[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i];
    for (let c = 0; c < M[i].length; c++) M[i][c] /= d;
    for (let r = 0; r < n; r++) if (r !== i && M[r][i]) { const f = M[r][i]; for (let c = i; c < M[r].length; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r) => r.slice(n));
}
/** Matrix that turns coefficients in the capture's axes into coefficients in the figure's axes. */
function shRotation(frame) {
  const dirs = Array.from({ length: 200 }, (_, i) => { const z = 1 - (2 * i + 1) / 200, r = Math.sqrt(1 - z * z), a = i * 2.399963229728653; return [r * Math.cos(a), r * Math.sin(a), z]; });
  const P = dirs.map(basis), Q = dirs.map((d) => basis(turnBack(frame, d)));
  const dot = (A, B) => Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => A.reduce((s, r, n) => s + r[i] * B[n][j], 0)));
  const R = solve(dot(P, P), dot(P, Q));
  // proof: the turned coefficients must give the same colour in every direction
  let worst = 0;
  P.forEach((p, n) => { for (let j = 0; j < K; j++) worst = Math.max(worst, Math.abs(p.reduce((s, v, i) => s + v * R[i][j], 0) - Q[n][j])); });
  if (worst > 1e-9) throw new Error(`sheen rotation is off by ${worst}`);
  return R;
}
/** 256 levels that fit the values best (1D k-means from quantiles). */
function codebook(values) {
  const s = Float32Array.from(values).sort(), n = s.length;
  const sums = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + s[i];
  let c = Array.from({ length: 256 }, (_, i) => (s[Math.floor(((i + 0.5) / 256) * n)] + (s[0] + ((s[n - 1] - s[0]) * i) / 255)) / 2);
  const below = (v) => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (s[m] < v) a = m + 1; else b = m; } return a; };
  for (let it = 0; it < 60; it++) {
    const cut = [0, ...c.slice(1).map((v, i) => below((v + c[i]) / 2)), n];
    c = c.map((v, i) => (cut[i + 1] > cut[i] ? (sums[cut[i + 1]] - sums[cut[i]]) / (cut[i + 1] - cut[i]) : v));
  }
  return c;
}
const nearest = (c, v) => { let a = 0, b = 255; while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= v) a = m; else b = m; } return v - c[a] < c[b] - v ? a : b; };
const spread = (v) => { let x = v & 1023; x = (x | (x << 16)) & 0x30000ff; x = (x | (x << 8)) & 0x300f00f; x = (x | (x << 4)) & 0x30c30c3; return (x | (x << 2)) & 0x9249249; };

function zip(files) { // stored, not compressed: the images already are
  const out = [], dir = []; let at = 0;
  for (const [name, data] of files) {
    const nm = Buffer.from(name), h = Buffer.alloc(30), crc = crc32(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const d = Buffer.alloc(46);
    d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt16LE(0x21, 14); d.writeUInt32LE(crc, 16); d.writeUInt32LE(data.length, 20); d.writeUInt32LE(data.length, 24); d.writeUInt16LE(nm.length, 28); d.writeUInt32LE(at, 42);
    out.push(h, nm, data); dir.push(d, nm); at += 30 + nm.length + data.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...out, ...dir, end]);
}

for (const [name, fig] of Object.entries(meta.figures)) {
  const bytes = gunzipSync(readFileSync(join(srcDir, fig.file))), n = fig.gaussians;
  if (bytes.length !== n * meta.planes) throw new Error(`${name}: unexpected size`);
  const p = Array.from({ length: meta.planes }, (_, i) => bytes.subarray(i * n, (i + 1) * n));
  const pos = new Float64Array(n * 3), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let a = 0; a < 3; a++) for (let i = 0, acc = 0; i < n; i++) {
    const z = p[a * 2][i] | (p[a * 2 + 1][i] << 8);
    acc += (z >>> 1) ^ -(z & 1);
    const v = meta.pos.min[a] + acc * meta.pos.step;
    pos[i * 3 + a] = v; min[a] = Math.min(min[a], v); max[a] = Math.max(max[a], v);
  }
  // neighbours in space sit next to each other in the images, which makes the file smaller
  const span = Math.max(...max.map((v, a) => v - min[a])), key = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let a = 0; a < 3; a++) k |= spread(((pos[i * 3 + a] - min[a]) / span) * 1023) << a; key[i] = k; }
  const order = Uint32Array.from({ length: n }, (_, i) => i).filter((i) => p[17][i] / 255 >= 0.02).sort((a, b) => key[a] - key[b]);
  const count = order.length, w = Math.ceil(Math.sqrt(count) / 4) * 4, h = Math.ceil(count / w / 4) * 4;
  const img = () => Buffer.alloc(w * h * 4, 255);
  const lo = img(), hi = img(), scl = img(), rot = img(), col = img(), lab = img();
  const log = (v) => Math.sign(v) * Math.log(Math.abs(v) + 1), mins = min.map(log), maxs = max.map(log);
  for (let o = 0; o < count; o++) {
    const i = order[o], at = o * 4;
    for (let a = 0; a < 3; a++) { const v = Math.round(((log(pos[i * 3 + a]) - mins[a]) / (maxs[a] - mins[a])) * 65535); lo[at + a] = v & 255; hi[at + a] = v >> 8; }
    scl[at] = p[11][i]; scl[at + 1] = p[12][i] + p[11][i]; scl[at + 2] = p[13][i] + p[11][i];
    // rotation: x y z w, one part left out
    const m = p[9][i] & 3, q = [0, 0, 0, 0];
    let sum = 0, r = 0;
    for (let j = 0; j < 4; j++) if (j !== m) { q[j] = p[6 + r++][i] / 127.5 - 1; sum += q[j] * q[j]; }
    const guess = Math.round((p[9][i] & 4 ? -1 : 1) * Math.sqrt(Math.max(0, 1 - sum)) * 127.5 + 127.5);
    q[m] = ((guess + p[10][i]) & 255) / 127.5 - 1;
    const len = Math.hypot(...q), t = [q[3] / len, q[0] / len, q[1] / len, q[2] / len]; // w x y z
    let big = 0;
    for (let j = 1; j < 4; j++) if (Math.abs(t[j]) > Math.abs(t[big])) big = j;
    const sign = t[big] < 0 ? -1 : 1;
    r = 0;
    for (let j = 0; j < 4; j++) if (j !== big) rot[at + r++] = Math.max(0, Math.min(255, Math.round((t[j] * sign * Math.SQRT1_2 + 0.5) * 255)));
    rot[at + 3] = 252 + big;
    col[at] = p[15][i] + p[14][i]; col[at + 1] = p[14][i]; col[at + 2] = p[16][i] + p[14][i]; col[at + 3] = p[17][i];
    lab[at] = p[PLANES][i]; lab[at + 1] = p[PLANES + 1][i]; lab[at + 2] = 0;
  }
  // the palette of sheens, turned into the figure's axes
  const R = shRotation(fig.sh.frame), pal = gunzipSync(readFileSync(join(srcDir, fig.sh.file))), sets = fig.sh.count;
  const val = new Float32Array(sets * K * 3);
  for (let e = 0; e < sets; e++) for (let ch = 0; ch < 3; ch++) for (let i = 0; i < K; i++) {
    let v = 0;
    for (let j = 0; j < K; j++) if (R[i][j]) v += R[i][j] * fig.sh.codebook[pal[(e * K + j) * 3 + ch]];
    val[(e * K + i) * 3 + ch] = v;
  }
  const book = codebook(val), cen = Buffer.alloc(64 * K * Math.ceil(sets / 64) * 3);
  let err = 0, all = 0;
  for (let t = 0; t < val.length; t++) { cen[t] = nearest(book, val[t]); err += (book[cen[t]] - val[t]) ** 2; all += val[t] ** 2; }
  const webp = (b, width, height, channels) => sharp(b, { raw: { width, height, channels } }).webp({ lossless: true, exact: true, effort: 4 }).toBuffer();
  const levels = (f) => Array.from({ length: 256 }, (_, i) => f(i / 255));
  const files = [
    ["meta.json", Buffer.from(JSON.stringify({
      version: 2, asset: { generator: "odisha-thrift pack-to-sog; capture by Christoph Schindelar, CC BY 4.0" }, count, antialias: false,
      means: { mins, maxs, files: ["means_l.webp", "means_u.webp"] },
      scales: { codebook: levels((v) => lnMin + v * (lnMax - lnMin)), files: ["scales.webp"] },
      quats: { files: ["quats.webp"] },
      sh0: { codebook: levels((v) => (v - 0.5) / SH_C0), files: ["sh0.webp"] },
      shN: { count: sets, bands: 3, codebook: book, files: ["shN_centroids.webp", "shN_labels.webp"] },
    }))],
    ...(await Promise.all([["means_l", lo], ["means_u", hi], ["scales", scl], ["quats", rot], ["sh0", col], ["shN_labels", lab]].map(async ([f, b]) => [`${f}.webp`, await webp(b, w, h, 4)]))),
    ["shN_centroids.webp", await webp(cen, 64 * K, Math.ceil(sets / 64), 3)],
  ];
  const out = zip(files);
  writeFileSync(join(outDir, `${name}.sog`), out);
  console.log(`${name}: ${count} points, sheen error ${(100 * Math.sqrt(err / all)).toFixed(2)}% -> ${(out.length / 1e6).toFixed(1)} MB`, files.map(([f, b]) => `${f} ${(b.length / 1e6).toFixed(1)}`).join(", "));
}
