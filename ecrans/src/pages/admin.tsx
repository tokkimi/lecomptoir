/* Admin Le Comptoir : un seul admin pour tous les points de vente.
   Points de vente (noms modifiables), écrans rangés par point de vente, playlists communes ou réservées,
   visuels de remplacement par point de vente (prix différents), médiathèque partagée. */
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import QRCode from 'qrcode'
import { BarChart3, Clapperboard, Image as ImageIcon, Lock, Monitor, Settings as Cog, Store } from 'lucide-react'
import { Brand, local } from '../brand'
import { useLive, useNow, useSettings, useToast } from '../hooks'
import { ONLINE, addMediaFile, mediaSrc, patch, remove, removeMedia, saveSettings, uid, upsert } from '../store'
import { DAYS, asleep, fmtDur, itemSeconds, playlistFor, resolvePlaylist, variantCount } from '../signage'
import { Player } from '../Player'
import { TRANSITIONS, type Media, type PlayItem, type Playlist, type Screen, type Settings, type Shop } from '../types'
import '../ecrans.css'

type Tab = 'dash' | 'shops' | 'screens' | 'playlists' | 'media' | 'settings'
const TABS: { id: Tab; label: string; icon: React.ReactNode; group: string }[] = [
  { id: 'dash', label: 'En direct', icon: <BarChart3 size={17} />, group: 'Enseigne' },
  { id: 'shops', label: 'Points de vente', icon: <Store size={17} />, group: 'Enseigne' },
  { id: 'screens', label: 'Écrans', icon: <Monitor size={17} />, group: 'Affichage' },
  { id: 'playlists', label: 'Playlists', icon: <Clapperboard size={17} />, group: 'Affichage' },
  { id: 'media', label: 'Médiathèque', icon: <ImageIcon size={17} />, group: 'Affichage' },
  { id: 'settings', label: 'Réglages', icon: <Cog size={17} />, group: 'Réglages' },
]
const origin = location.origin
const byDate = <T extends { created_at: number }>(a: T, b: T) => a.created_at - b.created_at
/** Tout ce dont les onglets ont besoin : la liste des points de vente et celui qu'on regarde (null = tous). */
type Ctx = { shops: Shop[]; shop: string | null; toast: (m: string) => void; go: (t: Tab) => void }
const usesMedia = (p: Playlist, id: string) => p.items.some(i => i.media_id === id || Object.values(i.variants || {}).includes(id))

function App() {
  const { s, ready } = useSettings()
  const [ok, setOk] = useState(() => sessionStorage.getItem('lc_admin') === '1')
  const [tab, setTab] = useState<Tab>(() => (TABS.find(t => t.id === location.hash.slice(1))?.id) || 'dash')
  const [shop, setShop] = useState<string | null>(() => local.get<string | null>('admin_shop', null))
  const [toast, setToast] = useToast()
  const shopsLive = useLive('shops')
  const shops = useMemo(() => [...shopsLive.rows].sort(byDate), [shopsLive.rows])
  useEffect(() => { history.replaceState(null, '', '#' + tab) }, [tab])
  useEffect(() => { local.set('admin_shop', shop) }, [shop])
  // le point de vente regardé a été supprimé : on revient à « tous »
  useEffect(() => { if (shopsLive.ready && shop && !shops.some(x => x.id === shop)) setShop(null) }, [shopsLive.ready, shops, shop])
  if (!ok) return <Pin pin={s.admin_pin} ready={ready} onOk={() => { sessionStorage.setItem('lc_admin', '1'); setOk(true) }} />
  const ctx: Ctx = { shops, shop, toast: setToast, go: setTab }
  let g = ''
  return (
    <div className="pos adm">
      <nav className="adm__nav">
        <Brand size={38} sub="Écrans" />
        <label className="adm__shop"><small style={{ padding: 0, margin: 0 }}>Point de vente</small>
          <select value={shop ?? ''} onChange={e => setShop(e.target.value || null)} aria-label="Point de vente affiché">
            <option value="">Tous les points de vente</option>
            {shops.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        {TABS.map(t => <span key={t.id} style={{ display: 'contents' }}>{t.group !== g && (g = t.group) && <small>{t.group}</small>}<button aria-current={tab === t.id} onClick={() => setTab(t.id)}>{t.icon}{t.label}</button></span>)}
        <hr />
        <button onClick={() => { sessionStorage.removeItem('lc_admin'); setOk(false) }}><Lock size={17} />Verrouiller</button>
      </nav>
      <main className="adm__main">
        {tab === 'dash' && <Dash {...ctx} />}
        {tab === 'shops' && <Shops {...ctx} setShop={setShop} />}
        {tab === 'screens' && <Screens {...ctx} />}
        {tab === 'playlists' && <Playlists {...ctx} />}
        {tab === 'media' && <Library {...ctx} />}
        {tab === 'settings' && <SettingsTab s={s} toast={setToast} />}
      </main>
      {toast && <div className="p-toast">{toast}</div>}
    </div>
  )
}

function Pin({ pin, ready, onOk }: { pin: string; ready: boolean; onOk: () => void }) {
  const [v, setV] = useState(''); const [bad, setBad] = useState(false)
  useEffect(() => { if (ready && v.length >= pin.length) { if (v === pin) onOk(); else { setBad(true); setTimeout(() => { setV(''); setBad(false) }, 600) } } }, [v, pin, ready, onOk])
  return (
    <div className="pos pin">
      <Brand size={72} sub="Écrans" />
      <p className="p-eyebrow">Administration</p>
      <input autoFocus type="password" inputMode="numeric" value={v} onChange={e => setV(e.target.value.replace(/\D/g, ''))} placeholder="Code" style={bad ? { borderColor: 'var(--p-bad)' } : undefined} aria-label="Code d'accès" />
    </div>
  )
}

function Head({ eyebrow, title, sub, children }: { eyebrow: string; title: string; sub?: string; children?: React.ReactNode }) {
  return <header className="adm__h"><div><p className="p-eyebrow">{eyebrow}</p><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children}</header>
}
const Sw = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} />
const ShopTag = ({ shops, id }: { shops: Shop[]; id?: string | null }) => id ? <span className="tagp">{shops.find(x => x.id === id)?.name || 'Point de vente supprimé'}</span> : <span className="tagp all">Commun</span>
function NoShop({ go }: { go: (t: Tab) => void }) {
  return <div className="p-card panel"><p className="p-empty">Commencez par créer vos points de vente : chaque écran est rangé dans le sien.</p><div style={{ textAlign: 'center' }}><button className="p-btn p-btn--gold" onClick={() => go('shops')}>Créer un point de vente</button></div></div>
}
/** Champ de nom qui s'enregistre en quittant le champ (ou avec Entrée). */
function NameInput({ value, onSave, className, style, label }: { value: string; onSave: (v: string) => void; className?: string; style?: React.CSSProperties; label: string }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return <input className={className} style={style} aria-label={label} value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} onBlur={() => { const n = v.trim(); if (n && n !== value) onSave(n); else setV(value) }} />
}

