/* Which file each device needs, and an early start on fetching it. Kept apart from the 3D code,
   so the model can download while that code is still loading. */

type Device = Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
export const savesData = () => !!(navigator as Device).connection?.saveData;
/** Phones and modest computers get the lighter models. */
const isLight = (mobile: boolean) => mobile || navigator.hardwareConcurrency <= 4 || ((navigator as Device).deviceMemory ?? 8) <= 4;

/** side: faint neighbour, main: full figure, close: one piece close up. Scans that aren't .look files have one size. */
export function lookFile(scan: string, use: "side" | "main" | "close", mobile: boolean) {
  if (!scan.endsWith(".look")) return scan;
  const light = isLight(mobile);
  const size = use === "side" ? "-side" : use === "main" ? (light ? "-low" : "-mid") : light ? "-mid" : "";
  return scan.replace(".look", `${size}.look`);
}

const early = new Map<string, Promise<Response>>();
export function fetchEarly(url: string) {
  if (!url.endsWith(".look") || early.has(url)) return;
  const res = fetch(url);
  res.catch(() => early.delete(url));
  early.set(url, res);
}
/** The early download if there is one (it can be read only once), otherwise a new one. */
export function fetchLook(url: string, signal: AbortSignal) {
  const res = early.get(url);
  early.delete(url);
  return res ?? fetch(url, { signal });
}
