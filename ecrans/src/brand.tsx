/* Marque Le Comptoir : même écriture que le site (Yellowtail, or sur ardoise). */
export const BRAND = 'Le Comptoir'
export function Brand({ size = 44, sub }: { size?: number | string; sub?: string }) {
  return (
    <span className="brand" style={{ fontSize: size }}>
      {BRAND}
      {sub && <small>{sub}</small>}
    </span>
  )
}
/** Petit rangement local (ce navigateur / cette télé). */
export const local = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('lc_' + k); return v ? (JSON.parse(v) as T) : d } catch { return d } },
  set(k: string, v: unknown) { try { localStorage.setItem('lc_' + k, JSON.stringify(v)) } catch { /* stockage indisponible */ } },
}
