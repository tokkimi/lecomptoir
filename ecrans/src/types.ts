/* Le Comptoir · affichage dynamique multi-points de vente.
   Un seul admin pour toute l'enseigne ; chaque écran appartient à un point de vente. */

/* ---------- Points de vente ---------- */
export type Shop = {
  id: string
  name: string               // modifiable à tout moment dans l'admin
  sleep_enabled: boolean     // veille des écrans de ce point de vente (écran noir, vidéos arrêtées)
  sleep_from: string         // 'HH:MM', heure française
  sleep_to: string
  created_at: number
}

/* ---------- Écrans ---------- */
export type Transition = 'fondu' | 'glisse-gauche' | 'glisse-droite' | 'glisse-haut' | 'zoom' | 'flou' | 'rideau' | 'lumiere' | 'aucune'
export const TRANSITIONS: { id: Transition; label: string }[] = [
  { id: 'fondu', label: 'Fondu enchaîné' },
  { id: 'lumiere', label: 'Éclat de lumière' },
  { id: 'glisse-gauche', label: 'Glissé vers la gauche' },
  { id: 'glisse-droite', label: 'Glissé vers la droite' },
  { id: 'glisse-haut', label: 'Glissé vers le haut' },
  { id: 'zoom', label: 'Zoom doux' },
  { id: 'flou', label: 'Flou' },
  { id: 'rideau', label: 'Rideau' },
  { id: 'aucune', label: 'Coupe franche' },
]
export type MediaKind = 'image' | 'video'
export type Media = {
  id: string
  name: string
  kind: MediaKind
  url: string            // URL publique (ou idb: en mode local)
  shop_id?: string | null // rangement dans la médiathèque : null = commun à tous les points de vente
  orientation?: 'horizontal' | 'vertical' | 'carre'
  duration?: number      // durée naturelle d'une vidéo (s)
  url_r270?: string      // copie déjà tournée d'un quart de tour (télés LG accrochées debout : la vidéo n'a rien à pivoter)
  created_at: number
}
export type PlayItem = {
  id: string
  media_id: string       // visuel par défaut (tous les points de vente)
  /** Visuel de remplacement par point de vente (id du point de vente → id du média).
      Sert quand la structure est la même partout mais que les prix changent d'une boutique à l'autre :
      on ne refait pas la playlist, on remplace seulement le visuel concerné. */
  variants?: Record<string, string>
  duration: number       // secondes ; 0 = durée de la vidéo
  transition: Transition
  transition_ms: number
  fit: 'cover' | 'contain'
  days?: number[]        // 0 = dimanche … 6 = samedi ; vide = tous les jours
  from?: string          // 'HH:MM'
  to?: string
}
export type Playlist = {
  id: string
  name: string
  shop_id: string | null // null = commune à tous les points de vente ; sinon réservée à un point de vente
  items: PlayItem[]
  updated_at: number
}
export type Screen = {
  id: string
  name: string
  shop_id: string              // point de vente où se trouve la télé
  orientation: 'horizontal' | 'vertical'
  rotate: 0 | 90 | 180 | 270   // si la télé est posée sur le côté mais sort une image paysage
  playlist_id: string | null
  sync: boolean                // tous les écrans synchronisés changent de visuel ensemble
  last_seen?: number
  precise?: boolean            // correcteur de synchro précis (mur d'écrans)
  device?: string              // appareil qui affiche l'écran (diagnostic)
  command?: { kind: 'reload' | 'identify'; at: number }
  created_at: number
}

/* ---------- Réglages ---------- */
export type Settings = { id: 'main'; admin_pin: string }
export const DEFAULT_SETTINGS: Settings = { id: 'main', admin_pin: '2020' }

export type Tables = { shops: Shop; screens: Screen; playlists: Playlist; media: Media; settings: Settings }
export type TableName = keyof Tables
