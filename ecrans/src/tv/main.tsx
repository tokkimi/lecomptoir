/* Écrans de prix du Comptoir : menu.html?n=1..4 (un écran) ou menu.html (aperçu des 4).
   ?pv=<point de vente> choisit la carte des prix ; ?render=1 laisse l'outil de rendu vidéo piloter l'horloge. */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/figtree/500.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/figtree/800.css'
import '@fontsource/figtree/900.css'
import '@fontsource/yellowtail/400.css'
import { BASES, CLASSIQUES, GLACES, GOURMANDS, PARFUMS, POPPING, PRIX, SMOOTHIES, eur, type Boisson, type Tailles } from './data'
import { Croissant, Logo, Mug, Tall } from './art'
import './tv.css'

const q = new URLSearchParams(location.search)
const N = Number(q.get('n')), PV = q.get('pv') || 'torcy', RENDER = q.get('render') === '1'
const P = PRIX[PV] || PRIX.torcy
export const LOOP = 40000
const v = (o: Record<string, string | number>) => o as React.CSSProperties
const i = (n: number) => v({ '--i': n })

function Scene({ a, b, children }: { a: number; b: number; children: React.ReactNode }) {
  return <section className="sc" style={v({ '--a': a + 's', '--b': b + 's' })}>{children}</section>
}
function Sizes({ t, from = 0 }: { t: Tailles; from?: number }) {
  const e = ([['S', t.s], ['M', t.m], ['L', t.l]] as [string, number | undefined][]).filter(x => x[1] !== undefined)
  return <div className="sizes">{e.map(([k, p], n) => <div key={k} className="sz pop" style={i(from + n)}><i>{k}</i><b>{eur(p!)}</b></div>)}</div>
}
const Head = ({ script, title }: { script: string; title: string }) => <div className="hd"><div className="script it" style={i(0)}>{script}</div><h1 className="it" style={i(1)}>{title}</h1><div className="rule" /></div>
const Card = ({ b, n, cold, glass }: { b: Boisson; n: number; cold?: boolean; glass?: boolean }) => (
  <div className="card pop" style={i(n)}><div className="pic">{cold ? <Tall b={b} dome={!glass} logo={glass} /> : <Mug b={b} />}</div><b>{b.nom}</b></div>
)
const Rows = ({ rows, from = 0 }: { rows: [string, number][]; from?: number }) => <div className="rows">{rows.map(([n, p], k) => <div key={n} className="row it" style={i(from + k)}><span>{n}</span><b>{eur(p)}</b></div>)}</div>

/* 1 · Bubble tea */
function S1() {
  return <>
    <Scene a={4} b={14}>
      <div className="panel"><div className="heroart">
        <div className="float" style={{ height: 620 }}><Tall b={{ nom: '', liquide: '#f0a53c' }} pearls="#3b2416" /></div>
        <div className="float b" style={{ height: 500 }}><Tall b={{ nom: '', liquide: '#b9a3e3' }} pearls="#e8384f" /></div>
      </div></div>
      <div className="side">
        <div className="script it" style={i(0)}>Composez le vôtre</div>
        <h1 className="it xl" style={i(1)}>Bubble<br />Tea</h1>
        <div className="rule" />
        <p className="lead it" style={i(3)}>Froid ou chaud · prix unique</p>
        <div className="steps it" style={i(5)}><span className="num">1</span>La base<em>›</em><span className="num">2</span>Le parfum<em>›</em><span className="num">3</span>Le popping</div>
        <div className="pop" style={{ ...i(7), position: 'absolute', right: 110, bottom: 64 }}><div className="badge xl"><div><b>{eur(P.bubble)}</b><span>le bubble tea</span></div></div></div>
      </div>
    </Scene>
    <Scene a={14} b={38.4}>
      <Head script="Trois choix, un seul prix" title="Bubble Tea" />
      <div className="topright pop" style={i(2)}><div className="badge sm"><div><b>{eur(P.bubble)}</b><span>prix unique</span></div></div></div>
      <div className="cols">
        <div className="col it" style={i(2)}><header><span className="num">1</span><div><b>La base</b><small>froide ou chaude</small></div></header><div className="chips one">{BASES.map((x, k) => <div key={x} className="chip it" style={i(4 + k)}><i style={{ background: k < 2 ? '#9cc04a' : '#8a5a3c' }} />{x}</div>)}</div></div>
        <div className="col it" style={i(4)}><header><span className="num">2</span><div><b>Le parfum</b><small>fruité, gourmand</small></div></header><div className="chips">{PARFUMS.map(([x, c], k) => <div key={x} className="chip it" style={i(7 + k)}><i style={{ background: c }} />{x}</div>)}</div></div>
        <div className="col it" style={i(6)}><header><span className="num">3</span><div><b>Le popping</b><small>ça éclate en bouche</small></div></header><div className="chips">{POPPING.map(([x, c], k) => <div key={x} className="chip it" style={i(10 + k)}><i style={{ background: c }} />{x}</div>)}</div></div>
      </div>
    </Scene>
  </>
}

/* 2 · Boissons chaudes */
function S2() {
  return <>
    <Scene a={4} b={14}>
      <Head script="Bien chauds" title="Les classiques" />
      <div className="topright" style={{ right: 96, top: 250 }}><Sizes t={P.classiques} from={3} /></div>
      <div className="big3">{CLASSIQUES.map((b, k) => <Card key={b.nom} b={b} n={5 + k} />)}</div>
    </Scene>
    <Scene a={14} b={38.4}>
      <div className="panel">
        <div className="script it" style={i(0)}>Chantilly &amp; douceurs</div>
        <h1 className="it" style={i(1)}>Les<br />gourmands</h1>
        <div className="rule" />
        <Sizes t={P.gourmands} from={3} />
      </div>
      <div className="side" style={{ padding: '70px 250px 60px 70px' }}><div className="grid3">{GOURMANDS.map((b, k) => <Card key={b.nom} b={b} n={3 + k} />)}</div></div>
    </Scene>
  </>
}

