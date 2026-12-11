/* Vidéos des écrans quand internet tombe.
   Tant que le réseau marche, rien ne change : la télé lit la vidéo en direct.
   En arrière-plan, elle en garde une copie sur son disque ; si le réseau ne répond plus, elle lit cette copie,
   puis revient à la lecture en direct quand la connexion est rétablie. */
import { useEffect, useState } from 'react'

const STORE = 'lc-video-v1'
const NET = { down: false, fails: 0, oks: 0 }
const subs = new Set<() => void>()
const tell = () => subs.forEach(f => f())
const wanted = new Set<string>()
const blobs: Record<string, string> = {}
const abs = (u: string) => { try { return new URL(u, location.href).href } catch { return u } }
const can = () => typeof caches !== 'undefined' && typeof fetch !== 'undefined'

/** Le réseau répond-il ? (on interroge le serveur de la vidéo elle-même, sans rien télécharger) */
async function ping(url: string) {
  const c = typeof AbortController !== 'undefined' ? new AbortController() : null
  const t = setTimeout(() => c?.abort(), 7000)
  try { await fetch(url, { method: 'HEAD', mode: 'no-cors', cache: 'no-store', signal: c?.signal }); return true } catch { return false } finally { clearTimeout(t) }
}

let probing = false
async function probe(urgent = false) {
  if (probing) return
  const url = wanted.values().next().value as string | undefined
  if (!url) return
  probing = true
  const ok = await ping(url)
  probing = false
  if (ok) { NET.fails = 0; NET.oks++; if (NET.down && NET.oks >= 3) { NET.down = false; tell() } } // retour seulement quand la connexion tient depuis un moment
  else { NET.oks = 0; NET.fails++; if (!NET.down && (urgent || NET.fails >= 2)) { NET.down = true; tell() } }
}
let started = false
function start() {
  if (started) return; started = true
  setInterval(() => probe(), 15000)
  addEventListener('offline', () => probe(true))
  addEventListener('online', () => probe())
}

/** La vidéo signale une erreur ou un blocage : on vérifie tout de suite si c'est le réseau. */
export function suspectNetwork() { if (started) probe(true) }
export const netDown = () => NET.down

/** Garde une copie de la vidéo sur le disque de la télé (une seule fois ; refaite si le fichier a changé). */
async function store(url: string) {
  if (!can()) return
  try {
    const c = await caches.open(STORE), hit = await c.match(url)
    if (hit) {
      // même adresse mais fichier remplacé : la taille change → on refait la copie
      const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }).catch(() => null)
      const a = r?.ok ? r.headers.get('content-length') : null, b = hit.headers.get('content-length')
      if (!a || !b || a === b) return
      delete blobs[url]
    }
    const r = await fetch(url, { cache: 'no-store' })
    if (r.ok && r.status === 200) await c.put(url, r)
  } catch { /* disque plein ou réseau coupé : on réessaiera au prochain démarrage */ }
}
let queue: Promise<void> = Promise.resolve()
async function localUrl(url: string) {
  if (blobs[url]) return blobs[url]
  if (!can()) return undefined
  try { const hit = await (await caches.open(STORE)).match(url); if (!hit) return undefined; return (blobs[url] = URL.createObjectURL(await hit.blob())) } catch { return undefined }
}
/** Supprime les copies des vidéos qui ne sont plus dans la médiathèque (le disque des télés est petit). */
export async function pruneCopies(keep: string[]) {
  if (!can() || !keep.length) return
  try { const ok = new Set(keep.map(abs)), c = await caches.open(STORE); for (const k of await c.keys()) if (!ok.has(k.url)) await c.delete(k) } catch { /* */ }
}

/** Adresse à lire : la vidéo en direct, ou sa copie locale quand le réseau ne répond plus. */
export function useOfflineCopy(url: string | undefined, on: boolean) {
  const [local, setLocal] = useState<string | undefined>(undefined)
  const [, bump] = useState(0)
  useEffect(() => {
    if (!on || !url || url.startsWith('blob:') || !can()) return
    const u = abs(url)
    wanted.add(u); start()
    let live = true
    const sync = () => { bump(n => n + 1); if (NET.down) localUrl(u).then(l => { if (live) setLocal(l) }) }
    subs.add(sync); sync()
    // la copie se fait une minute après le démarrage, une vidéo à la fois, pour ne pas gêner la lecture
    const t = setTimeout(() => { queue = queue.then(() => store(u)) }, 60000)
    return () => { live = false; subs.delete(sync); wanted.delete(u); clearTimeout(t) }
  }, [url, on])
  return on && NET.down && local ? local : url
}
