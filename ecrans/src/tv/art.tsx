/* Dessins des écrans : logo redessiné d'après la façade, et boissons en illustration
   (provisoires : elles laissent la place aux photos produits dès qu'on les a). */
import type { Boisson } from './data'

const NAVY = '#0f2a5f', GOLD = '#c9a24a'
let uid = 0
const id = (p: string) => p + (++uid)

/** Logo « Le Comptoir · Café & Co » : gobelet, cookie croqué, lapin doré, anneau. */
export function Logo({ tone = 'blue', size = 220 }: { tone?: 'blue' | 'white'; size?: number }) {
  const ink = tone === 'white' ? '#fff' : NAVY, bg = tone === 'white' ? 'transparent' : '#fff', m = id('lg')
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 400 400" aria-label="Le Comptoir Café & Co">
      <defs>
        <mask id={m}><rect width="400" height="400" fill="#fff" /><circle cx="103" cy="78" r="17" fill="#000" /></mask>
      </defs>
      <circle cx="200" cy="228" r="150" fill="none" stroke={ink} strokeWidth="5" />
      <circle cx="200" cy="228" r="130" fill="none" stroke={GOLD} strokeWidth="3" strokeDasharray="300 517" strokeDashoffset="-58" strokeLinecap="round" />
      {/* gobelet */}
      <g fill={bg === 'transparent' ? 'none' : bg} stroke={ink} strokeWidth="5.5" strokeLinejoin="round">
        <path d="M168 62 L262 62 L246 214 L184 214 Z" />
        <path d="M160 44 h110 v18 h-110 z" />
        <path d="M170 28 h90 v16 h-90 z" />
      </g>
      <path d="M176 138 L254 138" stroke={ink} strokeWidth="4" opacity=".55" />
      {/* lapin */}
      <g fill={GOLD}>
        <ellipse cx="205" cy="92" rx="7" ry="22" transform="rotate(-14 205 92)" />
        <ellipse cx="228" cy="90" rx="7" ry="22" transform="rotate(16 228 90)" />
        <ellipse cx="216" cy="118" rx="22" ry="19" />
      </g>
      {/* cookie croqué */}
      <g mask={`url(#${m})`}>
        <circle cx="132" cy="110" r="46" fill={bg === 'transparent' ? '#1d56b3' : '#fff'} stroke={GOLD} strokeWidth="5.5" />
        <g fill={GOLD}><circle cx="122" cy="98" r="5" /><circle cx="146" cy="118" r="6" /><circle cx="118" cy="128" r="4.5" /><circle cx="150" cy="92" r="3.5" /><circle cx="134" cy="140" r="3.5" /></g>
      </g>
      <path d="M92 92 a17 17 0 0 0 25 -22" fill="none" stroke={GOLD} strokeWidth="5.5" strokeLinecap="round" />
      <text x="200" y="282" textAnchor="middle" fontFamily="Yellowtail, cursive" fontSize="96" fill={ink} stroke={tone === 'white' ? '#1d56b3' : '#fff'} strokeWidth="16" paintOrder="stroke" strokeLinejoin="round">Le Comptoir</text>
      <text x="200" y="332" textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="800" fontSize="25" letterSpacing="9" fill={ink}>CAFÉ &amp; CO</text>
    </svg>
  )
}

const Chantilly = ({ y, w = 1 }: { y: number; w?: number }) => (
  <g fill="#fffdf8" stroke="#eadfce" strokeWidth="1.5">
    <ellipse cx="100" cy={y} rx={46 * w} ry="13" /><ellipse cx="100" cy={y - 13} rx={34 * w} ry="12" /><ellipse cx="100" cy={y - 25} rx={21 * w} ry="10" /><ellipse cx="101" cy={y - 35} rx={9 * w} ry="7" />
  </g>
)
const Coulis = ({ y, c, w = 1 }: { y: number; c: string; w?: number }) => (
  <path d={`M${100 - 36 * w} ${y - 2} q${9 * w} -12 ${18 * w} -8 t${18 * w} -8 t${18 * w} -6 t${16 * w} -4`} fill="none" stroke={c} strokeWidth="4.5" strokeLinecap="round" />
)