/* 3 · Boissons fraîches */
function S3() {
  return <>
    <Scene a={4} b={14}>
      <Head script="Fruits mixés minute" title="Les smoothies" />
      <div className="topright" style={{ right: 96, top: 250 }}><Sizes t={P.smoothies} from={3} /></div>
      <div className="big3">{SMOOTHIES.map((b, k) => <Card key={b.nom} b={b} n={5 + k} cold glass />)}</div>
    </Scene>
    <Scene a={14} b={38.4}>
      <div className="panel">
        <div className="script it" style={i(0)}>Frappés &amp; chantilly</div>
        <h1 className="it" style={i(1)} >Les glacés<br />gourmands</h1>
        <div className="rule" />
        <Sizes t={P.glaces} from={3} />
      </div>
      <div className="side" style={{ padding: '90px 250px 70px 70px' }}><div className="grid3" style={{ gridTemplateColumns: '1fr 1fr', gap: '40px 30px' }}>{GLACES.map((b, k) => <div key={b.nom} className="card pop" style={i(3 + k)}><div className="pic" style={{ height: 330 }}><Tall b={b} /></div><b>{b.nom}</b></div>)}</div></div>
    </Scene>
  </>
}

/* 4 · Petit déj, viennoiseries, cafés, boissons */
function S4() {
  return <>
    <Scene a={4} b={14}>
      <div className="panel">
        <div className="script it" style={i(0)}>La formule</div>
        <h1 className="it" style={i(1)}>Petit<br />déj</h1>
        <div className="rule" />
        <ul className="list">{['1 café ou 1 thé', '1 viennoiserie', '1 jus au choix'].map((x, k) => <li key={x} className="it" style={i(3 + k)}>{x}</li>)}</ul>
      </div>
      <div className="side"><div className="heroart" style={{ paddingBottom: 110, gap: 10 }}>
        <div className="pop" style={{ ...i(4), height: 370 }}><Mug b={{ nom: '', liquide: '#6b3a22', mousse: '#c9a27a' }} /></div>
        <div className="pop" style={{ ...i(5), height: 250 }}><Croissant /></div>
        <div className="pop" style={{ ...i(6), height: 420 }}><Tall b={{ nom: '', liquide: '#f7a51c' }} dome={false} /></div>
      </div>
      <div className="pop" style={{ ...i(8), position: 'absolute', left: 90, top: 100 }}><div className="badge xl"><div><b>{eur(P.formule)}</b><span>la formule</span></div></div></div></div>
    </Scene>
    <Scene a={14} b={26}>
      <Head script="Le matin, au Comptoir" title="Viennoiseries & cafés" />
      <div className="two">
        <div><div className="h2 it" style={i(2)}>Viennoiseries <small>cuites sur place</small></div><Rows rows={P.viennoiseries} from={3} /><div style={{ height: 38 }} /><div className="h2 it" style={i(8)}>Jus pressé</div><Rows rows={[['Jus d’oranges pressées', P.jusPresse]]} from={9} /></div>
        <div><div className="h2 it" style={i(4)}>Les classiques</div><Rows rows={P.cafes} from={5} /></div>
      </div>
    </Scene>
    <Scene a={26} b={38.4}>
      <Head script="Bien fraîches" title="Les boissons" />
      <div className="two"><Rows rows={P.boissons.slice(0, 5)} from={2} /><Rows rows={P.boissons.slice(5)} from={4} /></div>
    </Scene>
  </>
}

function Screen() {
  useEffect(() => {
    const fit = () => document.documentElement.style.setProperty('--k', String(Math.min(innerWidth / 1920, innerHeight / 1080)))
    fit(); addEventListener('resize', fit)
    const seek = (ms: number) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms })
    ;(window as unknown as { __seek: (ms: number) => void }).__seek = seek
    // en direct dans un navigateur : on reboucle toutes les 40 s
    const iv = RENDER ? 0 : window.setInterval(() => document.getAnimations().forEach(a => { a.currentTime = 0; a.play() }), LOOP)
    return () => { removeEventListener('resize', fit); clearInterval(iv) }
  }, [])
  const S = [S1, S2, S3, S4][N - 1] || S1
  return (
    <div className={RENDER ? 'stage' : 'stage lite'}>
      <div className="bg"><i /><i /><i /></div>
      <S />
      <div className="corner"><Logo size={170} /></div>
      <div className="frame" />
      <div className="intro"><Logo tone="white" size={520} /></div>
    </div>
  )
}
function Wall() {
  // un seul écran vivant à la fois : quatre écrans animés ensemble, c'est trop pour un téléphone
  const [n, setN] = useState(1)
  useEffect(() => { document.body.classList.add('wall') }, [])
  const names = ['Bubble tea', 'Boissons chaudes', 'Smoothies & glacés', 'Petit déj & boissons']
  return <>
    <h1>Le Comptoir · écrans de prix</h1>
    <p>Boucle de 40 secondes. Touchez un écran pour le voir.</p>
    <div className="tabs">{names.map((t, k) => <button key={t} aria-pressed={n === k + 1} onClick={() => setN(k + 1)}>{k + 1} · {t}</button>)}</div>
    <iframe key={n} src={`?n=${n}&pv=${PV}`} title={names[n - 1]} />
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode>{N ? <Screen /> : <Wall />}</StrictMode>)
