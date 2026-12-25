/* Focusfamily service worker: opens the app quickly on a weak connection and without one. Only this site's own files.
   the page          asked for anew each time, but when it is not there completely after 3 s (or at once without a connection) the kept copy opens
   addresses ?v=…    and /vendor hold the state of the file in their name: once kept they are never asked for again.
                     tools/fmt.mjs writes these numbers, so a new version of the app only loads the files that really changed
   everything else   (letters, icons, manifest, config.js): the kept copy at once, a fresh one is fetched for the next visit
   pages beside it   (privacy/, rules/ …) come from the network. Without a connection only help/ opens (somebody may need it just then), the others get a short answer
   A missing picture or script is never answered with the page. The page sends {keep, files} once the town stands (keepFiles in js/app/install.js):
   only then the core below and the files of this visit are stored, and files of older versions are thrown away.
   The page is kept only together with its scripts: a new page without them could not start without a connection.
   The first versions of the app had their worker in sw.js. That file MUST stay byte for byte as it is: a changed sw.js would be fetched by itself in the middle of
   a visit, and Chrome then waits for minutes at the next reload if the old worker was still handing out a file. So the page changes over to this file once
   everything is loaded (keepFiles). An older worker is never pushed aside (no skipWaiting): this one takes over when the last tab is closed. Until then it already
   stores the new copies and takes the old ones away; the older worker finds these too, because it looks in every cache. */
const CACHE = "focusfamily-files", WAIT = 3000, PAGE = "./index.html", HELP = "./help/index.html", THREE = "./vendor/three-0.170.0/";
const CORE = [PAGE, HELP, "./manifest.webmanifest", "./config.js", "./assets/icon-192.png",
  THREE + "three.module.min.js", ...["controls/OrbitControls", "environments/RoomEnvironment", "geometries/RoundedBoxGeometry", "libs/meshopt_decoder.module", "loaders/GLTFLoader", "modifiers/TessellateModifier", "postprocessing/EffectComposer", "postprocessing/MaskPass", "postprocessing/OutputPass", "postprocessing/Pass", "postprocessing/RenderPass", "postprocessing/ShaderPass", "postprocessing/UnrealBloomPass", "shaders/CopyShader", "shaders/LuminosityHighPassShader", "shaders/OutputShader", "utils/BufferGeometryUtils"].map(f => THREE + "addons/" + f + ".js"),
  "./vendor/supabase-js-2.119.0/supabase.js", "./assets/fonts/ff-maru.css", ...[500, 700, 800].map(w => `./assets/fonts/ff-maru-${w}-a.woff2`)];
const HOME = new URL("./", location).href, full = f => new URL(f, HOME).href;
/* the address where the page was opened (/, /index.html or an invitation): the browser still has that copy, so the page does not travel a second time to be kept */
const opened = u => { const at = String(u).split(/[?#]/)[0]; return at === HOME || at === full(PAGE) ? String(u) : HOME };
/* the operator page, the version number and this file always come from the network */
const skip = u => !u.href.startsWith(HOME) || /\/(admin\.html|version\.json|sw\.js|worker\.js)$/.test(u.pathname);
const fixed = u => u.search.startsWith("?v=") || u.pathname.includes("/vendor/");
/* The number behind ?v= is the beginning of the SHA-256 of the file (tools/files.mjs). While a new version is spread over the servers, one of them can still hand out the old file
   for the new address. Kept, such a copy would stay wrong for ever: it is used this once and asked for again the next time */
const right = async (u, r) => {
  const v = String(u).match(/\?v=(\w+)$/)?.[1];
  if (!v) return true;
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()));
  return [...h.slice(0, 3)].map(x => x.toString(16).padStart(2, "0")).join("") === v;
};
const has = async q => await (await caches.open(CACHE)).match(q) || caches.match(q);
/* what a filter or another address put in the place of the page is not kept */
/* how many new pages are on their way right now: until one is whole, no kept page names its scripts */
let coming = 0;
const put = async (key, r) => {
  const page = key === full(PAGE);
  if (page) coming++;
  try {
    if (r.status !== 200 || r.redirected) return;
    if (page || key === full(HELP)) {
      const x = await r.text();
      if (!x.toLowerCase().includes("focusfamily")) return;
      /* a slow line shows the old page while the new one still comes: its scripts are fetched here. When one of them does not come, the old page stays kept */
      if (page) await Promise.all([...x.matchAll(/"\.\/(js\/[^"]+\?v=\w+)"/g)].map(async ([, f]) => {
        if (await has(full(f))) return;
        const q = await fetch(full(f));
        if (q.status !== 200 || q.redirected || !await right(f, q)) throw 0;
        await (await caches.open(CACHE)).put(full(f), q);
      }));
      r = new Response(x, {headers: {"content-type": "text/html; charset=utf-8"}});
    } else if (!await right(key.url || key, r)) return;
    await (await caches.open(CACHE)).put(key, r);
  } catch (e) {} finally { if (page) coming-- }
};
/* copies of older workers go as soon as the page itself is stored here */
async function sweep() {
  if (await (await caches.open(CACHE)).match(full(PAGE))) for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
}
self.addEventListener("activate", e => e.waitUntil(sweep().then(() => self.clients.claim())));

