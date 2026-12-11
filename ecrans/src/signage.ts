/* Logique commune aux écrans : programmation horaire, durée des visuels, position dans la boucle (synchro). */
import type { Media, PlayItem, Playlist, Shop } from './types'

const hm = (s?: string) => { if (!s) return null; const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0) }
/** L'élément est-il programmé à cet instant ? (jours + plage horaire, plage pouvant passer minuit) */
export function activeNow(it: PlayItem, d = new Date()) {
  if (it.days?.length && !it.days.includes(d.getDay())) return false
  const f = hm(it.from), t = hm(it.to)
  if (f === null && t === null) return true
  const n = d.getHours() * 60 + d.getMinutes()
  const a = f ?? 0, b = t ?? 1440
  return a <= b ? n >= a && n < b : n >= a || n < b
}
export function itemSeconds(it: PlayItem, m?: Media) {
  if (it.duration > 0) return it.duration
  if (m?.kind === 'video' && m.duration) return m.duration
  return 8
}
/** Position dans la boucle à l'instant t : tous les écrans en mode synchro calculent la même chose → ils changent ensemble. */
export function position(items: PlayItem[], media: Record<string, Media>, t: number, base = 0) {
  const durs = items.map(i => itemSeconds(i, media[i.media_id]) * 1000)
  const total = durs.reduce((a, b) => a + b, 0)
  if (!total) return null
  let p = ((t - base) % total + total) % total
  for (let i = 0; i < durs.length; i++) {
    if (p < durs[i]) return { index: i, elapsed: p, remaining: durs[i] - p, total, cycle: Math.floor((t - base) / total) }
    p -= durs[i]
  }
  return { index: 0, elapsed: 0, remaining: durs[0], total, cycle: 0 }
}
export const fmtDur = (s: number) => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60) ? Math.round(s % 60) + ' s' : ''}` : `${Math.round(s * 10) / 10} s`
export const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

/** Minutes écoulées depuis minuit, heure française (quel que soit le réglage horaire de la télé). */
export function parisMinutes(t = Date.now()) {
  try {
    const parts = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(t))
    const h = Number(parts.find(p => p.type === 'hour')?.value) % 24, m = Number(parts.find(p => p.type === 'minute')?.value)
    if (Number.isFinite(h) && Number.isFinite(m)) return h * 60 + m
  } catch { /* */ }
  const d = new Date(t); return d.getHours() * 60 + d.getMinutes()
}
/** Les écrans de ce point de vente sont-ils en veille à cet instant ? (plage pouvant passer minuit) */
export function asleep(s: Pick<Shop, 'sleep_enabled' | 'sleep_from' | 'sleep_to'> | null | undefined, t = Date.now()) {
  if (!s || !s.sleep_enabled || !s.sleep_from || !s.sleep_to || s.sleep_from === s.sleep_to) return false
  const f = hm(s.sleep_from)!, e = hm(s.sleep_to)!, n = parisMinutes(t)
  return f < e ? n >= f && n < e : n >= f || n < e
}

/* ---------- points de vente ---------- */
/** La playlist telle qu'elle passe dans un point de vente : chaque visuel est remplacé par sa variante locale quand il y en a une.
    Tous les écrans d'un même point de vente obtiennent la même liste → la synchro entre eux reste exacte. */
export function resolvePlaylist(pl: Playlist | null, shopId: string | null | undefined, media: Record<string, Media>): Playlist | null {
  if (!pl || !shopId) return pl
  let changed = false
  const items = pl.items.map(it => { const v = it.variants?.[shopId]; if (v && media[v] && v !== it.media_id) { changed = true; return { ...it, media_id: v } } return it })
  return changed ? { ...pl, items } : pl
}
/** Une playlist est-elle diffusable dans ce point de vente ? (commune, ou réservée à celui-ci) */
export const playlistFor = (pl: Playlist, shopId: string | null | undefined) => !pl.shop_id || pl.shop_id === shopId
/** Nombre de visuels d'une playlist qui ont une variante pour ce point de vente. */
export const variantCount = (pl: Playlist, shopId: string) => pl.items.filter(i => i.variants?.[shopId]).length
