// Make the small ready-to-draw .look files the site loads, from full scans (.sog, .spz or .ply).
// All the heavy work (merging points into levels of detail) happens here once, not in every visitor's browser.
// Usage: node scripts/bake-looks.mjs <scan> [more scans...]     writes public/scans/<name>[-mid|-low|-side].look
// Needs Google Chrome (runs hidden); set CHROME if it isn't in the usual place. About 30 s a scan.
import http from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scans = process.argv.slice(2);
if (!scans.length) throw new Error("name at least one scan");
const chrome = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Google Chrome not found; set CHROME to its path");

// [name, points, sheen]: "" one piece close up, mid the full figure, low the full figure on phones, side a faint neighbour
const SIZES = [["", 320000, 1], ["mid", 160000, 1], ["low", 100000, 1], ["side", 5000, 0]];

// runs in the browser, which has Spark (S) loaded
const BAKE = String.raw`
window.bake = async (file, name, sizes) => {
const m=new S.SplatMesh({url:location.origin+'/in/'+file});await m.initialized;await m.createLodSplats();
const p=m.packedSplats.lodSplats,t=p.extra.lodTree,P=p.packedArray,out=[];
const width=i=>S.fromHalf(t[i*4+1]>>>16),kids=i=>t[i*4+2]&0xffff;
const c=(i,k)=>P[i*4]>>>(8*k)&255;
// a point whose parts differ in colour (prints, zips, seams) is worth opening more than an even patch of cloth
const size=i=>{let d=0;const n=kids(i),s=t[i*4+3];for(let k=0;k<n;k++)d=Math.max(d,Math.abs(c(s+k,0)-c(i,0)),Math.abs(c(s+k,1)-c(i,1)),Math.abs(c(s+k,2)-c(i,2)));return width(i)*(0.6+Math.min(1.8,d/40))};
for(const [tag,want,bands] of sizes){
 // open up the biggest points first until there are as many as wanted
 const h=[],done=[];const up=x=>{h.push(x);let i=h.length-1;while(i){const q=(i-1)>>1;if(h[q][0]>=h[i][0])break;[h[q],h[i]]=[h[i],h[q]];i=q}};
 const pop=()=>{const r=h[0],l=h.pop();if(h.length){h[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=h.length)break;if(c+1<h.length&&h[c+1][0]>h[c][0])c++;if(h[i][0]>=h[c][0])break;[h[c],h[i]]=[h[i],h[c]];i=c}}return r};
 up([size(0),0]);while(h.length&&h.length+done.length<want){const [,i]=pop();const n=kids(i);if(!n){done.push(i);continue}const s=t[i*4+3];for(let k=0;k<n;k++)up([size(s+k),s+k])}
 let ids=done.concat(h.map(x=>x[1]));
 // neighbours next to each other: the file packs smaller
 const q=v=>{let x=Math.max(0,Math.min(1023,v))|0;x=(x|x<<16)&0x30000ff;x=(x|x<<8)&0x300f00f;x=(x|x<<4)&0x30c30c3;return(x|x<<2)&0x9249249};
 const key=i=>{const x=S.fromHalf(t[i*4]&65535),y=S.fromHalf(t[i*4]>>>16),z=S.fromHalf(t[i*4+1]&65535);return (q((x+1)*500)|q(y*500)<<1|q((z+1)*500)<<2)>>>0};
 ids=ids.map(i=>[key(i),i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);const n=ids.length;
 const parts=[[P,4]];if(bands>0)parts.push([p.extra.sh1,2]);if(bands>1)parts.push([p.extra.sh2,4]);
 const words=parts.reduce((s,x)=>s+x[1],0),body=new Uint8Array(n*words*4);let at=0;
 for(const [a,w] of parts)for(let k=0;k<w;k++)for(let b=0;b<4;b++){for(let j=0;j<n;j++)body[at++]=a[ids[j]*w+k]>>>(8*b)&255}
 const head=new TextEncoder().encode(JSON.stringify({n,bands,encoding:p.splatEncoding})),all=new Uint8Array(4+head.length+body.length);new DataView(all.buffer).setUint32(0,head.length,true);all.set(head,4);all.set(body,4+head.length);
 const z=await new Response(new Blob([all]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 await fetch('/out/'+name+(tag?'-'+tag:'')+'.look',{method:'POST',body:z});out.push(name+(tag?'-'+tag:'')+'.look: '+n+' points, '+(z.byteLength/1e6).toFixed(2)+' MB')}
m.dispose();return out.join("\n")}`;
const PAGE = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">import * as S from "/spark.js";window.S=S;${BAKE}
const say=(m)=>fetch("/done",{method:"POST",body:m});
try{for(const[i,name]of ${JSON.stringify(scans.map((s, i) => [i + "/" + basename(s), basename(s).replace(/\.\w+$/, "")]))})await fetch("/log",{method:"POST",body:await bake(i,name,${JSON.stringify(SIZES)})});await say("")}catch(e){await say("failed: "+(e.stack||e))}</script>`;

const profile = mkdtempSync(join(tmpdir(), "bake-"));
let browser;
const finish = (message) => {
  if (message) console.error(message);
  browser.once("exit", () => {
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
    process.exit(message ? 1 : 0);
  });
  browser.kill();
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url);
  if (req.method === "POST") {
    const parts = [];
    req.on("data", (c) => parts.push(c)).on("end", () => {
      const body = Buffer.concat(parts);
      res.end();
      if (url.startsWith("/out/")) writeFileSync(join(root, "public/scans", basename(url)), body);
      else if (url === "/log") console.log(body.toString());
      else if (url === "/done") finish(body.toString());
    });
    return;
  }
  if (url === "/") return res.setHeader("content-type", "text/html").end(PAGE);
  const file = url === "/spark.js" ? join(root, "node_modules/@sparkjsdev/spark/dist/spark.module.js") : url.startsWith("/three/") ? join(root, "node_modules", url) : url.startsWith("/in/") ? scans[parseInt(url.slice(4))] : "";
  if (!file || !existsSync(file)) return res.writeHead(404).end();
  res.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "application/octet-stream").end(readFileSync(file));
});
server.listen(0, "127.0.0.1", () => {
  browser = spawn(chrome, ["--headless=new", `--user-data-dir=${profile}`, "--no-first-run", `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" });
});
setTimeout(() => finish("gave up after 10 minutes"), 600e3).unref();
