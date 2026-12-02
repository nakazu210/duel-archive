// オフライン対応。初回にアプリ本体と全カード画像を端末に保存する。
// アプリを更新したら VERSION の数字を上げる(古い保存分が入れ替わる)
const VERSION = 'v2';
const CACHE = 'ygo-collection-' + VERSION;
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'cards.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    const data = await (await cache.match('cards.json')).json();
    const imgs = data.cards.map((c) => c.img).filter(Boolean).concat(Object.values(data.covers || {}));
    // 画像は1枚失敗しても止めない
    await Promise.all(imgs.map((u) => cache.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ygo-collection-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isImg = /\/images\//.test(req.url) || /\.png$/.test(req.url);
  e.respondWith(isImg ? cacheFirst(req) : networkFirst(req));
});

// 画像:端末に保存した分をすぐ使う
async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

// 本体:電波があれば最新を取りに行き、3秒で返ってこなければ保存分を使う(店の弱い電波対策)
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
  net.catch(() => {});
  const timeout = new Promise((r) => setTimeout(r, 3000));
  try {
    const res = await Promise.race([net, timeout]);
    if (res) return res;
  } catch {}
  const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
  if (hit) return hit;
  return net;
}