/** Boisson chaude dans son mug en verre. */
export function Mug({ b, steam = true }: { b: Boisson; steam?: boolean }) {
  const c = id('mg')
  return (
    <svg className="drink" viewBox="0 0 200 230">
      <defs><clipPath id={c}><path d="M52 74 h96 v96 a22 22 0 0 1 -22 22 h-52 a22 22 0 0 1 -22 -22 z" /></clipPath></defs>
      <ellipse cx="100" cy="206" rx="64" ry="9" fill="#0f2a5f" opacity=".1" />
      <path d="M150 98 h10 a24 24 0 0 1 0 54 h-10" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
      <path d="M150 98 h10 a24 24 0 0 1 0 54 h-10" fill="none" stroke="#cfdcf0" strokeWidth="3" strokeLinecap="round" />
      <g clipPath={`url(#${c})`}>
        <rect x="52" y="74" width="96" height="120" fill={b.liquide} />
        {b.mousse && <rect x="52" y="74" width="96" height="26" fill={b.mousse} />}
        <rect x="60" y="74" width="12" height="120" fill="#fff" opacity=".22" />
      </g>
      <path d="M48 70 h104 v100 a26 26 0 0 1 -26 26 h-52 a26 26 0 0 1 -26 -26 z" fill="none" stroke="#fff" strokeWidth="7" />
      <path d="M48 70 h104 v100 a26 26 0 0 1 -26 26 h-52 a26 26 0 0 1 -26 -26 z" fill="none" stroke="#cfdcf0" strokeWidth="2.5" />
      {b.chantilly && <Chantilly y={72} />}
      {b.coulis && <Coulis y={b.chantilly ? 62 : 84} c={b.coulis} w={b.chantilly ? 0.8 : 1} />}
      {steam && !b.chantilly && <g className="steam" fill="none" stroke="#9db7e6" strokeWidth="4" strokeLinecap="round"><path d="M82 54 q-10 -12 0 -24 t0 -22" /><path d="M118 54 q-10 -12 0 -24 t0 -22" /></g>}
    </svg>
  )
}

/** Boisson froide : gobelet haut, dôme et paille (bubble tea, frappés) ou verre (smoothies). */
export function Tall({ b, dome = true, pearls, logo }: { b: Boisson; dome?: boolean; pearls?: string; logo?: boolean }) {
  const c = id('tl')
  return (
    <svg className="drink" viewBox="0 0 200 300">
      <defs><clipPath id={c}><path d="M50 84 h100 l-14 186 h-72 z" /></clipPath></defs>
      <ellipse cx="100" cy="280" rx="58" ry="8" fill="#0f2a5f" opacity=".1" />
      <path d="M118 8 L104 150" stroke={dome ? '#1d56b3' : '#fff'} strokeWidth="9" strokeLinecap="round" />
      <path d="M118 8 L104 150" stroke={dome ? '#123f8a' : '#cfdcf0'} strokeWidth="2" strokeLinecap="round" opacity=".5" />
      <g clipPath={`url(#${c})`}>
        <rect x="40" y="84" width="120" height="190" fill={b.liquide} />
        <rect x="40" y="84" width="120" height="16" fill="#fff" opacity=".28" />
        <path d="M60 84 l12 186 h10 l-10 -186 z" fill="#fff" opacity=".2" />
        {pearls && <g className="pearls" fill={pearls}>{[[70, 252], [88, 258], [106, 254], [124, 256], [78, 238], [97, 242], [116, 238], [88, 224], [108, 226], [98, 210]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" style={{ ['--i' as string]: i }} />)}</g>}
      </g>
      <path d="M46 80 h108 l-15 194 h-78 z" fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" />
      <path d="M46 80 h108 l-15 194 h-78 z" fill="none" stroke="#cfdcf0" strokeWidth="2.5" strokeLinejoin="round" />
      {logo && <g opacity=".9"><circle cx="100" cy="170" r="24" fill="none" stroke="#fff" strokeWidth="2.5" /><text x="100" y="177" textAnchor="middle" fontFamily="Yellowtail, cursive" fontSize="19" fill="#fff">Le Comptoir</text></g>}
      {b.chantilly && <Chantilly y={78} w={0.95} />}
      {b.coulis && <Coulis y={b.chantilly ? 66 : 90} c={b.coulis} w={0.8} />}
      {dome && <><path d="M42 80 a58 52 0 0 1 116 0" fill="#fff" opacity=".22" /><path d="M42 80 a58 52 0 0 1 116 0 z" fill="none" stroke="#cfdcf0" strokeWidth="2.5" /><path d="M40 80 h120" stroke="#fff" strokeWidth="8" strokeLinecap="round" /><path d="M40 80 h120" stroke="#cfdcf0" strokeWidth="2" strokeLinecap="round" /></>}
    </svg>
  )
}

export function Croissant() {
  return (
    <svg className="drink" viewBox="0 0 260 160">
      <ellipse cx="130" cy="140" rx="100" ry="9" fill="#0f2a5f" opacity=".1" />
      <g stroke="#b9772a" strokeWidth="3" strokeLinejoin="round">
        <path d="M22 112 q-6 -34 30 -52 l22 40 q-26 4 -34 24 z" fill="#e0a04a" />
        <path d="M238 112 q6 -34 -30 -52 l-22 40 q26 4 34 24 z" fill="#e0a04a" />
        <path d="M56 58 q26 -30 56 -32 l6 62 q-24 0 -42 12 z" fill="#eab35c" />
        <path d="M204 58 q-26 -30 -56 -32 l-6 62 q24 0 42 12 z" fill="#eab35c" />
        <path d="M108 26 q22 -8 44 0 l-4 62 q-18 -4 -36 0 z" fill="#f2c46f" />
      </g>
    </svg>
  )
}
