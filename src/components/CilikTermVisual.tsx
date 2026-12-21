// SINEVERSE — visual contoh kartu istilah Sineas Cilik (21 Des 2026).
//
// Arif: kartu istilah tidak boleh teks saja. Istilah pengambilan
// gambar (Long Shot, Medium Shot, Close Up, Framing, Angle, Cahaya
// Depan) memakai contoh maskot Saka & Kirana; istilah lain memakai
// ilustrasi adegan yang menjelaskan istilahnya. Maskot hanya di
// ruang belajar Sineas Cilik.

const NAVY = '#172438'
const GREEN = '#16865E'
const MINT = '#A3E6C4'
const SKY = '#A8D8F0'
const SUN = '#FFBE3C'
const SKIN = '#F2C49B'
const HAIR = '#2B2118'
const RED = '#E4572E'
const PAPER = '#FFFFFF'

export type CilikVisual =
  | 'longShot' | 'mediumShot' | 'closeUp' | 'framing' | 'angle' | 'cahayaDepan'
  | 'izin' | 'dataPribadi' | 'hakCipta' | 'aiJujur' | 'ide' | 'premis'
  | 'tokoh' | 'masalah' | 'storyboard' | 'suaraDekat' | 'pan' | 'tilt'
  | 'cut' | 'urutan' | 'judul' | 'musikAman' | 'volume' | 'shotList'
  | 'take' | 'jurnal' | 'editingAkhir' | 'refleksi'

const PHOTO: Partial<Record<CilikVisual, string>> = {
  longShot: '/sineas-cilik/istilah-long-shot.svg',
  mediumShot: '/sineas-cilik/istilah-medium-shot.svg',
  closeUp: '/sineas-cilik/istilah-close-up.svg',
  framing: '/sineas-cilik/istilah-framing.svg',
  angle: '/sineas-cilik/istilah-angle.svg',
  cahayaDepan: '/sineas-cilik/istilah-cahaya-depan.svg',
}

function Person({ x, y, s = 1, shirt = NAVY, hair = HAIR }: { x: number; y: number; s?: number; shirt?: string; hair?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-16 52 Q-16 22 0 22 Q16 22 16 52 Z" fill={shirt} />
      <path d="M-4 24 L0 38 L4 24 L0 28 Z" fill={MINT} />
      <circle cx="0" cy="8" r="15" fill={SKIN} />
      <path d="M-15 6 Q-15 -9 0 -9 Q15 -9 15 6 Q8 -3 0 -2 Q-9 -3 -15 6Z" fill={hair} />
      <circle cx="-5.5" cy="9" r="1.8" fill={NAVY} />
      <circle cx="5.5" cy="9" r="1.8" fill={NAVY} />
      <path d="M-5 16 Q0 20 5 16" stroke={NAVY} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  )
}

