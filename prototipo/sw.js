/*
 * Service worker do app instalado.
 * Estratégia "rede primeiro": sempre tenta a versão mais nova; sem internet, abre a
 * última versão guardada. Os dados da agenda (Supabase) NUNCA passam por aqui:
 * vêm sempre direto do servidor, para ninguém ver agenda velha achando que é a atual.
 */
const CACHE = 'agenda-v10';
const ARQUIVOS = ['app', 'app.css', 'app.js', 'regras.js', 'dados.js', 'dados-nuvem.js', 'config.js',
  'manifest.webmanifest', 'icones/icone-192.png', 'icones/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase e CDN: direto da rede
  e.respondWith(
    fetch(e.request)
      .then((r) => { if (!r.ok || r.redirected) return r; const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('app'))),
  );
});
