/* Écrans du restaurant : la page d'affichage reste utilisable quand internet tombe.
   Réseau d'abord (rien ne change tant que la connexion marche), copie locale sinon.
   Ne touche qu'à la page diffusion et à ses fichiers ; jamais aux vidéos ni au reste du site. */
var C = 'lc-ecran-v1'
self.addEventListener('install', function () { self.skipWaiting() })
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()) })

function wait(ms) { return new Promise(function (_, no) { setTimeout(function () { no(new Error('trop long')) }, ms) }) }
function keep(req, res) { if (res && res.ok) { var copy = res.clone(); caches.open(C).then(function (c) { return c.put(req, copy) }).catch(function () {}) } return res }

/* première visite : la page envoie la liste de ses fichiers déjà chargés pour qu'on en garde une copie */
self.addEventListener('message', function (e) {
  var urls = e.data && e.data.cache
  if (!urls || !urls.length) return
  e.waitUntil(caches.open(C).then(function (c) {
    return Promise.all(urls.map(function (u) {
      return c.match(u, { ignoreVary: true }).then(function (hit) { if (hit) return; return fetch(u).then(function (r) { if (r.ok) return c.put(u, r) }) }).catch(function () {})
    }))
  }))
})

self.addEventListener('fetch', function (e) {
  var r = e.request
  if (r.method !== 'GET' || r.headers.has('range')) return
  var u = new URL(r.url)
  // polices : si internet ne répond pas, on rend une feuille vide plutôt que de bloquer l'affichage
  if (u.hostname === 'fonts.googleapis.com') {
    e.respondWith(Promise.race([fetch(r), wait(4000)]).catch(function () { return new Response('', { headers: { 'content-type': 'text/css' } }) }))
    return
  }
  if (u.origin !== self.location.origin) return
  if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return
  var nav = r.mode === 'navigate'
  if (!nav && u.pathname.indexOf('/assets/') !== 0) return
  e.respondWith(Promise.race([fetch(r), wait(nav ? 8000 : 15000)]).then(function (res) { return keep(r, res) }).catch(function () {
    return caches.open(C).then(function (c) { return c.match(r, { ignoreSearch: nav, ignoreVary: true }) }).then(function (hit) { if (hit) return hit; throw new Error('hors ligne') })
  }))
})