function CheckBadge({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={GREEN} stroke={PAPER} strokeWidth="3" />
      <path d={`M${x - r * 0.45} ${y} L${x - r * 0.1} ${y + r * 0.38} L${x + r * 0.5} ${y - r * 0.4}`}
        stroke={PAPER} strokeWidth={r * 0.28} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

function Phone({ x, y, w = 34, h = 62, tilt = 0 }: { x: number; y: number; w?: number; h?: number; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="6" fill={NAVY} />
      <rect x={-w / 2 + 3.5} y={-h / 2 + 6} width={w - 7} height={h - 14} rx="3" fill={SKY} />
      <circle cx="0" cy={h / 2 - 4} r="2.2" fill={MINT} />
    </g>
  )
}

function FilmStrip({ x, y, w = 120, h = 44 }: { x: number; y: number; w?: number; h?: number }) {
  const holes = []
  for (let i = 0; i < 6; i++) {
    holes.push(<rect key={`t${i}`} x={x + 6 + i * (w - 12) / 6} y={y + 4} width="8" height="6" rx="1.5" fill={PAPER} />)
    holes.push(<rect key={`b${i}`} x={x + 6 + i * (w - 12) / 6} y={y + h - 10} width="8" height="6" rx="1.5" fill={PAPER} />)
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={NAVY} />
      {holes}
      <rect x={x + 8} y={y + 14} width={w - 16} height={h - 28} rx="3" fill="#2E4A6B" />
    </g>
  )
}

function Scene({ visual }: { visual: CilikVisual }) {
  switch (visual) {
    case 'izin':
      return (<>
        <Person x={62} y={48} s={1.15} />
        <path d="M84 66 Q102 52 104 34" stroke={SKIN} strokeWidth="9" fill="none" strokeLinecap="round" />
        <rect x="112" y="18" width="72" height="46" rx="12" fill={PAPER} stroke={NAVY} strokeWidth="3" />
        <path d="M122 62 L112 78 L140 64Z" fill={PAPER} stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
        <path d="M128 41 L142 53 L166 29" stroke={GREEN} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Phone x={152} y={98} w={30} h={52} tilt={90} />
      </>)
    case 'dataPribadi':
      return (<>
        <rect x="34" y="30" width="92" height="66" rx="9" fill={PAPER} stroke={NAVY} strokeWidth="3" />
        <circle cx="58" cy="54" r="12" fill={SKIN} />
        <path d="M46 52 Q46 40 58 40 Q70 40 70 52 Q62 45 58 46 Q52 45 46 52Z" fill={HAIR} />
        <path d="M44 84 Q58 68 72 84Z" fill={NAVY} />
        <rect x="80" y="44" width="36" height="7" rx="3.5" fill="#C7D2DE" />
        <rect x="80" y="58" width="28" height="7" rx="3.5" fill="#C7D2DE" />
        <rect x="80" y="72" width="32" height="7" rx="3.5" fill="#C7D2DE" />
        <path d="M148 22 L176 32 V58 Q176 88 148 104 Q120 88 120 58 V32Z" fill={GREEN} stroke={PAPER} strokeWidth="4" />
        <rect x="136" y="56" width="24" height="20" rx="4" fill={PAPER} />
        <path d="M140 56 V48 a8 8 0 0 1 16 0 V56" stroke={PAPER} strokeWidth="5" fill="none" />
        <circle cx="148" cy="66" r="3.4" fill={NAVY} />
      </>)
    case 'hakCipta':
      return (<>
        <FilmStrip x={26} y={44} w={112} h={52} />
        <circle cx="82" cy="70" r="15" fill={MINT} />
        <polygon points="76,60 94,70 76,80" fill={NAVY} />
        <circle cx="146" cy="52" r="30" fill={SUN} stroke={PAPER} strokeWidth="4" />
        <text x="146" y="65" textAnchor="middle" fontSize="34" fontWeight="800" fill={NAVY}>©</text>
        <path d="M150 96 q4 -14 16 -16" stroke={NAVY} strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="146" cy="100" rx="8" ry="6" fill={NAVY} transform="rotate(-18 146 100)" />
      </>)
    case 'aiJujur':
      return (<>
        <rect x="52" y="34" width="76" height="62" rx="16" fill={PAPER} stroke={NAVY} strokeWidth="4" />
        <line x1="90" y1="34" x2="90" y2="18" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
        <circle cx="90" cy="14" r="6" fill={SUN} stroke={NAVY} strokeWidth="3" />
        <circle cx="74" cy="60" r="7" fill={NAVY} /><circle cx="106" cy="60" r="7" fill={NAVY} />
        <circle cx="76.5" cy="57.5" r="2.2" fill={PAPER} /><circle cx="108.5" cy="57.5" r="2.2" fill={PAPER} />
        <path d="M76 80 Q90 90 104 80" stroke={GREEN} strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="38" y="56" width="12" height="22" rx="5" fill={MINT} stroke={NAVY} strokeWidth="3" />
        <rect x="130" y="56" width="12" height="22" rx="5" fill={MINT} stroke={NAVY} strokeWidth="3" />
        <g transform="rotate(-14 152 96)">
          <rect x="122" y="84" width="62" height="26" rx="7" fill={GREEN} />
          <circle cx="132" cy="97" r="4" fill={PAPER} />
          <text x="158" y="103" textAnchor="middle" fontSize="15" fontWeight="800" fill={PAPER}>AI</text>
        </g>
        <CheckBadge x={44} y={104} r={14} />
      </>)
    case 'ide':
      return (<>
        <path d="M28 108 L28 66 L62 40 L96 66 L96 108Z" fill={PAPER} stroke={NAVY} strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M20 68 L62 34 L104 68" stroke={RED} strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="52" y="80" width="20" height="28" rx="3" fill={NAVY} />
        <rect x="34" y="72" width="14" height="14" rx="2" fill={SKY} stroke={NAVY} strokeWidth="2.5" />
        <circle cx="140" cy="56" r="27" fill={SUN} stroke="#E89B0C" strokeWidth="4" />
        <path d="M131 58 q2 -13 9 -13 q8 0 8 9 q0 6 -5 8 v6 h-7 v-6 q-4 -1 -5 -4Z" fill={PAPER} />
        <rect x="131" y="82" width="18" height="7" rx="3" fill={NAVY} />
        <rect x="133" y="91" width="14" height="6" rx="3" fill={NAVY} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const r = (a * Math.PI) / 180
          return <line key={a} x1={140 + 34 * Math.cos(r)} y1={56 + 34 * Math.sin(r)} x2={140 + 42 * Math.cos(r)} y2={56 + 42 * Math.sin(r)} stroke="#E89B0C" strokeWidth="4.5" strokeLinecap="round" />
        })}
        <path d="M104 96 q14 -6 22 -18" stroke={GREEN} strokeWidth="4" fill="none" strokeDasharray="1 8" strokeLinecap="round" />
      </>)
    case 'premis':
      return (<>
        <Person x={52} y={52} s={1.1} />
        <circle cx="96" cy="34" r="17" fill={RED} stroke={PAPER} strokeWidth="3.5" />
        <text x="96" y="43" textAnchor="middle" fontSize="24" fontWeight="800" fill={PAPER}>!</text>
        <rect x="102" y="62" width="76" height="50" rx="7" fill={PAPER} stroke={NAVY} strokeWidth="3" />
        <rect x="112" y="74" width="56" height="7" rx="3.5" fill={GREEN} />
        <rect x="112" y="88" width="42" height="7" rx="3.5" fill="#C7D2DE" />
        <path d="M76 78 q12 4 22 2" stroke={GREEN} strokeWidth="4" fill="none" strokeLinecap="round" />
        <polygon points="100,80 88,74 90,88" fill={GREEN} />
      </>)
    case 'tokoh':
      return (<>
        <circle cx="100" cy="66" r="46" fill={MINT} opacity="0.55" />
        <Person x={100} y={34} s={1.5} />
        <polygon points="152,26 157,39 171,39 160,47 164,61 152,52 140,61 144,47 133,39 147,39" fill={SUN} stroke="#E89B0C" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M52 108 h96" stroke={NAVY} strokeWidth="4" strokeLinecap="round" opacity="0.25" />
      </>)
    case 'masalah':
      return (<>
        <path d="M18 108 Q66 108 78 84 Q88 64 122 62 L182 62" stroke={GREEN} strokeWidth="7" fill="none" strokeDasharray="2 12" strokeLinecap="round" />
        <Person x={40} y={62} s={1.05} />
        <polygon points="108,108 122,72 142,58 164,74 172,108" fill="#8A97A8" stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
        <polygon points="122,72 142,58 150,80 132,92" fill="#A9B7C7" />
        <circle cx="168" cy="34" r="15" fill={RED} stroke={PAPER} strokeWidth="3.5" />
        <text x="168" y="42" textAnchor="middle" fontSize="21" fontWeight="800" fill={PAPER}>!</text>
        <polygon points="182,52 174,40 186,38" fill={SUN} stroke="#E89B0C" strokeWidth="2" />
      </>)
    case 'storyboard':
      return (<>
        <rect x="26" y="20" width="148" height="94" rx="8" fill={PAPER} stroke={NAVY} strokeWidth="3.5" />
        {[0, 1, 2].map((c) => [0, 1].map((r) => (
          <rect key={`${c}-${r}`} x={34 + c * 48} y={28 + r * 44} width="42" height="38" rx="4" fill="#EFF6F1" stroke="#B9CBD8" strokeWidth="2" />
        )))}
        <circle cx="48" cy="42" r="6" fill={SUN} />
        <polygon points="38,62 54,48 66,58 72,62" fill={GREEN} />
        <circle cx="103" cy="44" r="9" fill={SKIN} />
        <path d="M94 42 Q94 33 103 33 Q112 33 112 42 Q106 37 103 37 Q99 37 94 42Z" fill={HAIR} />
        <path d="M92 62 Q103 50 114 62Z" fill={NAVY} />
        <rect x="140" y="38" width="26" height="18" rx="3" fill={NAVY} />
        <circle cx="153" cy="47" r="6" fill={MINT} />
        <path d="M40 96 q12 -16 24 0" stroke={RED} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <rect x="88" y="84" width="30" height="20" rx="3" fill={SKY} />
        <polygon points="98,89 112,94 98,99" fill={NAVY} />
        <polygon points="150,78 154,89 166,89 157,96 160,107 150,100 140,107 143,96 134,89 146,89" fill={SUN} stroke="#E89B0C" strokeWidth="2" strokeLinejoin="round" />
      </>)
    case 'suaraDekat':
      return (<>
        <Person x={58} y={44} s={1.25} />
        <Phone x={112} y={72} w={32} h={58} tilt={-8} />
        {[16, 27, 38].map((r, i) => (
          <path key={r} d={`M${82 + i * 2} ${66 - r * 0.55} A${r} ${r} 0 0 1 ${82 + i * 2} ${66 + r * 0.55}`}
            stroke={GREEN} strokeWidth="4.5" fill="none" strokeLinecap="round" opacity={1 - i * 0.25} />
        ))}
        <CheckBadge x={160} y={34} r={14} />
        <path d="M140 104 h40" stroke={NAVY} strokeWidth="4" strokeLinecap="round" opacity="0.2" />
      </>)
    case 'pan':
      return (<>
        <rect x="18" y="26" width="164" height="62" rx="8" fill={SKY} opacity="0.55" />
        <circle cx="152" cy="44" r="12" fill={SUN} />
        <polygon points="18,88 66,52 104,88" fill={GREEN} opacity="0.75" />
        <polygon points="76,88 124,46 168,88" fill={GREEN} />
        <rect x="18" y="88" width="164" height="8" fill="#7FB069" />
        <Phone x={100} y={106} w={30} h={52} tilt={90} />
        <path d="M34 112 H76 M124 112 H166" stroke={NAVY} strokeWidth="5" strokeLinecap="round" />
        <polygon points="26,112 42,104 42,120" fill={NAVY} />
        <polygon points="174,112 158,104 158,120" fill={NAVY} />
      </>)
    case 'tilt':
      return (<>
        <rect x="62" y="12" width="76" height="108" rx="8" fill={SKY} opacity="0.55" />
        <circle cx="118" cy="32" r="11" fill={SUN} />
        <polygon points="62,120 100,78 138,120" fill={GREEN} />
        <rect x="62" y="112" width="76" height="8" fill="#7FB069" />
        <Phone x={42} y={68} w={30} h={54} />
        <path d="M160 34 V58 M160 84 V108" stroke={NAVY} strokeWidth="5" strokeLinecap="round" />
        <polygon points="160,22 152,38 168,38" fill={NAVY} />
        <polygon points="160,120 152,104 168,104" fill={NAVY} />
      </>)
    case 'cut':
      return (<>
        <FilmStrip x={18} y={42} w={74} h={50} />
        <FilmStrip x={108} y={42} w={74} h={50} />
        <line x1="100" y1="30" x2="100" y2="104" stroke={RED} strokeWidth="3.5" strokeDasharray="6 6" strokeLinecap="round" />
        <g transform="translate(100 24) rotate(-18)">
          <circle cx="-13" cy="10" r="7" fill="none" stroke={NAVY} strokeWidth="4" />
          <circle cx="13" cy="10" r="7" fill="none" stroke={NAVY} strokeWidth="4" />
          <path d="M-9 5 L14 -20 M9 5 L-14 -20" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" />
        </g>
        <path d="M52 108 q6 8 14 2 M134 108 q6 8 14 2" stroke="#B9CBD8" strokeWidth="4" fill="none" strokeLinecap="round" />
      </>)
    case 'urutan':
      return (<>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={18 + i * 60} y="38" width="50" height="56" rx="8" fill={PAPER} stroke={NAVY} strokeWidth="3" />
            <rect x={24 + i * 60} y="46" width="38" height="28" rx="4" fill={[SKY, MINT, '#FDE68A'][i]} />
            <circle cx={43 + i * 60} cy="84" r="8" fill={GREEN} />
            <text x={43 + i * 60} y="89" textAnchor="middle" fontSize="12" fontWeight="800" fill={PAPER}>{i + 1}</text>
          </g>
        ))}
        <polygon points="40,56 52,60 40,64" fill={NAVY} />
        <circle cx="103" cy="60" r="8" fill={SKIN} />
        <path d="M94 70 Q103 62 112 70Z" fill={NAVY} />
        <polygon points="156,48 160,57 170,57 162,63 165,72 156,66 147,72 150,63 142,57 152,57" fill={SUN} stroke="#E89B0C" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M70 66 h10 M130 66 h10" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
        <polygon points="84,66 76,60 76,72" fill={NAVY} />
        <polygon points="144,66 136,60 136,72" fill={NAVY} />
      </>)
    case 'judul':
      return (<>
        <rect x="22" y="24" width="156" height="86" rx="10" fill={NAVY} />
        <rect x="30" y="32" width="140" height="70" rx="6" fill="#2E4A6B" />
        <circle cx="150" cy="48" r="9" fill={SUN} />
        <polygon points="30,102 76,64 112,92 134,76 170,102" fill={GREEN} />
        <text x="100" y="62" textAnchor="middle" fontSize="25" fontWeight="800" fill={PAPER} letterSpacing="1">FILMKU</text>
        <rect x="66" y="70" width="68" height="5" rx="2.5" fill={MINT} />
      </>)
    case 'musikAman':
      return (<>
        <path d="M84 30 v52 M84 30 q22 -8 34 6" stroke={NAVY} strokeWidth="6" fill="none" strokeLinecap="round" />
        <ellipse cx="72" cy="86" rx="14" ry="10" fill={NAVY} transform="rotate(-18 72 86)" />
        <path d="M118 44 v38 M118 44 q16 -6 24 4" stroke={GREEN} strokeWidth="5" fill="none" strokeLinecap="round" />
        <ellipse cx="108" cy="86" rx="11" ry="8" fill={GREEN} transform="rotate(-18 108 86)" />
        <path d="M152 58 L176 67 V88 Q176 110 152 122 Q128 110 128 88 V67Z" fill={GREEN} stroke={PAPER} strokeWidth="4" transform="translate(0 -14)" />
        <path d="M140 82 L149 91 L165 73" stroke={PAPER} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -14)" />
        <rect x="26" y="100" width="74" height="20" rx="6" fill={PAPER} stroke={NAVY} strokeWidth="2.5" />
        <rect x="34" y="107" width="40" height="6" rx="3" fill="#C7D2DE" />
      </>)
    case 'volume':
      return (<>
        <Person x={46} y={40} s={1.05} />
        {[14, 24, 34].map((r, i) => (
          <path key={r} d={`M${70 + i * 2} ${58 - r * 0.55} A${r} ${r} 0 0 1 ${70 + i * 2} ${58 + r * 0.55}`}
            stroke={GREEN} strokeWidth="4.5" fill="none" strokeLinecap="round" opacity={1 - i * 0.25} />
        ))}
        <path d="M132 52 v34 M132 52 q14 -5 20 3" stroke="#8A97A8" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <ellipse cx="124" cy="90" rx="9" ry="7" fill="#8A97A8" transform="rotate(-18 124 90)" />
        <rect x="112" y="106" width="66" height="9" rx="4.5" fill="#DCE6EF" />
        <rect x="112" y="106" width="20" height="9" rx="4.5" fill={GREEN} />
        <circle cx="132" cy="110.5" r="9" fill={PAPER} stroke={NAVY} strokeWidth="3" />
        <rect x="24" y="106" width="66" height="9" rx="4.5" fill="#DCE6EF" />
        <rect x="24" y="106" width="52" height="9" rx="4.5" fill={GREEN} />
        <circle cx="76" cy="110.5" r="9" fill={PAPER} stroke={NAVY} strokeWidth="3" />
      </>)
    case 'shotList':
      return (<>
        <rect x="52" y="16" width="96" height="104" rx="9" fill={PAPER} stroke={NAVY} strokeWidth="3.5" />
        <rect x="78" y="8" width="44" height="18" rx="7" fill={GREEN} />
        <circle cx="100" cy="17" r="4" fill={PAPER} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="64" y={40 + i * 26} width="16" height="16" rx="4" fill={i < 2 ? GREEN : PAPER} stroke={NAVY} strokeWidth="2.5" />
            {i < 2 && <path d={`M67 ${48 + i * 26} L71 ${52 + i * 26} L78 ${43 + i * 26}`} stroke={PAPER} strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
            <rect x="88" y={45 + i * 26} width="44" height="7" rx="3.5" fill="#C7D2DE" />
          </g>
        ))}
        <g transform="translate(150 96)">
          <rect x="-20" y="-14" width="40" height="28" rx="6" fill={NAVY} />
          <polygon points="20,-7 36,-14 36,14 20,7" fill={NAVY} />
          <circle cx="0" cy="0" r="8" fill={MINT} />
        </g>
      </>)
    case 'take':
      return (<>
        <g transform="rotate(-4 100 70)">
          <rect x="42" y="52" width="116" height="62" rx="7" fill="#C99A63" stroke={NAVY} strokeWidth="3.5" />
          <path d="M52 76 h96 M52 94 h60 M104 76 v38" stroke={NAVY} strokeWidth="2.5" opacity="0.55" />
          <g transform="rotate(-13 42 52)">
            <rect x="42" y="34" width="116" height="20" rx="5" fill={NAVY} />
            {[0, 1, 2, 3].map((i) => (
              <polygon key={i} points={`${56 + i * 28},54 ${70 + i * 28},34 ${84 + i * 28},34 ${70 + i * 28},54`} fill={i % 2 ? PAPER : GREEN} />
            ))}
          </g>
          <circle cx="50" cy="52" r="6" fill={GREEN} stroke={PAPER} strokeWidth="2.5" />
        </g>
        <circle cx="160" cy="30" r="19" fill={RED} stroke={PAPER} strokeWidth="3.5" />
        <text x="160" y="39" textAnchor="middle" fontSize="20" fontWeight="800" fill={PAPER}>2×</text>
      </>)
    case 'jurnal':
      return (<>
        <rect x="48" y="18" width="92" height="100" rx="9" fill={PAPER} stroke={NAVY} strokeWidth="3.5" />
        <rect x="48" y="18" width="16" height="100" rx="8" fill={GREEN} />
        {[0, 1, 2, 3].map((i) => <circle key={i} cx="56" cy={36 + i * 22} r="3.4" fill={PAPER} />)}
        <rect x="76" y="32" width="46" height="8" rx="4" fill={NAVY} opacity="0.75" />
        <rect x="76" y="50" width="52" height="6" rx="3" fill="#C7D2DE" />
        <rect x="76" y="63" width="44" height="6" rx="3" fill="#C7D2DE" />
        <rect x="76" y="76" width="50" height="6" rx="3" fill="#C7D2DE" />
        <polygon points="104,96 118,82 128,92 114,106 102,108" fill={SUN} stroke="#E89B0C" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="104,96 102,108 114,106" fill={NAVY} />
        <path d="M150 34 q14 10 6 24 q-6 10 -20 8" stroke={GREEN} strokeWidth="4" fill="none" strokeLinecap="round" />
        <polygon points="132,58 146,64 134,72" fill={GREEN} />
      </>)
    case 'editingAkhir':
      return (<>
        <rect x="20" y="26" width="160" height="62" rx="9" fill={NAVY} />
        <rect x="28" y="34" width="144" height="46" rx="5" fill="#2E4A6B" />
        <circle cx="100" cy="57" r="17" fill={PAPER} />
        <polygon points="94,47 110,57 94,67" fill={GREEN} />
        <rect x="20" y="98" width="160" height="16" rx="5" fill="#DCE6EF" />
        <rect x="24" y="101" width="44" height="10" rx="3" fill={SKY} />
        <rect x="72" y="101" width="52" height="10" rx="3" fill={MINT} />
        <rect x="128" y="101" width="44" height="10" rx="3" fill="#FDE68A" />
        <line x1="124" y1="94" x2="124" y2="118" stroke={RED} strokeWidth="3.5" strokeLinecap="round" />
        <CheckBadge x={168} y={28} r={15} />
      </>)
    case 'refleksi':
      return (<>
        <rect x="34" y="16" width="74" height="102" rx="34" fill={SKY} opacity="0.6" stroke={NAVY} strokeWidth="3.5" />
        <Person x={71} y={44} s={1.2} />
        <path d="M118 30 a24 20 0 1 1 -6 30 l-14 10 4 -16 a24 20 0 0 1 16 -24Z" fill={PAPER} stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
        <polygon points="132,30 135.5,40 146,40 137.5,46.5 140.5,57 132,50.5 123.5,57 126.5,46.5 118,40 128.5,40" fill={SUN} stroke="#E89B0C" strokeWidth="2" strokeLinejoin="round" />
        <path d="M126 92 q16 -4 30 4" stroke={GREEN} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M126 106 q16 -4 30 4" stroke="#B9CBD8" strokeWidth="4" fill="none" strokeLinecap="round" />
      </>)
    default:
      return null
  }
}

const BG: Record<string, string> = {
  mint: '#E8F6EE', sky: '#E3F0FC', sun: '#FFF4D6', lilac: '#F0EBFC', peach: '#FFF0E4',
}

export default function CilikTermVisual({ visual, term, tone }: { visual: CilikVisual; term: string; tone: string }) {
  const photo = PHOTO[visual]
  if (photo) {
    return <img className="cilik-term-visual" src={photo} alt={`Contoh ${term}`} width={480} height={320} loading="lazy" />
  }
  return (
    <svg className="cilik-term-visual" viewBox="0 0 200 132" role="img" aria-label={`Contoh ${term}`}>
      <rect x="0" y="0" width="200" height="132" fill={BG[tone] ?? BG.mint} />
      <Scene visual={visual} />
    </svg>
  )
}
