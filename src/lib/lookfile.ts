import { PackedSplats, utils } from "@sparkjsdev/spark";
import { fetchLook } from "./lookfiles";

/* .look files are made by scripts/bake-looks.mjs: a scan already cut down to the points worth drawing, in the
   layout the graphics card wants. Nothing is left to work out in the visitor's browser. */

type Head = { n: number; bands: 0 | 1 | 2; encoding: PackedSplats["splatEncoding"] };

export async function loadLook(url: string, signal: AbortSignal, onProgress?: (part: number) => void) {
  const res = await fetchLook(url, signal);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get("content-length"));
  let got = 0;
  const counted = res.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, out) {
      got += chunk.length;
      if (total) onProgress?.(Math.min(0.99, got / total));
      out.enqueue(chunk);
    },
  }));
  const buf = await new Response(counted.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headLength = new DataView(buf).getUint32(0, true);
  const { n, bands, encoding } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLength))) as Head;
  const bytes = new Uint8Array(buf, 4 + headLength);
  const { maxSplats } = utils.getTextureSize(n);
  let at = 0;
  // each number is stored as four separate runs of bytes, which packs smaller
  const words = (per: number) => {
    const out = new Uint32Array(maxSplats * per), to = new Uint8Array(out.buffer);
    for (let k = 0; k < per * 4; k++) for (let i = 0, o = k; i < n; i++, o += per * 4) to[o] = bytes[at++];
    return out;
  };
  const packedArray = words(4);
  const extra: Record<string, unknown> = {};
  if (bands > 0) extra.sh1 = words(2);
  if (bands > 1) extra.sh2 = words(4);
  return new PackedSplats({ packedArray, numSplats: n, extra, splatEncoding: encoding });
}
