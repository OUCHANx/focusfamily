/* Focusfamily service worker: lets the app be added to the home screen and opened again without a connection.
   Network first (so updates arrive at once), the last copy from the cache when offline. Only this site's own files. */
const CACHE = "focusfamily-v2";
/* what the program needs to start, whatever the first visit looked at; pictures and 3D files follow with the "keep" message of the page */
const THREE = "./vendor/three-0.170.0/", CORE = ["./", "./manifest.webmanifest", "./assets/icon-192.png", "./js/avatar.js", "./js/chibi.js",
  THREE + "three.module.min.js", ...["controls/OrbitControls", "environments/RoomEnvironment", "geometries/RoundedBoxGeometry", "libs/meshopt_decoder.module", "loaders/GLTFLoader", "modifiers/TessellateModifier", "postprocessing/EffectComposer", "postprocessing/MaskPass", "postprocessing/OutputPass", "postprocessing/Pass", "postprocessing/RenderPass", "postprocessing/ShaderPass", "postprocessing/UnrealBloomPass", "shaders/CopyShader", "shaders/LuminosityHighPassShader", "shaders/OutputShader", "utils/BufferGeometryUtils"].map(f => THREE + "addons/" + f + ".js"),
  "./vendor/supabase-js-2.119.0/supabase.js", "./assets/fonts/zen-maru.css", ...[500, 700, 900].map(w => `./assets/fonts/zen-maru-${w}-a.woff2`)];
const skip = u => u.origin !== location.origin || u.pathname.endsWith("/config.js");
/* one file that cannot be fetched must not keep the others out */
const keep = async list => {
  const c = await caches.open(CACHE);
  await Promise.all(list.map(async f => { try { if (skip(new URL(f, location)) || await c.match(f)) return; const r = await fetch(f); if (r.ok) await c.put(f, r) } catch (e) {} }));
};
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(keep(CORE).then(async () => {
  /* the page is asked for once and kept under both of its names */
  const c = await caches.open(CACHE), r = await c.match("./");
  if (r) await c.put("./index.html", r);
})) });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", e => { if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data.keep)) });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || skip(u)) return;
  const net = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)) } return r });
  /* the folder names in /vendor hold the version: a file there never changes */
  if (u.pathname.includes("/vendor/")) return e.respondWith(caches.match(e.request).then(r => r || net()));
  /* without a connection only a page may be answered with the start page, never a missing picture or script */
  e.respondWith(net().catch(async () => await caches.match(e.request, {ignoreSearch: e.request.mode === "navigate"}) || (e.request.mode === "navigate" && await caches.match("./index.html")) || Response.error()));
});
