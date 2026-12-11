/* Le Comptoir · page à ouvrir sur chaque télé : diffusion.html?e=<id de l'écran>. Tout se pilote depuis l'admin. */
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Brand, local as store } from '../brand'
import { useLive, useNow } from '../hooks'
import { asleep, resolvePlaylist } from '../signage'
import { DIAG, Player, SIMPLE } from '../Player'
import { keepAwake, list, patch } from '../store'
import '../ecrans.css'

const q = new URLSearchParams(location.search)

/** Décalage entre l'horloge de la télé et celle du serveur (pour que les écrans synchronisés tombent pile ensemble). */
async function clockOffset() {
  // horloge commune à la milliseconde : on interroge la base plusieurs fois et on garde l'échange le plus rapide
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_KEY as string | undefined
  if (url && key) {
    let best: { rtt: number; off: number } | null = null
    for (let i = 0; i < 6; i++) {
      try {
        const t0 = Date.now()
        const r = await fetch(url + '/rest/v1/rpc/lc_now', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: '{}', cache: 'no-store' })
        const t1 = Date.now(); const srv = Number(await r.json())
        if (srv && (!best || t1 - t0 < best.rtt)) best = { rtt: t1 - t0, off: srv - (t0 + t1) / 2 }
      } catch { /* */ }
    }
    // les télés ont déjà une heure internet précise : on ne corrige que si elle est vraiment fausse (la mesure via le réseau est moins fiable sur les LG)
    if (best) return Math.abs(best.off) > 1500 ? best.off : 0
  }
  const samples: number[] = []
  for (let i = 0; i < 3; i++) {
    try {
      const t0 = Date.now(); const r = await fetch('/site.webmanifest?clock=' + t0, { method: 'HEAD', cache: 'no-store' }); const t1 = Date.now()
      const d = r.headers.get('date'); if (d) samples.push(Date.parse(d) + 500 - (t0 + t1) / 2)
    } catch { /* */ }
  }
  if (!samples.length) return 0
  samples.sort((a, b) => a - b); const o = samples[Math.floor(samples.length / 2)]
  return Math.abs(o) < 1500 ? 0 : o
}

/** Recharge la page seulement si le site répond : une télé qui rechargerait sans internet resterait sur une page d'erreur. */
function safeReload() {
  const c = typeof AbortController !== 'undefined' ? new AbortController() : null
  const t = setTimeout(() => c?.abort(), 8000)
  fetch('/site.webmanifest?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: c?.signal }).then(r => { clearTimeout(t); if (r.ok) location.reload() }).catch(() => clearTimeout(t))
}

/* copie locale de la page (voir public/sw-ecran.js) : la télé peut redémarrer même sans internet */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('/sw-ecran.js', { scope: '/diffusion' }).then(() => navigator.serviceWorker.ready).then(reg => setTimeout(() => {
    try {
      const files = performance.getEntriesByType('resource').map(e => e.name).filter(n => n.startsWith(location.origin + '/assets/') && !/\.(mp4|webm|mov)(\?|$)/i.test(n))
      reg.active?.postMessage({ cache: [location.href, ...files] })
    } catch { /* */ }
  }, 6000)).catch(() => {})
}

