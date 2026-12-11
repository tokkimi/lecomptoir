/* Lecteur d'écran : double tampon (le visuel suivant est déjà chargé, caché), transitions sans coupure,
   boucle calée sur l'horloge → plusieurs écrans en mode synchro changent au même moment. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { mediaSrc } from './store'
import { Brand } from './brand'
import { pruneCopies, suspectNetwork, useOfflineCopy } from './offline'
import { activeNow, position } from './signage'
import type { Media, PlayItem, Playlist } from './types'

/* Télés connectées (LG webOS, Samsung Tizen…) : la vidéo est dessinée sur une couche matérielle à part ;
   la moindre transparence ou superposition la rend noire. On passe en lecture simple : un seul visuel à la fois, coupe franche. */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('simple') : null
export const SIMPLE = q === '1' || (q !== '0' && typeof navigator !== 'undefined' && /SmartTV|Web0S|webOS|NetCast|Tizen|HbbTV|BRAVIA|VIDAA|Hisense|NETTV/i.test(navigator.userAgent))

const SLIDE = new Set(['glisse-gauche', 'glisse-droite', 'glisse-haut'])

type Props = { playlist: Playlist | null; media: Media[]; sync: boolean; offset?: number; preview?: boolean; orientation?: 'horizontal' | 'vertical'; turn?: number; precise?: boolean }

export function Player({ playlist, media, sync, offset = 0, preview, orientation, turn, precise }: Props) {
  const byId = useMemo(() => Object.fromEntries(media.map(m => [m.id, m])), [media])
  const [srcs, setSrcs] = useState<Record<string, string>>({})
  useEffect(() => { let live = true; Promise.all(media.map(async m => [m.id, await mediaSrc(m)] as const)).then(r => live && setSrcs(Object.fromEntries(r))); return () => { live = false } }, [media])
  useEffect(() => { if (!preview && media.length) pruneCopies(media.flatMap(m => [m.url, m.url_r270 || '']).filter(u => u && !u.startsWith('idb:'))) }, [media, preview])
  const [now, setNow] = useState(Date.now() + offset)
  useEffect(() => { const i = setInterval(() => setNow(Date.now() + offset), 120); return () => clearInterval(i) }, [offset])
  const base = useRef(sync ? 0 : Date.now() + offset)
  useEffect(() => { base.current = sync ? 0 : Date.now() + offset }, [sync, offset, playlist?.id])

  // éléments programmés maintenant (re-filtré chaque minute)
  const minute = Math.floor(now / 60000)
  const items = useMemo(() => (playlist?.items || []).filter(i => byId[i.media_id] && activeNow(i, new Date(minute * 60000))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playlist, byId, minute])

  const pos = position(items, byId, now, base.current)
  const prevRef = useRef<{ key: string; idx: number; until: number } | null>(null)
  const curRef = useRef<{ key: string; idx: number } | null>(null)
  const enter = useRef<Record<string, number>>({})

  if (!pos || !items.length) { diag(`aucun visuel (playlist ${playlist ? playlist.items.length : 'absente'}, médias ${media.length})`); return <Idle /> }
  const solo = items.length === 1
  const curKey = solo ? 'solo' : `${pos.cycle}-${pos.index}`
  const it = items[pos.index]
  if (curRef.current?.key !== curKey) {
    if (curRef.current && !solo) prevRef.current = { ...curRef.current, until: now + it.transition_ms }
    curRef.current = { key: curKey, idx: pos.index }
    enter.current[curKey] = pos.elapsed
  }
  const prev = prevRef.current && prevRef.current.until > now && items[prevRef.current.idx] ? prevRef.current : null
  const nIdx = (pos.index + 1) % items.length
  const nextKey = solo ? null : `${pos.index + 1 >= items.length ? pos.cycle + 1 : pos.cycle}-${nIdx}`

  const layer = (key: string, idx: number, role: 'cur' | 'prev' | 'next') => {
    const item = items[idx], m = byId[item.media_id]
    const t = it.transition, ms = it.transition_ms
    const anim = t === 'aucune' || solo || (SIMPLE && !preview) ? undefined
      : role === 'cur' ? `sg-in-${t} ${ms}ms cubic-bezier(.4,0,.2,1) ${-Math.min(enter.current[key] ?? 0, ms)}ms both`
      // l'ancien visuel reste affiché sous le nouveau (fondu, zoom, flou…) : jamais de passage par le noir
      : role === 'prev' ? (SLIDE.has(t) ? `sg-out-${t} ${ms}ms cubic-bezier(.4,0,.2,1) 0ms both` : undefined) : undefined
    // la vidéo suivante ne se charge que dans les dernières secondes : les télés ont peu de décodeurs vidéo
    const src = role === 'next' && m.kind === 'video' && pos.remaining > 8000 ? undefined : srcs[m.id]
    return <Layer key={key} m={m} src={src} item={item} role={role} elapsed={role === 'cur' ? pos.elapsed : 0} sync={sync} loop={solo} offset={offset} screen={orientation} turn={turn} preview={preview} precise={precise} style={{ animation: anim, zIndex: role === 'cur' ? 3 : role === 'prev' ? 2 : 1 }} />
  }
  if (SIMPLE && !preview) return <div className="sg sg--simple">{layer(curKey, pos.index, 'cur')}</div>
  return (
    <div className={`sg${preview ? ' sg--preview' : ''}`}>
      {nextKey && nextKey !== curKey && layer(nextKey, nIdx, 'next')}
      {prev && prev.key !== curKey && layer(prev.key, prev.idx, 'prev')}
      {layer(curKey, pos.index, 'cur')}
      {it.transition === 'lumiere' && !solo && pos.elapsed < it.transition_ms && <div className="sg-flash" style={{ animationDuration: it.transition_ms + 'ms', animationDelay: -pos.elapsed + 'ms' }} />}
    </div>
  )
}

