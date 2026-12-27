// Usa la red primero para recibir mejoras; si no hay internet, usa la copia guardada.
const CACHE = 'mis-finanzas-3';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'app.js', 'logica.js', 'banco.js', 'qr.js', 'correo.gs.txt', 'correo-permisos.json', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, {cache:'reload'}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mis-finanzas-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, {cache:'no-cache'}).then(r => { if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(e.request, {ignoreSearch:true})).then(r => r || Response.error())));
});