function App() {
  const [id, setId] = useState<string | null>(() => q.get('e') || store.get<string | null>('pos_screen', null))
  const screens = useLive('screens', undefined, true)
  const playlists = useLive('playlists', undefined, true)
  const media = useLive('media', undefined, true)
  const shops = useLive('shops', undefined, true)
  const now = useNow(20000)
  const sleepRef = useRef(false)
  const scRef = useRef<{ precise?: boolean } | undefined>(undefined)
  const [offset, setOffset] = useState(0)
  const offsetRef = useRef(0); offsetRef.current = offset
  const [ident, setIdent] = useState(false)
  const [hint, setHint] = useState(true)
  const lastCmd = useRef<number | null>(null)
  const sc = screens.rows.find(s => s.id === id)
  scRef.current = sc
  const shop = shops.rows.find(x => x.id === sc?.shop_id) || null
  // la veille se règle par point de vente (horaires d'ouverture différents d'une boutique à l'autre)
  const sleeping = asleep(shop, now)
  sleepRef.current = sleeping
  const byId = useMemo(() => Object.fromEntries(media.rows.map(m => [m.id, m])), [media.rows])
  const raw = playlists.rows.find(p => p.id === sc?.playlist_id) || null
  // même playlist partout, mais chaque point de vente voit ses propres visuels là où une variante existe (prix différents)
  const pl = useMemo(() => resolvePlaylist(raw, sc?.shop_id, byId), [raw, sc?.shop_id, byId])

  useEffect(() => { keepAwake(); clockOffset().then(setOffset); const ck = setInterval(() => clockOffset().then(setOffset), 600000); const t = setTimeout(() => setHint(false), 8000); return () => { clearTimeout(t); clearInterval(ck) } }, [])
  useEffect(() => { if (id) store.set('pos_screen', id) }, [id])
  // chaque nuit vers 4 h 30 : rechargement automatique (mémoire fraîche, horloge remesurée) → le mur reste calé dans la durée
  useEffect(() => {
    const t0 = Date.now()
    const i = setInterval(() => { const d = new Date(); if (d.getHours() === 4 && d.getMinutes() >= 30 && d.getMinutes() < 35 && Date.now() - t0 > 3600000) safeReload() }, 60000)
    return () => clearInterval(i)
  }, [])
  // télé sans écran attribué : s'il ne reste qu'un seul écran jamais connecté, elle le prend toute seule
  useEffect(() => {
    if (!screens.ready || screens.rows.some(s => s.id === id)) return
    const free = screens.rows.filter(s => !s.last_seen)
    if (free.length === 1) setId(free[0].id)
  }, [screens.ready, screens.rows, id])
  // signal de présence pour l'admin (en ligne / hors ligne)
  useEffect(() => {
    if (!id) return
    const beat = () => list('screens').then(r => { if (r.some(s => s.id === id)) patch('screens', id, { last_seen: Date.now(), device: `${screen.width}×${screen.height} · ${navigator.userAgent.slice(0, 160)} · ${SIMPLE ? 'mode télé' : 'mode normal'} · fenêtre ${innerWidth}×${innerHeight} · horloge ${Math.round(offsetRef.current)} ms · ${scRef.current?.precise ? 'correcteur précis' : 'correcteur simple'} · vidéo : ${sleepRef.current ? 'veille' : DIAG.msg || '—'}` }) }).catch(() => {})
    beat(); const first = setTimeout(beat, 12000); const i = setInterval(beat, 45000); return () => { clearInterval(i); clearTimeout(first) }
  }, [id])
  // commandes envoyées depuis l'admin
  useEffect(() => {
    const c = sc?.command
    // un ordre déjà présent à l'ouverture est ignoré (sinon une télé à l'heure décalée rechargerait en boucle)
    if (!sc) return
    if (lastCmd.current === null) { lastCmd.current = c?.at ?? 0; return }
    if (!c || c.at <= lastCmd.current) return
    lastCmd.current = c.at
    if (c.kind === 'reload') safeReload()
    if (c.kind === 'identify') { setIdent(true); setTimeout(() => setIdent(false), 60000) }
  }, [sc?.command])

  if (!screens.ready) return <div className="dif" />
  if (!sc) {
    const groups = [...shops.rows].sort((a, b) => a.created_at - b.created_at).map(sh => ({ sh, list: screens.rows.filter(x => x.shop_id === sh.id).sort((a, b) => a.created_at - b.created_at) })).filter(g => g.list.length)
    const orphans = screens.rows.filter(x => !shops.rows.some(sh => sh.id === x.shop_id))
    return (
      <div className="pos" style={{ display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 18, padding: 24, textAlign: 'center' }}>
        <Brand size={64} />
        <p className="p-eyebrow">Quel écran est-ce ?</p>
        {screens.rows.length ? <div style={{ display: 'grid', gap: 18, minWidth: 280 }}>
          {groups.map(g => <div key={g.sh.id} style={{ display: 'grid', gap: 10 }}><small style={{ color: 'var(--p-mut)', fontWeight: 800, letterSpacing: '.16em', textTransform: 'uppercase' }}>{g.sh.name}</small>{g.list.map(x => <button key={x.id} className="p-btn" onClick={() => setId(x.id)}>{x.name}</button>)}</div>)}
          {orphans.map(x => <button key={x.id} className="p-btn" onClick={() => setId(x.id)}>{x.name}</button>)}
        </div>
          : <p style={{ color: 'var(--p-mut)', maxWidth: 380 }}>Aucun écran déclaré. Ajoutez-le dans l'admin (onglet Écrans), puis ouvrez son lien sur la télé.</p>}
      </div>
    )
  }
  // écran déclaré vertical mais la télé sort une image paysage (télé accrochée debout) : on pivote tout seul d'un quart de tour
  const auto = !sc.rotate && sc.orientation === 'vertical' && innerWidth > innerHeight
  const r = auto ? 270 : sc.rotate || 0, side = r === 90 || r === 270
  // sans rotation : la scène colle aux bords de la fenêtre (rien ne bouge si la barre du navigateur de la télé apparaît)
  const turn = SIMPLE && r !== 0 ? r : undefined // télé LG : on ne pivote pas la scène (la vidéo y deviendrait invisible), chaque visuel s'en charge
  const stage: React.CSSProperties = r === 0 || turn ? { left: 0, top: 0, right: 0, bottom: 0, transform: 'none' } : { width: side ? '100vh' : '100vw', height: side ? '100vw' : '100vh', transform: `translate(-50%, -50%) rotate(${r}deg)` }
  return (
    <div className="dif" onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setHint(false) }}>
      <div className="dif__stage" style={stage}>
        {sleeping ? <div className="sg" style={{ background: '#000' }} /> : <Player playlist={pl} media={media.rows} sync={sc.sync} offset={offset} orientation={sc.orientation} turn={turn} precise={!!sc.precise} />}
        {ident && <div className="dif__id" style={turn ? { left: '50%', top: '50%', right: 'auto', bottom: 'auto', width: '100vh', height: '100vw', transform: `translate(-50%, -50%) rotate(${turn}deg)` } : undefined}><span style={{ position: 'absolute', top: '3vmin', left: 0, right: 0, color: 'var(--p-or)', fontSize: '5vmin' }}>▲ HAUT ▲</span><span>{shop?.name || 'Écran'}</span><b>{sc.name}</b><span>{sc.orientation === 'vertical' ? 'Vertical' : 'Horizontal'} · {pl?.name || 'aucune playlist'}</span></div>}
      </div>
      {hint && !SIMPLE && <div className="dif__hint">Plein écran : touche OK de la télécommande (facultatif)</div>}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