function Layer({ m, src: src0, item, role, elapsed, sync, loop, offset = 0, screen, turn, preview, precise, style }: { m: Media; src?: string; item: PlayItem; role: 'cur' | 'prev' | 'next'; elapsed: number; sync: boolean; loop: boolean; offset?: number; turn?: number; preview?: boolean; precise?: boolean; screen?: 'horizontal' | 'vertical'; style: React.CSSProperties }) {
  // télé tournée : vidéo déjà pivotée si on l'a, sinon on pivote le visuel lui-même (les photos pivotent sans souci)
  const pre = !!turn && turn === 270 && m.kind === 'video' && !!m.url_r270
  const remote0 = pre && src0 ? m.url_r270 : src0
  // internet coupé : la télé lit la copie gardée sur son disque (voir offline.ts)
  const remote = useOfflineCopy(remote0, m.kind === 'video' && role === 'cur' && !preview)
  // vidéo en boucle : téléchargée une fois et gardée en mémoire → reboucle instantanément, sans re-télécharger (télés LG)
  const src = useLocalCopy(remote, m.kind === 'video' && loop && !preview && !SIMPLE) // télés LG : lecture en direct (depuis la mémoire elles lisent trop lentement et dérivent) // l'aperçu de l'admin ne télécharge pas tout en mémoire
  const v = useRef<HTMLVideoElement>(null)
  const offRef = useRef(offset); offRef.current = offset
  useEffect(() => {
    const el = v.current; if (!el) return
    // les télés (LG, Samsung) n'acceptent le lancement automatique que si la vidéo est muette « pour de vrai »
    el.muted = true; el.defaultMuted = true; el.setAttribute('muted', ''); el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', '')
    if (role !== 'cur') { if (role === 'next') { el.pause(); try { el.currentTime = 0 } catch { /* */ } } return }
    const start = performance.now() - elapsed
    // vidéo seule en boucle + synchro : la position vient directement de l'horloge commune → tous les écrans restent calés, boucle après boucle
    const want = () => loop && sync && el.duration ? ((Date.now() + offRef.current) / 1000) % el.duration : ((performance.now() - start) / 1000) % (el.duration || Infinity)
    const drift = () => { const d = Math.abs(el.currentTime - want()); return Math.min(d, (el.duration || Infinity) - d) }
    // écart signé (+ = en avance), ramené dans la boucle
    const ahead = () => { const D = el.duration || 0; let d = el.currentTime - want(); if (D) { if (d > D / 2) d -= D; if (d < -D / 2) d += D } return d }
    let lastSeek = 0, rateOk = true, slowTicks = 0, lastD = 0, lastT = -1, stall = 0
    // mur d'écrans : on se cale sur la prochaine seconde pile (les vidéos ont une image-clé chaque seconde, la télé y saute exactement),
    // on attend en pause, puis on démarre au moment précis où l'horloge commune y arrive
    const wall = loop && sync
    const LAT_KEY = precise ? 'lc_wall_lat5' : 'lc_wall_lat4'
    let aligning = false, lastAlign = -1e9, checkLat = false
    let lat = (() => { try { const v = parseFloat(localStorage.getItem(LAT_KEY) || ''); return Number.isFinite(v) ? v : precise ? 1.5 : 0.1 } catch { return precise ? 1.5 : 0.1 } })()
    const samples: number[] = []
    const align = () => {
      const D = el.duration; if (!wall || aligning || !Number.isFinite(D) || performance.now() - lastAlign < (precise ? 15000 : 60000)) return false
      // apprend le temps de démarrage réel de cette télé à partir de l'écart stable mesuré depuis le dernier recalage
      if (samples.length >= 4) {
        const m = [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)]
        if (precise && Math.abs(m) < 8) lat = Math.min(6, Math.max(0, lat - m * 0.8)) // délai de démarrage propre à cette télé (les LG : 1,5 à 5 s)
        try { localStorage.setItem(LAT_KEY, lat.toFixed(3)) } catch { /* */ }
      }
      samples.length = 0
      aligning = true; lastAlign = performance.now()
      let tgt = Math.ceil(want() + 1 + (precise ? lat : 0)); if (tgt > D - 1) tgt = Math.max(0, Math.ceil(tgt - D)) // on vise assez loin pour laisser à la télé le temps de démarrer
      el.pause(); el.playbackRate = 1; try { el.currentTime = tgt } catch { /* */ }
      const wait = ((((tgt - want()) % D) + D) % D) - lat
      setTimeout(() => { aligning = false; checkLat = true; const p = el.play(); if (p) p.catch(() => {}) }, Math.max(0, wait * 1000))
      return true
    }
    const seek = () => { if (performance.now() - lastSeek < 10000) return; lastSeek = performance.now(); try { el.currentTime = want() } catch { /* */ } }
    const go = () => {
      if (aligning) return
      if (wall && Number.isFinite(el.duration) && drift() > 0.15 && align()) return
      if (!wall && sync && Number.isFinite(el.duration) && drift() > 1.5) seek()
      const p = el.play(); if (p) p.then(() => diag('lecture'), e => diag('bloquée: ' + (e?.name || e)))
    }
    go()
    // surveillance : si la vidéo s'arrête ou ne démarre pas, on la relance (puis on la recharge)
    // surveillance douce : on relance seulement une vidéo en pause ; on ne recharge qu'en cas d'erreur réelle
    const iv = setInterval(() => {
      if (aligning) return
      if (el.ended) { if (loop) { if (!(wall && align())) { try { el.currentTime = sync ? want() : 0 } catch { /* */ } go() } } return }
      if (el.error) { diag('erreur vidéo ' + el.error.code); suspectNetwork(); el.load(); go(); return }
      // vidéo figée (les LG restent parfois coincées au rebouclage) : on la relance à la bonne seconde
      if (wall && !el.paused && !aligning) {
        if (Math.abs(el.currentTime - lastT) < 0.05) { if (++stall >= 2) { stall = 0; suspectNetwork(); try { el.currentTime = want() } catch { /* */ } const p = el.play(); if (p) p.catch(() => {}) } }
        else stall = 0
        lastT = el.currentTime
      }
      if (el.paused) go()
      else if (wall && el.readyState >= 3) {
        const d = ahead()
        // on laisse la vidéo se stabiliser quelques secondes après une relance avant de mesurer
        if (checkLat) { if (performance.now() - lastAlign > 6000 + lat * 1000) checkLat = false; el.playbackRate = 1 }
        else {
          if (Math.abs(d) < 3) { samples.push(d); if (samples.length > 5) samples.shift() }
          const med = samples.length >= 3 ? [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)] : 0
          // les télés LG ignorent la vitesse de lecture et donnent une position approximative : on ne corrige qu'un vrai décalage (> 1 s), sans s'acharner
          el.playbackRate = 1
          if (Math.abs(d) > 3 || (precise ? samples.length >= 4 && Math.abs(med) > 0.3 : samples.length >= 5 && Math.abs(med) > 2)) align() // gros décalage : recalage immédiat
        }
      }
      else if (!wall && loop && el.readyState >= 3) {
        // recalage en douceur : on ralentit ou accélère de 5 % au lieu de sauter (les sauts font « accélérer » l'animation sur les télés)
        const d = ahead()
        if (Math.abs(d) > 2 || (!rateOk && Math.abs(d) > 0.3)) { el.playbackRate = 1; seek() }
        else {
          const r = Math.abs(d) < 0.08 ? 1 : d > 0 ? 0.95 : 1.05
          el.playbackRate = r
          if (r !== 1 && Math.abs(el.playbackRate - r) > 0.01) rateOk = false // télé qui ignore la vitesse (LG) : on recalera par petits sauts
          // vitesse acceptée mais sans effet réel : l'écart ne se réduit pas
          if (r !== 1 && Math.abs(d) >= Math.abs(lastD) - 0.02) { if (++slowTicks >= 4) rateOk = false } else slowTicks = 0
          lastD = d
        }
      }
      diag(`${el.paused ? 'pause' : 'lit'}${loop && sync ? ` écart=${ahead().toFixed(2)}s démarrage=${lat.toFixed(2)}s vitesse=${el.playbackRate}` : ''} t=${el.currentTime.toFixed(1)} prêt=${el.readyState} réseau=${el.networkState} ${el.src.slice(-28)}`)
    }, 2000)
    el.addEventListener('loadedmetadata', go)
    // certaines télés (LG) ne rebouclent pas toutes seules : on relance nous-mêmes à la fin
    const onEnd = () => { if (!loop) return; if (wall && align()) return; try { el.currentTime = sync ? want() : 0 } catch { /* */ } go() }
    el.addEventListener('ended', onEnd)
    return () => { clearInterval(iv); el.removeEventListener('loadedmetadata', go); el.removeEventListener('ended', onEnd) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, src])
  // visuel portrait sur écran paysage (ou l'inverse) : on le montre en entier sur fond flouté plutôt que de le recadrer
  const mismatch = !pre && !!screen && !!m.orientation && m.orientation !== 'carre' && m.orientation !== screen
  const mode = mismatch ? 'contain' : item.fit
  const fit = { objectFit: mode } as React.CSSProperties
  return (
    <div className={`sg-l sg-l--${role}`} style={style}>
      <div className="sg-in" style={turn && !pre ? { position: 'absolute', left: '50%', top: '50%', width: '100vh', height: '100vw', transform: `translate(-50%, -50%) rotate(${turn}deg)` } : { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      {mode === 'contain' && src && (m.kind === 'image' ? <img className="sg-bg" src={src} alt="" /> : <div className="sg-bg sg-bg--v" />)}
      {src && (m.kind === 'video'
        ? <video ref={v} src={src} muted playsInline preload="auto" loop={loop || (m.duration || 0) < item.duration} style={fit} autoPlay={role === 'cur'} />
        : <img src={src} alt="" style={fit} decoding="async" />)}
      </div>
    </div>
  )
}

const copies: Record<string, Promise<string>> = {}
function useLocalCopy(url: string | undefined, on: boolean) {
  const [local, setLocal] = useState<string | undefined>(() => (on ? undefined : url))
  useEffect(() => {
    if (!url || !on || url.startsWith('blob:')) { setLocal(url); return }
    let live = true
    copies[url] ||= fetch(url).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob() }).then(b => URL.createObjectURL(b))
    copies[url].then(u => { if (live) setLocal(u) }, () => { delete copies[url]; if (live) setLocal(url) })
    return () => { live = false }
  }, [url, on])
  return local
}

/** État de lecture, remonté à l'admin par la télé (diagnostic à distance). */
export const DIAG = { msg: '', at: 0 }
function diag(msg: string) { if (DIAG.msg !== msg) { DIAG.msg = msg; DIAG.at = Date.now() } }

export function Idle() {
  return <div className="sg sg--idle"><Brand size="12vmin" /></div>
}
