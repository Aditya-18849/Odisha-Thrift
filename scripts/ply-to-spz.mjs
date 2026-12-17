// Compress .ply splats to .spz with Spark's transcoder.
// Usage: node scripts/ply-to-spz.mjs <in.ply> <out.spz>
import { readFileSync, writeFileSync } from "node:fs";
import { transcodeSpz } from "@sparkjsdev/spark";

const [, , src, dst] = process.argv;
const { fileBytes } = await transcodeSpz({
  inputs: [{ fileBytes: new Uint8Array(readFileSync(src)), pathOrUrl: src }],
  maxSh: 0,
  opacityThreshold: 0.02,
});
writeFileSync(dst, fileBytes);
console.log(`${dst}: ${(fileBytes.length / 1e6).toFixed(1)} MB`);
