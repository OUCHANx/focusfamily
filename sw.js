/* Focusfamily service worker: opens the app quickly on a weak connection and without one. Only this site's own files.
   the page          asked for anew each time, but after 3 s without an answer (or at once without a connection) the kept copy opens
   addresses ?v=…    and /vendor hold the state of the file in their name: once kept they are never asked for again.
                     tools/fmt.mjs writes these numbers, so a new version of the app only loads the files that really changed
   everything else   (letters, icons, manifest, config.js): the kept copy at once, a fresh one is fetched for the next visit
   A missing picture or script is never answered with the page. The page sends {keep, files} once the town stands (keepFiles in index.html):
   only then the core below and the files of this visit are stored, and files of older versions are thrown away. */
const CACHE = "focusfamily-files", WAIT = 3000, PAGE = "./index.html", THREE = "./vendor/three-0.170.0/";
const CORE = [PAGE, "./manifest.webmanifest", "./config.js", "./assets/icon-192.png",
  THREE + "three.module.min.js", ...["controls/OrbitControls", "environments/RoomEnvironment", "geometries/RoundedBoxGeometry", "libs/meshopt_decoder.module", "loaders/GLTFLoader", "modifiers/TessellateModifier", "postprocessing/EffectComposer", "postprocessing/MaskPass", "postprocessing/OutputPass", "postprocessing/Pass", "postprocessing/RenderPass", "postprocessing/ShaderPass", "postprocessing/UnrealBloomPass", "shaders/CopyShader", "shaders/LuminosityHighPassShader", "shaders/OutputShader", "utils/BufferGeometryUtils"].map(f => THREE + "addons/" + f + ".js"),
  "./vendor/supabase-js-2.119.0/supabase.js", "./assets/fonts/zen-maru.css", ...[500, 700, 900].map(w => `./assets/fonts/zen-maru-${w}-a.woff2`)];
const HOME = new URL("./", location).href, full = f => new URL(f, HOME).href;
/* the operator page, the version number and this file always come from the network */
const skip = u => !u.href.startsWith(HOME) || /\/(admin\.html|version\.json|sw\.js)$/.test(u.pathname);
const fixed = u => u.search.startsWith("?v=") || u.pathname.includes("/vendor/");
const put = async (key, r) => { try { if (r.status === 200) await (await caches.open(CACHE)).put(key, r) } catch (e) {} };

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("message", e => { if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data)) });
async function keep({keep, files}) {
  const c = await caches.open(CACHE), core = CORE.map(full);
  /* one file that cannot be fetched must not keep the others out */
  await Promise.all([...new Set([...core, ...keep.map(full)])].map(async f => {
    try { if (!skip(new URL(f)) && !await c.match(f)) await put(f, await fetch(f)) } catch (x) {}
  }));
  if (!Array.isArray(files) || !files.length) return;
  const now = new Set([...core, ...files.map(full)]);
  for (const q of await c.keys()) if (fixed(new URL(q.url)) && !now.has(q.url)) await c.delete(q);
}

/* the page; invitations and other endings of the address all share one copy. A page that a filter put in its place is not kept. */
let waiting = null;
async function open(e) {
  const old = await caches.match(full(PAGE)), stop = new AbortController();
  /* an older request without an answer would hold up this one (browsers ask for one address once at a time) */
  waiting?.abort();
  waiting = old ? stop : null;
  const net = fetch(PAGE, {cache: "no-cache", signal: stop.signal}).then(r => {
      if (!r.ok && old) throw 0;
      const copy = r.clone();
      e.waitUntil(copy.text().then(x => x.includes("focusfamily") && put(full(PAGE), new Response(x, {headers: {"content-type": "text/html; charset=utf-8"}}))).catch(() => {}));
      return r;
    });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net, new Promise(r => setTimeout(r, WAIT, old))]).catch(() => old);
}
async function file(e, u) {
  const old = await caches.match(e.request);
  if (old && fixed(u)) return old;
  const net = fetch(e.request).then(r => { e.waitUntil(put(e.request, r.clone())); return r });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return old;
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || skip(u)) return;
  if (e.request.mode !== "navigate") return e.respondWith(file(e, u));
  if (u.href.split(/[?#]/)[0] === HOME || u.pathname.endsWith("/index.html")) e.respondWith(open(e));
});