/* ---------------- En direct : ce que montrent les télés, par point de vente ---------------- */
function Dash({ shops, shop, go }: Ctx) {
  const screens = useLive('screens'), playlists = useLive('playlists'), media = useLive('media')
  const now = useNow(5000)
  const [on, setOn] = useState(true)
  const byId = useMemo(() => Object.fromEntries(media.rows.map(m => [m.id, m])), [media.rows])
  const vis = shops.filter(x => !shop || x.id === shop)
  const mine = screens.rows.filter(x => !shop || x.shop_id === shop)
  const online = mine.filter(x => x.last_seen && now - x.last_seen < 120000).length
  const info = (sc: Screen) => {
    const dev = sc.device || ''
    const ecart = dev.match(/écart=(-?[\d.]+)s/)?.[1]
    return { online: !!sc.last_seen && now - sc.last_seen < 120000, ecart: ecart ? Math.abs(parseFloat(ecart)) : null, paused: / pause /.test(dev) }
  }
  return <>
    <Head eyebrow={new Date(now).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} title="En direct" sub="Ce que diffusent les télés de chaque point de vente, à la même seconde.">
      <button className="p-btn p-btn--ghost" onClick={() => setOn(v => !v)}>{on ? 'Masquer les vidéos' : 'Afficher les vidéos'}</button>
    </Head>
    <div className="stats">
      <div className="p-card stat"><span>Points de vente</span><b>{vis.length}</b></div>
      <div className="p-card stat"><span>Écrans en ligne</span><b style={{ color: mine.length && online === mine.length ? 'var(--p-ok)' : undefined }}>{online} / {mine.length}</b></div>
      <div className="p-card stat"><span>Playlists</span><b>{playlists.rows.filter(p => !shop || playlistFor(p, shop)).length}</b></div>
      <div className="p-card stat"><span>Visuels</span><b>{media.rows.filter(m => !shop || !m.shop_id || m.shop_id === shop).length}</b></div>
    </div>
    {!shops.length && <NoShop go={go} />}
    {vis.map(sh => {
      const list = screens.rows.filter(x => x.shop_id === sh.id).sort(byDate)
      const groups = [list.filter(x => x.orientation === 'vertical'), list.filter(x => x.orientation !== 'vertical')].filter(x => x.length)
      const sleeping = asleep(sh, now)
      return (
        <section key={sh.id} className="p-card panel" style={{ marginBottom: 18 }}>
          <div className="scr__row" style={{ marginBottom: 14 }}>
            <h2 style={{ margin: 0, flex: 1 }}>{sh.name}</h2>
            {sleeping && <span className="tagp"><i className="p-dot" style={{ marginRight: 6 }} />Veille jusqu'à {sh.sleep_to}</span>}
          </div>
          {!list.length && <p className="p-empty" style={{ padding: 20 }}>Aucun écran dans ce point de vente.</p>}
          {groups.map((grp, gi) => (
            <div key={gi} className="live-row" style={{ marginBottom: gi < groups.length - 1 ? 18 : 0 }}>
              {grp.map(sc => {
                const pl = resolvePlaylist(playlists.rows.find(p => p.id === sc.playlist_id) || null, sc.shop_id, byId)
                const st = info(sc)
                return (
                  <div key={sc.id} className={`live-tv${sc.orientation === 'vertical' ? ' v' : ''}`}>
                    <div className="live-tv__screen">{!on ? null : sleeping ? <div className="live-tv__sleep">Veille</div> : <Player playlist={pl} media={media.rows} sync={sc.sync} orientation={sc.orientation} preview />}</div>
                    <div className="live-tv__meta">
                      <b>{sc.name}</b>
                      <span style={{ color: st.online ? 'var(--p-ok)' : 'var(--p-bad)' }}><i className="p-dot" /> {st.online ? (st.paused ? 'se recale' : 'en ligne') : 'hors ligne'}</span>
                      {st.online && st.ecart !== null && <span style={{ color: st.ecart < 0.35 ? 'var(--p-ok)' : st.ecart < 1 ? 'var(--p-warn)' : 'var(--p-bad)' }}>synchro {st.ecart < 0.35 ? 'OK' : '± ' + st.ecart.toFixed(1) + ' s'}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </section>
      )
    })}
    {shops.length > 0 && <p style={{ margin: 0, fontSize: 12, color: 'var(--p-mut)' }}>Chaque vignette passe la même vidéo, à la même seconde que la télé. L'état (en ligne, synchro) est mis à jour par les télés toutes les 45 s.</p>}
  </>
}

/* ---------------- Points de vente ---------------- */
function Shops({ shops, toast, go, setShop }: Ctx & { setShop: (id: string | null) => void }) {
  const screens = useLive('screens'), playlists = useLive('playlists'), media = useLive('media')
  const blank = (name: string): Shop => ({ id: uid().slice(-6), name, sleep_enabled: false, sleep_from: '22:00', sleep_to: '06:00', created_at: Date.now() })
  const add = async () => { await upsert('shops', blank(`Point de vente ${shops.length + 1}`)); toast('Point de vente ajouté · donnez-lui son nom') }
  // même structure d'écrans dans une nouvelle boutique : on recopie les écrans (mêmes noms, mêmes playlists), il ne reste qu'à ouvrir les liens sur les télés
  const duplicate = async (sh: Shop) => {
    const copy: Shop = { ...sh, ...blank(`${sh.name} (copie)`), sleep_enabled: sh.sleep_enabled, sleep_from: sh.sleep_from, sleep_to: sh.sleep_to }
    await upsert('shops', copy)
    const list = screens.rows.filter(x => x.shop_id === sh.id).sort(byDate)
    let t = Date.now()
    for (const sc of list) {
      const pl = playlists.rows.find(p => p.id === sc.playlist_id)
      // une playlist réservée à la boutique d'origine ne peut pas passer ailleurs : l'écran copié démarre sans playlist
      await upsert('screens', { id: uid().slice(-6), name: sc.name, shop_id: copy.id, orientation: sc.orientation, rotate: sc.rotate, playlist_id: pl && !pl.shop_id ? pl.id : null, sync: sc.sync, precise: sc.precise, created_at: t++ })
    }
    toast(`« ${copy.name} » créé avec ${list.length} écran${list.length > 1 ? 's' : ''}`)
  }
  const del = async (sh: Shop) => {
    const sc = screens.rows.filter(x => x.shop_id === sh.id)
    if (sc.length) { alert(`« ${sh.name} » a encore ${sc.length} écran${sc.length > 1 ? 's' : ''}. Supprimez-les ou déplacez-les dans un autre point de vente (Écrans › Modifier) avant de supprimer le point de vente.`); return }
    const own = playlists.rows.filter(p => p.shop_id === sh.id), ownM = media.rows.filter(m => m.shop_id === sh.id)
    if (!confirm(`Supprimer le point de vente « ${sh.name} » ?${own.length || ownM.length ? `\n\nSes ${own.length} playlist(s) et ${ownM.length} visuel(s) ne sont pas supprimés : ils deviennent communs à tous les points de vente.` : ''}`)) return
    for (const p of playlists.rows) {
      const had = p.items.some(i => i.variants?.[sh.id])
      if (p.shop_id !== sh.id && !had) continue
      await upsert('playlists', { ...p, shop_id: p.shop_id === sh.id ? null : p.shop_id, items: p.items.map(i => { if (!i.variants?.[sh.id]) return i; const v = { ...i.variants }; delete v[sh.id]; return { ...i, variants: Object.keys(v).length ? v : undefined } }), updated_at: Date.now() })
    }
    for (const m of ownM) await patch('media', m.id, { shop_id: null })
    await remove('shops', sh.id); toast('Point de vente supprimé')
  }
  return <>
    <Head eyebrow="Enseigne" title="Points de vente" sub="Un point de vente = une boutique avec ses écrans. Le nom se modifie directement dans la carte, à tout moment.">
      <button className="p-btn p-btn--gold" onClick={add}>+ Ajouter un point de vente</button>
    </Head>
    {!shops.length && <div className="p-card panel"><p className="p-empty">Aucun point de vente pour l'instant. Ajoutez le premier, puis rangez-y ses écrans.</p></div>}
    <div className="shops">
      {shops.map(sh => {
        const n = screens.rows.filter(x => x.shop_id === sh.id).length
        const own = playlists.rows.filter(p => p.shop_id === sh.id).length
        const vars = playlists.rows.reduce((a, p) => a + variantCount(p, sh.id), 0)
        const sleeping = asleep(sh)
        return <article key={sh.id} className="p-card shop-card">
          <label className="f">Nom du point de vente<NameInput className="name" label="Nom du point de vente" value={sh.name} onSave={v => { patch('shops', sh.id, { name: v }); toast('Nom enregistré') }} /></label>
          <div className="counts">{n} écran{n > 1 ? 's' : ''} · {own} playlist{own > 1 ? 's' : ''} réservée{own > 1 ? 's' : ''} · {vars} visuel{vars > 1 ? 's' : ''} de remplacement</div>
          <div className="scr__row"><Sw on={sh.sleep_enabled} set={v => patch('shops', sh.id, { sleep_enabled: v })} label="Veille des écrans" /><span style={{ fontSize: 13, flex: 1, minWidth: 180 }}><b>Veille des écrans {sh.sleep_enabled ? 'activée' : 'désactivée'}</b>{sleeping && <span style={{ color: 'var(--p-blue)' }}> · en veille</span>}<br /><small style={{ color: 'var(--p-mut)' }}>Écran noir en dehors des heures d'ouverture. Heure française.</small></span></div>
          {sh.sleep_enabled && <div className="scr__row">
            <label className="f" style={{ flex: 1, minWidth: 120 }}>Mise en veille à<input type="time" value={sh.sleep_from} onChange={e => e.target.value && patch('shops', sh.id, { sleep_from: e.target.value })} /></label>
            <label className="f" style={{ flex: 1, minWidth: 120 }}>Reprise à<input type="time" value={sh.sleep_to} onChange={e => e.target.value && patch('shops', sh.id, { sleep_to: e.target.value })} /></label>
          </div>}
          <div className="scr__row">
            <button className="p-btn p-btn--sm" onClick={() => { setShop(sh.id); go('screens') }}>Voir ses écrans</button>
            <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => duplicate(sh)} title="Crée un nouveau point de vente avec les mêmes écrans">Dupliquer</button>
            <span style={{ flex: 1 }} />
            <button className="p-btn p-btn--sm p-btn--ghost p-btn--danger" onClick={() => del(sh)}>Supprimer</button>
          </div>
        </article>
      })}
    </div>
  </>
}

/* ---------------- Écrans ---------------- */
function QrImg({ url }: { url: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#16243b', light: '#f4f1ea' }, errorCorrectionLevel: 'M' }).then(setSrc) }, [url])
  return src ? <img src={src} alt={url} style={{ width: 110, height: 110, borderRadius: 10 }} /> : <div style={{ width: 110, height: 110 }} />
}
function Screens({ shops, shop, toast, go }: Ctx) {
  const screens = useLive('screens'), playlists = useLive('playlists'), media = useLive('media')
  const now = useNow(10000)
  const [edit, setEdit] = useState<Screen | null>(null)
  const byId = useMemo(() => Object.fromEntries(media.rows.map(m => [m.id, m])), [media.rows])
  const add = (shopId: string) => setEdit({ id: uid().slice(-6), name: `Écran ${screens.rows.filter(x => x.shop_id === shopId).length + 1}`, shop_id: shopId, orientation: 'horizontal', rotate: 0, playlist_id: null, sync: true, created_at: Date.now() })
  const cmd = (sc: Screen, kind: 'reload' | 'identify', quiet = false) => { patch('screens', sc.id, { command: { kind, at: Date.now() } }); if (!quiet) toast(kind === 'reload' ? 'Rechargement envoyé' : 'Le nom s\'affiche sur la télé') }
  const vis = shops.filter(x => !shop || x.id === shop)
  const all = screens.rows.filter(x => !shop || x.shop_id === shop)
  return <>
    <Head eyebrow="Affichage dynamique" title="Écrans" sub="Les télés de chaque point de vente. Choisissez ce qu'elles diffusent : les changements arrivent en direct, sans toucher aux télés.">
      <button className="p-btn p-btn--ghost" onClick={() => { all.forEach(sc => cmd(sc, 'reload', true)); toast('Rechargement envoyé') }} disabled={!all.length}>Recharger tous</button>
    </Head>
    {!shops.length && <NoShop go={go} />}
    {vis.map(sh => {
      const list = screens.rows.filter(x => x.shop_id === sh.id).sort(byDate)
      return <section key={sh.id}>
        <div className="shop-h"><h2>{sh.name}<small>{list.length} écran{list.length > 1 ? 's' : ''}</small></h2><button className="p-btn p-btn--sm p-btn--gold" onClick={() => add(sh.id)}>+ Ajouter un écran</button></div>
        {!list.length && <div className="p-card panel"><p className="p-empty" style={{ padding: 18 }}>Aucun écran ici. Ajoutez-en un, puis ouvrez son lien sur la télé (navigateur de la smart TV, clé Fire TV / Chromecast, ou mini-PC).</p></div>}
        <div className="scr">
          {list.map(sc => {
            const raw = playlists.rows.find(p => p.id === sc.playlist_id) || null
            const pl = resolvePlaylist(raw, sc.shop_id, byId)
            const nv = raw ? variantCount(raw, sc.shop_id) : 0
            const on = sc.last_seen && now - sc.last_seen < 120000
            const url = `${origin}/diffusion.html?e=${sc.id}`
            return <article key={sc.id} className="p-card scr__card">
              <div className="scr__row"><b style={{ flex: 1, fontSize: 16, textTransform: 'uppercase', letterSpacing: '.06em' }}>{sc.name}</b><span className="online" style={{ color: on ? 'var(--p-ok)' : 'var(--p-mut)' }}><i className="p-dot" />{on ? 'En ligne' : sc.last_seen ? 'Hors ligne' : 'Jamais connecté'}</span></div>
              <div className={`scr__view${sc.orientation === 'vertical' ? ' v' : ''}`}><Player playlist={pl} media={media.rows} sync={sc.sync} orientation={sc.orientation} preview /></div>
              <div className="scr__row" style={{ fontSize: 12.5, color: 'var(--p-mut)' }}>{sc.orientation === 'vertical' ? 'Vertical' : 'Horizontal'}{sc.rotate ? ` · rotation ${sc.rotate}°` : ''} · {raw ? raw.name : 'aucune playlist'}{nv ? ` · ${nv} visuel${nv > 1 ? 's' : ''} propre${nv > 1 ? 's' : ''} à ce point de vente` : ''} · {sc.sync ? 'synchronisé' : 'indépendant'}</div>
              <div className="scr__row"><QrImg url={url} /></div>
              <input readOnly value={url} onFocus={e => e.target.select()} style={{ fontSize: 12, padding: '8px 10px' }} aria-label="Lien à ouvrir sur la télé" />
              <div className="scr__row">
                <button className="p-btn p-btn--sm" onClick={() => setEdit(sc)}>Modifier</button>
                <button className="p-btn p-btn--sm p-btn--gold" onClick={() => { const v = sc.orientation === 'vertical'; const next = (v ? (sc.rotate === 90 ? 0 : 90) : (sc.rotate === 180 ? 0 : 180)) as Screen['rotate']; patch('screens', sc.id, { rotate: next }); toast('Image retournée sur « ' + sc.name + ' »') }}>↻ Retourner l'image</button>
                <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => cmd(sc, 'identify')}>Identifier</button>
                <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => cmd(sc, 'reload')}>Recharger</button>
                <a className="p-btn p-btn--sm p-btn--ghost" href={url} target="_blank" rel="noreferrer">Ouvrir</a>
              </div>
            </article>
          })}
        </div>
      </section>
    })}
    {edit && <ScreenModal sc={edit} shops={shops} playlists={playlists.rows} onClose={() => setEdit(null)} toast={toast} go={go} isNew={!screens.rows.some(x => x.id === edit.id)} />}
  </>
}
function ScreenModal({ sc, shops, playlists, onClose, toast, go, isNew }: { sc: Screen; shops: Shop[]; playlists: Playlist[]; onClose: () => void; toast: (m: string) => void; go: (t: Tab) => void; isNew: boolean }) {
  const [f, setF] = useState(sc)
  const set = (p: Partial<Screen>) => setF(x => ({ ...x, ...p }))
  const avail = playlists.filter(p => playlistFor(p, f.shop_id))
  // changement de point de vente : une playlist réservée à l'ancien ne suit pas
  const setShopId = (id: string) => set({ shop_id: id, playlist_id: playlists.some(p => p.id === f.playlist_id && playlistFor(p, id)) ? f.playlist_id : null })
  return (
    <div className="modal-ov" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="p-card modal" style={{ display: 'grid', gap: 16 }}>
        <h2 style={{ margin: 0, textTransform: 'uppercase', fontSize: 18 }}>{isNew ? 'Nouvel écran' : 'Modifier l’écran'}</h2>
        <label className="f">Nom<input value={f.name} onChange={e => set({ name: e.target.value })} placeholder="Ex. Comptoir gauche" /></label>
        <label className="f">Point de vente<select value={f.shop_id} onChange={e => setShopId(e.target.value)}>{shops.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <div className="f">Format de l'écran<div className="chips">{(['horizontal', 'vertical'] as const).map(o => <button key={o} className="chip" aria-pressed={f.orientation === o} onClick={() => set({ orientation: o })}>{o === 'horizontal' ? '▭ Horizontal (paysage)' : '▯ Vertical (portrait)'}</button>)}</div></div>
        <div className="f">Rotation de l'image<div className="chips">{([0, 90, 180, 270] as const).map(r => <button key={r} className="chip" aria-pressed={f.rotate === r} onClick={() => set({ rotate: r })}>{r}°</button>)}</div><span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>Télé accrochée debout : laissez 0°, l'image pivote toute seule. Si elle est à l'envers, choisissez 90°.</span></div>
        <label className="f">Playlist diffusée<select value={f.playlist_id ?? ''} onChange={e => set({ playlist_id: e.target.value || null })}><option value="">— Aucune (logo) —</option>{avail.map(p => { const nv = variantCount(p, f.shop_id); return <option key={p.id} value={p.id}>{p.name} · {p.items.length} visuels{p.shop_id ? ' · réservée à ce point de vente' : nv ? ` · ${nv} propre${nv > 1 ? 's' : ''} à ce point de vente` : ''}</option> })}</select></label>
        {!avail.length && <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => { onClose(); go('playlists') }}>Créer d'abord une playlist</button>}
        <div className="scr__row"><Sw on={f.sync} set={v => set({ sync: v })} label="Synchronisé" /><span style={{ fontSize: 13, flex: 1, minWidth: 200 }}><b>Synchronisé</b> : les écrans du point de vente qui diffusent la même playlist changent de visuel exactement en même temps (mur d'écrans, comptoir).</span></div>
        <div className="scr__row">
          {!isNew && <button className="p-btn p-btn--ghost p-btn--danger" onClick={() => { if (confirm(`Supprimer « ${sc.name} » ?`)) { remove('screens', sc.id); onClose() } }}>Supprimer</button>}
          <span style={{ flex: 1 }} />
          <button className="p-btn p-btn--ghost" onClick={onClose}>Annuler</button>
          <button className="p-btn p-btn--gold" onClick={async () => { await upsert('screens', { ...f, name: f.name.trim() || 'Écran' }); toast('Écran enregistré'); onClose() }}>Enregistrer</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Playlists ---------------- */
function Thumb({ m }: { m?: Media }) {
  const [src, setSrc] = useState('')
  useEffect(() => { let live = true; setSrc(''); if (m) mediaSrc(m).then(u => { if (live) setSrc(u) }); return () => { live = false } }, [m])
  if (!m || !src) return <div style={{ width: '100%', height: '100%', background: '#111' }} />
  return m.kind === 'video' ? <video src={src + '#t=1'} muted preload="metadata" playsInline /> : <img src={src} alt="" loading="lazy" />
}
function Playlists({ shops, shop, toast }: Ctx) {
  const playlists = useLive('playlists'), media = useLive('media'), screens = useLive('screens')
  const [sel, setSel] = useState<string | null>(null)
  const pl = playlists.rows.find(p => p.id === sel) || null
  const create = async (shop_id: string | null) => { const p: Playlist = { id: uid(), name: `Playlist ${playlists.rows.length + 1}`, shop_id, items: [], updated_at: Date.now() }; await upsert('playlists', p); setSel(p.id) }
  if (pl) return <PlaylistEditor key={pl.id} pl={pl} shops={shops} shop={shop} media={media.rows} used={screens.rows.filter(s => s.playlist_id === pl.id)} onBack={() => setSel(null)} onOpen={setSel} toast={toast} />
  const byId = Object.fromEntries(media.rows.map(m => [m.id, m]))
  const list = playlists.rows.filter(p => !shop || playlistFor(p, shop)).sort((a, b) => Number(!!a.shop_id) - Number(!!b.shop_id) || a.name.localeCompare(b.name, 'fr'))
  const here = shops.find(x => x.id === shop)
  return <>
    <Head eyebrow="Affichage dynamique" title="Playlists" sub="Une playlist commune passe dans tous les points de vente : là où un prix change, on remplace seulement le visuel concerné pour la boutique. Une playlist réservée ne passe que dans la sienne.">
      {here && <button className="p-btn p-btn--ghost" onClick={() => create(here.id)}>+ Réservée à {here.name}</button>}
      <button className="p-btn p-btn--gold" onClick={() => create(null)}>+ Playlist commune</button>
    </Head>
    {!list.length && <div className="p-card panel"><p className="p-empty">Aucune playlist. Créez-en une, ajoutez vos visuels, puis attribuez-la aux écrans.</p></div>}
    <div className="lib">
      {list.map(p => {
        const tot = p.items.reduce((x, i) => x + itemSeconds(i, byId[i.media_id]), 0)
        const nv = shop ? variantCount(p, shop) : p.items.filter(i => i.variants && Object.keys(i.variants).length).length
        const first = resolvePlaylist(p, shop, byId)?.items[0]
        return <button key={p.id} className="p-card lib__it" onClick={() => setSel(p.id)}>
          <div className="th"><Thumb m={first ? byId[first.media_id] : undefined} /><span className="tag">{p.items.length} visuels</span><span className="tag tag2" style={{ padding: 0, left: 'auto' }}><ShopTag shops={shops} id={p.shop_id} /></span></div>
          <div className="meta"><b>{p.name}</b><small>Boucle de {fmtDur(tot)} · {screens.rows.filter(s => s.playlist_id === p.id).length} écran(s){nv ? ` · ${nv} visuel${nv > 1 ? 's' : ''} ${shop ? 'propre' + (nv > 1 ? 's' : '') + ' à ' + (here?.name || '') : 'avec variantes'}` : ''}</small></div>
        </button>
      })}
    </div>
  </>
}
function PlaylistEditor({ pl, shops, shop, media, used, onBack, onOpen, toast }: { pl: Playlist; shops: Shop[]; shop: string | null; media: Media[]; used: Screen[]; onBack: () => void; onOpen: (id: string) => void; toast: (m: string) => void }) {
  const byId = useMemo(() => Object.fromEntries(media.map(m => [m.id, m])), [media])
  const [p, setP] = useState(pl)
  const [dirty, setDirty] = useState(false)
  const [pick, setPick] = useState<null | 'add' | { i: number; shop: string }>(null)
  const [orient, setOrient] = useState<'horizontal' | 'vertical'>(used[0]?.orientation || 'horizontal')
  const [view, setView] = useState<string | null>(pl.shop_id ? null : shop) // aperçu : vu depuis quel point de vente
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [drag, setDrag] = useState<number | null>(null)
  useEffect(() => { if (!dirty) setP(pl) }, [pl, dirty])
  const upd = (np: Playlist) => { setP(np); setDirty(true) }
  const setIt = (i: number, x: Partial<PlayItem>) => upd({ ...p, items: p.items.map((it, k) => k === i ? { ...it, ...x } : it) })
  const setVar = (i: number, shopId: string, mid: string | null) => { const v = { ...(p.items[i].variants || {}) }; if (mid && mid !== p.items[i].media_id) v[shopId] = mid; else delete v[shopId]; setIt(i, { variants: Object.keys(v).length ? v : undefined }) }
  const move = (from: number, to: number) => { if (to < 0 || to >= p.items.length) return; const a = [...p.items]; const [x] = a.splice(from, 1); a.splice(to, 0, x); upd({ ...p, items: a }) }
  const save = async () => { await upsert('playlists', { ...p, name: p.name.trim() || 'Playlist', updated_at: Date.now() }); setDirty(false); toast('Playlist enregistrée · les écrans se mettent à jour') }
  const tot = p.items.reduce((x, i) => x + itemSeconds(i, byId[i.media_id]), 0)
  const allTr = (t: PlayItem['transition']) => upd({ ...p, items: p.items.map(i => ({ ...i, transition: t })) })
  const common = !p.shop_id
  // réserver la playlist à une boutique alors que des écrans d'autres boutiques la diffusent : on prévient
  const setShopId = (id: string | null) => {
    const out = id ? used.filter(s => s.shop_id !== id) : []
    if (out.length && !confirm(`${out.length} écran(s) d'autres points de vente diffusent cette playlist (${out.map(s => s.name).join(', ')}). En la réservant, ils n'auront plus de playlist à l'enregistrement. Continuer ?`)) return
    upd({ ...p, shop_id: id }); if (id) setView(null)
  }
  const saveAll = async () => { await save(); if (p.shop_id) for (const s of used.filter(x => x.shop_id !== p.shop_id)) await patch('screens', s.id, { playlist_id: null }) }
  const duplicate = async () => { if (dirty && !confirm('Les modifications non enregistrées ne seront pas copiées. Dupliquer quand même ?')) return; const c: Playlist = { ...pl, id: uid(), name: `${pl.name} (copie)`, items: pl.items.map(i => ({ ...i, id: uid() })), updated_at: Date.now() }; await upsert('playlists', c); toast('Playlist dupliquée'); onOpen(c.id) }
  const shown = resolvePlaylist(p, p.shop_id || view, byId)
  const where = used.length ? used.map(s => `${s.name} (${shops.find(x => x.id === s.shop_id)?.name || '?'})`).join(', ') : 'aucun écran'
  return <>
    <Head eyebrow={common ? 'Playlist commune' : 'Playlist réservée'} title={p.name || 'Playlist'} sub={`${p.items.length} visuels · boucle de ${fmtDur(tot)} · diffusée sur ${where}`}>
      <button className="p-btn p-btn--ghost" onClick={() => { if (!dirty || confirm('Quitter sans enregistrer ?')) onBack() }}>← Retour</button>
      <button className="p-btn p-btn--gold" onClick={saveAll} disabled={!dirty}>{dirty ? 'Enregistrer' : 'Enregistré ✓'}</button>
    </Head>
    <div className="pl-ed">
      <div className="pl-items">
        <div className="p-card panel scr__row" style={{ marginBottom: 0 }}>
          <label className="f" style={{ flex: 1, minWidth: 200 }}>Nom<input value={p.name} onChange={e => upd({ ...p, name: e.target.value })} /></label>
          <label className="f" style={{ flex: 1, minWidth: 200 }}>Passe dans<select value={p.shop_id ?? ''} onChange={e => setShopId(e.target.value || null)}><option value="">Tous les points de vente</option>{shops.map(x => <option key={x.id} value={x.id}>Seulement {x.name}</option>)}</select></label>
          <label className="f" style={{ flex: 1, minWidth: 200 }}>Même transition partout<select value="" onChange={e => e.target.value && allTr(e.target.value as PlayItem['transition'])}><option value="">Choisir…</option>{TRANSITIONS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        </div>
        {p.items.map((it, i) => {
          const m = byId[it.media_id]
          const nv = Object.keys(it.variants || {}).filter(k => shops.some(x => x.id === k)).length
          const isOpen = open[it.id] ?? nv > 0
          return <div key={it.id} className={`p-card pl-it${drag === i ? ' drag' : ''}`} draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)} onDragOver={e => { e.preventDefault(); if (drag !== null && drag !== i) { move(drag, i); setDrag(i) } }}>
            <div className="grip" title="Glisser pour réordonner">⋮⋮<div className="pl-num">{i + 1}</div></div>
            <div className="th"><Thumb m={m} /></div>
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 13 }}>{m?.name || 'Média supprimé'}</b> <small style={{ color: 'var(--p-mut)' }}>{m?.kind === 'video' ? `vidéo ${m.duration ? fmtDur(m.duration) : ''}` : 'image'}{m?.orientation ? ' · ' + m.orientation : ''}</small>
              {m?.orientation && m.orientation !== 'carre' && m.orientation !== orient && <small style={{ display: 'block', color: 'var(--p-warn)' }}>Format {m.orientation} sur un écran {orient} : affiché en entier, sans être coupé</small>}
              <div className="pl-fields">
                <label>Durée (s){m?.kind === 'video' ? ' · 0 = vidéo entière' : ''}<input type="number" min={0} step={0.5} value={it.duration} onChange={e => setIt(i, { duration: Math.max(0, +e.target.value) })} /></label>
                <label>Transition d'entrée<select value={it.transition} onChange={e => setIt(i, { transition: e.target.value as PlayItem['transition'] })}>{TRANSITIONS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
                <label>Durée transition<select value={it.transition_ms} onChange={e => setIt(i, { transition_ms: +e.target.value })}>{[300, 600, 900, 1200, 1800, 2500].map(v => <option key={v} value={v}>{v / 1000} s</option>)}</select></label>
                <label>Cadrage<select value={it.fit} onChange={e => setIt(i, { fit: e.target.value as 'cover' | 'contain' })}><option value="cover">Plein écran</option><option value="contain">Visuel entier</option></select></label>
                <label>De<input type="time" value={it.from || ''} onChange={e => setIt(i, { from: e.target.value || undefined })} /></label>
                <label>À<input type="time" value={it.to || ''} onChange={e => setIt(i, { to: e.target.value || undefined })} /></label>
              </div>
              <div className="chips" style={{ marginTop: 8 }}>{DAYS.map((d, k) => { const on = !it.days?.length || it.days.includes(k); return <button key={k} className="chip" style={{ padding: '5px 9px' }} aria-pressed={on} onClick={() => { const cur = it.days?.length ? it.days : [0, 1, 2, 3, 4, 5, 6]; const nx = on ? cur.filter(x => x !== k) : [...cur, k]; setIt(i, { days: nx.length === 7 ? [] : nx.sort() }) }}>{d}</button> })}</div>
              {common && shops.length > 0 && <div className="var">
                <button className="var__t" aria-expanded={isOpen} onClick={() => setOpen(o => ({ ...o, [it.id]: !isOpen }))}>{isOpen ? '▾' : '▸'} Visuel différent selon le point de vente {nv > 0 ? <b>· {nv} remplacé{nv > 1 ? 's' : ''}</b> : <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>(prix, offres)</span>}</button>
                {isOpen && shops.map(sh => {
                  const vid = it.variants?.[sh.id], vm = vid ? byId[vid] : undefined
                  return <div key={sh.id} className="var__row">
                    <span>{sh.name}</span>
                    <button className={`var__pick${vid ? ' set' : ''}`} onClick={() => setPick({ i, shop: sh.id })}>{vm ? <><span className="var__th"><Thumb m={vm} /></span><i>{vm.name}</i></> : <i>{vid ? 'Visuel supprimé · choisir' : 'Même visuel que partout · remplacer'}</i>}</button>
                    {vid ? <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => setVar(i, sh.id, null)} aria-label={`Remettre le visuel commun pour ${sh.name}`}>✕</button> : <span />}
                  </div>
                })}
              </div>}
            </div>
            <div className="acts" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => move(i, i - 1)} aria-label="Monter">↑</button>
              <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => move(i, i + 1)} aria-label="Descendre">↓</button>
              <button className="p-btn p-btn--sm p-btn--ghost" onClick={() => upd({ ...p, items: [...p.items.slice(0, i + 1), { ...it, id: uid() }, ...p.items.slice(i + 1)] })} aria-label="Dupliquer">⧉</button>
              <button className="p-btn p-btn--sm p-btn--ghost p-btn--danger" onClick={() => upd({ ...p, items: p.items.filter((_, k) => k !== i) })} aria-label="Retirer">✕</button>
            </div>
          </div>
        })}
        <button className="p-btn" style={{ height: 56 }} onClick={() => setPick('add')}>+ Ajouter des visuels</button>
        <div className="scr__row">
          <button className="p-btn p-btn--ghost p-btn--sm" onClick={duplicate}>Dupliquer la playlist</button>
          <button className="p-btn p-btn--ghost p-btn--sm p-btn--danger" onClick={() => { if (confirm('Supprimer cette playlist ?')) { remove('playlists', p.id); used.forEach(s => patch('screens', s.id, { playlist_id: null })); onBack() } }}>Supprimer la playlist</button>
        </div>
      </div>
      <aside className="pl-side">
        <div className="p-card panel" style={{ marginBottom: 0 }}>
          <h2>Aperçu en direct</h2>
          {common && shops.length > 0 && <label className="f" style={{ marginBottom: 12 }}>Vu depuis<select value={view ?? ''} onChange={e => setView(e.target.value || null)}><option value="">Version commune</option>{shops.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
          <div className="chips" style={{ marginBottom: 12 }}>{(['horizontal', 'vertical'] as const).map(o => <button key={o} className="chip" aria-pressed={orient === o} onClick={() => setOrient(o)}>{o === 'horizontal' ? 'Paysage' : 'Portrait'}</button>)}</div>
          <div className={`scr__view${orient === 'vertical' ? ' v' : ''}`}><Player playlist={shown} media={media} sync={false} orientation={orient} preview /></div>
          <p style={{ fontSize: 12, color: 'var(--p-mut)', margin: '10px 0 0' }}>L'aperçu montre les modifications avant enregistrement. Les visuels hors de leur créneau horaire n'apparaissent pas.</p>
        </div>
      </aside>
    </div>
    {pick === 'add' && <Picker media={media} shops={shops} shop={p.shop_id || shop} onClose={() => setPick(null)} onPick={ids => { upd({ ...p, items: [...p.items, ...ids.map(id => ({ id: uid(), media_id: id, duration: byId[id]?.kind === 'video' ? 0 : 8, transition: 'fondu' as const, transition_ms: 900, fit: 'cover' as const }))] }); setPick(null) }} />}
    {pick && pick !== 'add' && <Picker single title={`Visuel pour ${shops.find(x => x.id === pick.shop)?.name || 'ce point de vente'}`} media={media} shops={shops} shop={pick.shop} onClose={() => setPick(null)} onPick={ids => { setVar(pick.i, pick.shop, ids[0] || null); setPick(null) }} />}
  </>
}
function Picker({ media, shops, shop, single, title, onClose, onPick }: { media: Media[]; shops: Shop[]; shop: string | null; single?: boolean; title?: string; onClose: () => void; onPick: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([])
  const [f, setF] = useState<string>('all') // all | common | <id du point de vente>
  const list = [...media].filter(m => f === 'all' || (f === 'common' ? !m.shop_id : m.shop_id === f)).sort((a, b) => b.created_at - a.created_at)
  const tog = (id: string) => setSel(s => single ? (s[0] === id ? [] : [id]) : s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  return (
    <div className="modal-ov" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="p-card modal" style={{ width: 'min(980px, 100%)' }}>
        <div className="scr__row" style={{ marginBottom: 14 }}><h2 style={{ margin: 0, flex: 1, fontSize: 18, textTransform: 'uppercase' }}>{title || 'Choisir des visuels'}</h2><Upload compact shop={shop} /></div>
        {shops.length > 0 && <div className="chips" style={{ marginBottom: 14 }}>{[['all', 'Tout'], ['common', 'Communs'], ...shops.map(x => [x.id, x.name])].map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>}
        {!list.length && <p className="p-empty">Aucun visuel ici. Importez-en avec le bouton ci-dessus.</p>}
        <div className="lib">{list.map(m => <button key={m.id} className={`p-card lib__it${sel.includes(m.id) ? ' sel' : ''}`} onClick={() => tog(m.id)}><div className="th"><Thumb m={m} /><span className="tag">{sel.includes(m.id) ? '✓' + (single ? '' : ' ' + (sel.indexOf(m.id) + 1)) : m.kind === 'video' ? 'Vidéo' : 'Image'}</span></div><div className="meta"><b>{m.name}</b><small><ShopTag shops={shops} id={m.shop_id} /></small></div></button>)}</div>
        <div className="scr__row" style={{ marginTop: 16 }}><span style={{ flex: 1 }} /><button className="p-btn p-btn--ghost" onClick={onClose}>Annuler</button><button className="p-btn p-btn--gold" disabled={!sel.length} onClick={() => onPick(sel)}>{single ? 'Utiliser ce visuel' : `Ajouter ${sel.length || ''}`}</button></div>
      </div>
    </div>
  )
}

/* ---------------- Médiathèque ---------------- */
const MAX_MB = 50
function Upload({ compact, shop }: { compact?: boolean; shop: string | null }) {
  const inp = useRef<HTMLInputElement>(null)
  const [on, setOn] = useState(false), [busy, setBusy] = useState(0), [err, setErr] = useState('')
  const go = async (files: FileList | null) => {
    if (!files) return
    const arr = [...files].filter(f => /^(image|video)\//.test(f.type)); setBusy(arr.length); setErr('')
    for (const f of arr) {
      if (f.size > MAX_MB * 1048576) setErr(`« ${f.name} » pèse ${Math.round(f.size / 1048576)} Mo : ${MAX_MB} Mo maximum par fichier.`)
      else try { await addMediaFile(f, shop) } catch (e) { setErr(`« ${f.name} » : ${(e as Error).message || 'envoi impossible'}`) }
      setBusy(b => b - 1)
    }
  }
  const input = <input ref={inp} type="file" accept="image/*,video/*" multiple hidden onChange={e => { go(e.target.files); e.target.value = '' }} />
  if (compact) return <>{input}{err && <small style={{ color: 'var(--p-bad)' }}>{err}</small>}<button className="p-btn p-btn--sm" onClick={() => inp.current?.click()}>{busy ? `Envoi… (${busy})` : '+ Importer'}</button></>
  return <div className={`drop${on ? ' on' : ''}`} onClick={() => inp.current?.click()} onDragOver={e => { e.preventDefault(); setOn(true) }} onDragLeave={() => setOn(false)} onDrop={e => { e.preventDefault(); setOn(false); go(e.dataTransfer.files) }}>
    {input}<b style={{ color: 'var(--p-txt)' }}>{busy ? `Envoi en cours… (${busy} restant${busy > 1 ? 's' : ''})` : 'Glissez vos photos et vidéos ici'}</b><span style={{ fontSize: 13 }}>ou cliquez pour choisir · JPG, PNG, WEBP, MP4 · format et durée détectés automatiquement</span>{err && <span style={{ color: 'var(--p-bad)' }}>{err}</span>}
  </div>
}
function Library({ shops, shop, toast }: Ctx) {
  const media = useLive('media'), playlists = useLive('playlists')
  const [f, setF] = useState<'all' | 'image' | 'video' | 'horizontal' | 'vertical'>('all')
  const [only, setOnly] = useState(false) // seulement les visuels propres au point de vente regardé
  const [prev, setPrev] = useState<Media | null>(null)
  const here = shops.find(x => x.id === shop)
  const list = [...media.rows].filter(m => (!shop || (only ? m.shop_id === shop : !m.shop_id || m.shop_id === shop)) && (f === 'all' || m.kind === f || m.orientation === f)).sort((a, b) => b.created_at - a.created_at)
  const del = async (m: Media) => {
    const n = playlists.rows.filter(p => usesMedia(p, m.id))
    if (!confirm(n.length ? `Ce visuel est utilisé dans ${n.map(p => p.name).join(', ')}. Le retirer partout et le supprimer ?` : `Supprimer « ${m.name} » ? Le fichier est effacé définitivement.`)) return
    for (const p of n) await upsert('playlists', { ...p, items: p.items.filter(i => i.media_id !== m.id).map(i => { if (!i.variants) return i; const v = Object.fromEntries(Object.entries(i.variants).filter(([, id]) => id !== m.id)); return { ...i, variants: Object.keys(v).length ? v : undefined } }), updated_at: Date.now() })
    await removeMedia(m); toast('Visuel supprimé')
  }
  return <>
    <Head eyebrow="Affichage dynamique" title="Médiathèque" sub={`Un visuel importé une fois sert à tous les points de vente. Seuls ceux qui changent d'une boutique à l'autre (prix, offres) sont à importer en plus. Vidéos en boucle, sans son. ${MAX_MB} Mo maximum par fichier.`} />
    <Upload shop={shop} />
    <p style={{ margin: '8px 2px 0', fontSize: 12.5, color: 'var(--p-mut)' }}>Les visuels importés maintenant sont rangés dans : <b style={{ color: 'var(--p-txt)' }}>{here ? here.name : 'Commun à tous'}</b> (modifiable sous chaque visuel).</p>
    <div className="chips" style={{ margin: '18px 0' }}>
      {([['all', 'Tout'], ['image', 'Images'], ['video', 'Vidéos'], ['horizontal', 'Paysage'], ['vertical', 'Portrait']] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
      {here && <button className="chip" aria-pressed={only} onClick={() => setOnly(v => !v)}>Seulement {here.name}</button>}
    </div>
    {!list.length && <div className="p-card panel"><p className="p-empty">Aucun visuel pour ce filtre.</p></div>}
    <div className="lib">{list.map(m => {
      const n = playlists.rows.filter(p => usesMedia(p, m.id)).length
      return <div key={m.id} className="p-card lib__it">
        <button className="th" style={{ display: 'block', width: '100%', padding: 0 }} onClick={() => setPrev(m)}><Thumb m={m} /><span className="tag">{m.kind === 'video' ? `▶ ${m.duration ? fmtDur(m.duration) : 'vidéo'}` : 'Image'}</span></button>
        <div className="meta">
          <NameInput label="Nom du visuel" value={m.name} onSave={v => { patch('media', m.id, { name: v }); toast('Nom enregistré') }} style={{ padding: '4px 6px', fontSize: 12.5, fontWeight: 700, background: 'transparent', boxShadow: 'none', border: '1px solid var(--p-line)', borderRadius: 8 }} />
          <select aria-label="Rangement" value={m.shop_id ?? ''} onChange={e => patch('media', m.id, { shop_id: e.target.value || null })}><option value="">Commun à tous</option>{shops.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <small>{m.orientation || '—'} · utilisé dans {n} playlist{n > 1 ? 's' : ''}</small>
          <button className="p-btn p-btn--sm p-btn--ghost p-btn--danger" style={{ marginTop: 6 }} onClick={() => del(m)}>Supprimer</button>
        </div>
      </div>
    })}</div>
    {prev && <div className="modal-ov" onClick={() => setPrev(null)}><div style={{ width: 'min(1100px, 100%)', aspectRatio: prev.orientation === 'vertical' ? '9/16' : '16/9', maxHeight: '86dvh', position: 'relative', borderRadius: 14, overflow: 'hidden' }}><Player playlist={{ id: 'p', name: '', shop_id: null, updated_at: 0, items: [{ id: 'x', media_id: prev.id, duration: 0, transition: 'aucune', transition_ms: 0, fit: 'contain' }] }} media={[prev]} sync={false} preview /></div></div>}
  </>
}

/* ---------------- Réglages ---------------- */
function SettingsTab({ s, toast }: { s: Settings; toast: (m: string) => void }) {
  const [f, setF] = useState(s)
  useEffect(() => setF(s), [s])
  return <>
    <Head eyebrow="Réglages" title="Réglages"><button className="p-btn p-btn--gold" onClick={async () => { if (f.admin_pin.length < 4) { toast('Le code doit faire au moins 4 chiffres'); return } await saveSettings(f); toast('Réglages enregistrés') }}>Enregistrer</button></Head>
    <div className="g2">
      <section className="p-card panel" style={{ display: 'grid', gap: 16 }}>
        <h2>Accès</h2>
        <label className="f">Code de l'admin<input value={f.admin_pin} onChange={e => setF({ ...f, admin_pin: e.target.value.replace(/\D/g, '').slice(0, 8) })} inputMode="numeric" /></label>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--p-mut)', lineHeight: 1.5 }}>Un seul admin pour tous les points de vente. La veille des écrans se règle boutique par boutique, dans « Points de vente ».</p>
      </section>
      <section className="p-card panel" style={{ display: 'grid', gap: 16 }}>
        <h2>Base de données</h2>
        <div className="p-card" style={{ padding: 14, boxShadow: 'var(--p-in)' }}>
          <b style={{ color: ONLINE ? 'var(--p-ok)' : 'var(--p-warn)' }}>{ONLINE ? '● Base en ligne connectée' : '● Mode démonstration'}</b>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--p-mut)', lineHeight: 1.5 }}>{ONLINE ? 'Points de vente, écrans, playlists et visuels sont partagés en temps réel entre l\'admin et toutes les télés.' : 'Les données restent dans ce navigateur (synchronisées entre ses onglets). Pour piloter les télés à distance, il faut brancher la base en ligne.'}</p>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--p-mut)', lineHeight: 1.5 }}>Lien court à ouvrir sur une télé pas encore attribuée : <b style={{ color: 'var(--p-txt)' }}>{origin.replace(/^https?:\/\//, '')}/tv</b> — elle propose la liste des écrans, rangés par point de vente.</p>
      </section>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