self.addEventListener("message", e => { if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data).then(sweep)) });
let helped = false;
async function keep({keep, files, waits, page}) {
  const c = await caches.open(CACHE), core = CORE.map(full), from = opened(page);
  /* while an older worker is in charge nobody renews the page here */
  if (waits) await put(full(PAGE), await fetch(from, {cache: "no-cache"}).catch(() => new Response("")));
  /* one file that cannot be fetched must not keep the others out */
  await Promise.all([...new Set([...core, ...keep.map(full)])].filter(f => f !== full(HELP)).map(async f => {
    try { if (!skip(new URL(f)) && !await c.match(f)) await put(f, await fetch(f === full(PAGE) ? from : f)) } catch (x) {}
  }));
  /* the help page is asked for anew each time the worker starts: its telephone numbers must not grow old */
  if (!helped) await put(full(HELP), await fetch(HELP, {cache: "no-cache"}).then(r => { helped = r.ok; return r }, () => new Response("")));
  const kept = await c.keys();
  if (coming || !Array.isArray(files) || !files.length) return;
  /* the page that asks can be an older one than the page that is kept: what the kept one names stays */
  const now = new Set([...core, ...files.map(full)]), p = await (await c.match(full(PAGE)))?.text() || "";
  for (const q of kept) if (fixed(new URL(q.url)) && !now.has(q.url) && !p.includes(q.url.slice(HOME.length))) await c.delete(q);
}

/* the page; invitations and other endings of the address all share one copy. A page that a filter put in its place is not kept.
   With a kept copy at hand the new page is handed over only when it has arrived completely: one that stops half-way (a tunnel, another tab that opens) would never finish loading. */
const waiting = new Set();
async function open(e) {
  const old = await has(full(PAGE)), me = {stop: new AbortController(), at: Date.now()};
  /* an older request that has no answer for more than 3 s would hold up this one (browsers ask for one address once at a time); a younger one belongs to a tab that opens right now */
  for (const w of waiting) if (me.at - w.at > WAIT) w.stop.abort();
  if (old) waiting.add(me);
  const net = fetch(HOME, {cache: "no-cache", redirect: "manual", signal: me.stop.signal}).then(async r => {
      /* the site has moved: the browser follows by itself, with the whole address */
      if (r.type === "opaqueredirect") return fetch(e.request);
      if (!r.ok && old) throw 0;
      if (old) r = new Response(await r.arrayBuffer(), {headers: {"content-type": r.headers.get("content-type") || "text/html; charset=utf-8"}});
      e.waitUntil(put(full(PAGE), r.clone()));
      return r;
    }).finally(() => waiting.delete(me));
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net, new Promise(r => setTimeout(r, WAIT, old))]).catch(() => old);
}
/* a page beside the app. index.html knows these addresses: opened there it says that this page needs a connection, and shows the way back */
async function beside(e, u) {
  const help = /\/help\/(index\.html)?$/.test(u.pathname), old = help && await has(full(HELP));
  const net = fetch(e.request).then(r => { if (help) e.waitUntil(put(full(HELP), r.clone())); return r });
  if (!old) return net.catch(async x => await has(full(PAGE)) || Promise.reject(x));
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net, new Promise(r => setTimeout(r, WAIT, old))]).catch(() => old);
}
async function file(e, u) {
  const old = await has(e.request);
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
  const at = u.href.split(/[?#]/)[0];
  if (at === HOME || at === full(PAGE)) return e.respondWith(open(e));
  if (/\/(index\.html)?$/.test(at)) e.respondWith(beside(e, u));
});
/* Android tells only this file about a tap on a notification: the open app comes to the front, or it opens */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(l => {
    const w = l.find(c => [HOME, full(PAGE)].includes(c.url.split(/[?#]/)[0]));
    return w ? w.focus() : self.clients.openWindow(full(PAGE));
  }));
});
