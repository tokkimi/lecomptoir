import { useCallback, useEffect, useState } from 'react'
import { cachedRows, cacheRows, getSettings, list, subscribe } from './store'
import { DEFAULT_SETTINGS, type Settings, type TableName, type Tables } from './types'

/** Données d'une table, tenues à jour en temps réel. */
export function useLive<T extends TableName>(t: T, filter?: (r: Tables[T]) => boolean, offline = false) {
  const [rows, setRows] = useState<Tables[T][]>([])
  const [ready, setReady] = useState(false)
  // offline (télés) : sans réseau, on garde ce qui est affiché ; au démarrage sans réseau, on reprend les dernières données connues
  const load = useCallback(() => list(t).then(r => { if (offline) cacheRows(t, r); setRows(filter ? r.filter(filter) : r); setReady(true) })
    .catch(() => { if (offline) { const c = cachedRows<Tables[T]>(t); if (c) setRows(cur => cur.length ? cur : filter ? c.filter(filter) : c) } setReady(true) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t])
  useEffect(() => { load(); return subscribe(t, load) }, [t, load])
  return { rows, ready, reload: load }
}

export function useSettings() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)
  useEffect(() => { const f = () => getSettings().then(v => { setS(v); setReady(true) }).catch(() => setReady(true)); f(); return subscribe('settings', f) }, [])
  return { s, ready }
}

export function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setN(Date.now()), ms); return () => clearInterval(i) }, [ms])
  return n
}

export function useToast() {
  const [msg, setMsg] = useState('')
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 2600); return () => clearTimeout(t) }, [msg])
  return [msg, setMsg] as const
}
