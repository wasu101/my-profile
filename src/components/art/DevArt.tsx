import type { ReactNode } from 'react';

/*
 * Dev posters: geometric SVG illustrations in the Swiss poster manner (grid, big type, circles and bars).
 * Drawn on a 400×500 board. Every colour is a theme token through the .art classes in globals.css
 * (f- fill, s- stroke, t- text), so the same poster reads yellow/pink in Brutal and red/black in Swiss.
 * Small CSS animations (spin, blink, flow, pulse, slide) stop under prefers-reduced-motion.
 */

export type ArtName =
  | 'terminal'
  | 'braces'
  | 'git'
  | 'stack'
  | 'api'
  | 'database'
  | 'cloud'
  | 'pixel'
  | 'tree'
  | 'mobile'
  | 'keyboard'
  | 'pipeline'
  | 'debug'
  | 'binary'
  | 'circuit'
  | 'coffee';

export const ART_NAMES: ArtName[] = [
  'terminal', 'braces', 'git', 'stack', 'api', 'database', 'cloud', 'pixel',
  'tree', 'mobile', 'keyboard', 'pipeline', 'debug', 'binary', 'circuit', 'coffee',
];

/** caption for each poster: [Thai, English, what it shows] */
export const ART_CAPTIONS: Record<ArtName, [string, string, string]> = {
  terminal: ['เทอร์มินัล', 'Terminal', '$ npm run dev'],
  braces: ['วงเล็บปีกกา', 'Braces', '{ object }'],
  git: ['กิ่งของ Git', 'Git Branches', 'merge → main'],
  stack: ['สแตก', 'The Stack', 'ui / api / db'],
  api: ['เอพีไอ', 'API', 'GET /projects 200'],
  database: ['ฐานข้อมูล', 'Database', 'SELECT * FROM work'],
  cloud: ['คลาวด์', 'Cloud', 'deploy → aws'],
  pixel: ['กริด', 'Grid', '12 columns'],
  tree: ['คอมโพเนนต์', 'Components', '<App /> tree'],
  mobile: ['มือถือ', 'Mobile', 'react native'],
  keyboard: ['คีย์บอร์ด', 'Keyboard', '⌘ + ↵'],
  pipeline: ['ไปป์ไลน์', 'Pipeline', 'build · test · ship'],
  debug: ['ดีบัก', 'Debug', 'breakpoint hit'],
  binary: ['ไบนารี', 'Binary', '0 1 0 1'],
  circuit: ['วงจร', 'Circuit', 'iot / hardware'],
  coffee: ['กาแฟ', 'Coffee', 'while (alive) code()'],
};

const W = 400;
const H = 500;

/** poster frame: background, a small header line with index and title, a footer rule */
function Board({ n, label, dark, children }: { n: number; label: string; dark?: boolean; children: ReactNode }) {
  const text = dark ? 't-paper' : 't-ink';
  const rule = dark ? 'f-paper' : 'f-ink';
  return (
    <>
      <rect width={W} height={H} className={dark ? 'f-ink' : 'f-paper'} />
      <text x="24" y="40" className={`${text} t-mono`} fontSize="13" fontWeight="700">
        {String(n).padStart(2, '0')}
      </text>
      <text x="376" y="40" textAnchor="end" className={`${text} t-mono`} fontSize="13" letterSpacing="1">
        {label.toUpperCase()}
      </text>
      <rect x="24" y="52" width="352" height="2" className={rule} />
      {children}
      <rect x="24" y="456" width="352" height="2" className={rule} />
      <text x="24" y="482" className={`${text} t-mono`} fontSize="11" opacity="0.7">
        worrakan.dev
      </text>
    </>
  );
}

const posters: Record<ArtName, (n: number) => ReactNode> = {
  terminal: (n) => (
    <Board n={n} label="terminal" dark>
      <rect x="40" y="96" width="320" height="250" className="s-paper" strokeWidth="2" />
      <rect x="40" y="96" width="320" height="28" className="f-paper" />
      <circle cx="58" cy="110" r="5" className="f-acc" />
      <circle cx="76" cy="110" r="5" className="f-ink" />
      <circle cx="94" cy="110" r="5" className="f-ink" />
      <text x="60" y="160" className="t-acc t-mono" fontSize="15" fontWeight="700">$</text>
      <text x="78" y="160" className="t-paper t-mono" fontSize="15">npm run dev</text>
      <rect x="60" y="178" width="150" height="8" className="f-paper" opacity="0.5" />
      <rect x="60" y="196" width="220" height="8" className="f-paper" opacity="0.5" />
      <rect x="60" y="214" width="110" height="8" className="f-paper" opacity="0.5" />
      <text x="60" y="250" className="t-paper t-mono" fontSize="13" opacity="0.8">ready on :3000</text>
      <text x="60" y="290" className="t-acc t-mono" fontSize="15" fontWeight="700">$</text>
      <rect x="78" y="277" width="12" height="18" className="f-acc blink" />
      <text x="40" y="430" className="t-paper" fontSize="86" fontWeight="800" letterSpacing="-5">$_</text>
      <rect x="250" y="370" width="110" height="60" className="f-acc" />
    </Board>
  ),

  braces: (n) => (
    <Board n={n} label="object">
      <text x="10" y="390" className="t-ink" fontSize="330" fontWeight="800" letterSpacing="-20">{'{'}</text>
      <text x="240" y="390" className="t-ink" fontSize="330" fontWeight="800">{'}'}</text>
      <circle cx="200" cy="250" r="56" className="f-acc pulse" />
      <rect x="150" y="320" width="100" height="10" className="f-ink" />
      <text x="200" y="436" textAnchor="middle" className="t-ink t-mono" fontSize="14">key: &quot;value&quot;</text>
    </Board>
  ),

  git: (n) => (
    <Board n={n} label="git log --graph">
      <line x1="120" y1="80" x2="120" y2="440" className="s-ink" strokeWidth="6" />
      <path d="M120 150 C 120 190, 240 190, 240 230 L 240 330 C 240 370, 120 370, 120 400" className="s-acc" strokeWidth="6" />
      <path d="M240 260 C 240 285, 310 285, 310 305 L 310 320 C 310 340, 240 330, 240 345" className="s-ink" strokeWidth="3" />
      {[100, 150, 220, 290, 400, 430].map((y) => (
        <circle key={y} cx="120" cy={y} r="13" className="f-paper s-ink" strokeWidth="5" />
      ))}
      {[230, 260, 330].map((y) => (
        <circle key={y} cx="240" cy={y} r="13" className="f-acc" />
      ))}
      <circle cx="310" cy="312" r="9" className="f-ink" />
      <text x="150" y="105" className="t-ink t-mono" fontSize="12">main</text>
      <text x="262" y="235" className="t-acc t-mono" fontSize="12" fontWeight="700">feature/ui</text>
      <text x="150" y="405" className="t-ink t-mono" fontSize="12">merge #42</text>
    </Board>
  ),

  stack: (n) => (
    <Board n={n} label="full stack">
      {[
        { y: 300, label: 'DATABASE', cls: 'f-ink', t: 't-paper' },
        { y: 220, label: 'API', cls: 'f-acc', t: 't-ink' },
        { y: 140, label: 'INTERFACE', cls: 'f-paper', t: 't-ink' },
      ].map((l, i) => (
        <g key={l.label}>
          <polygon points={`200,${l.y - 40} 350,${l.y} 200,${l.y + 40} 50,${l.y}`} className={l.cls} stroke="var(--ink)" strokeWidth="2" />
          <polygon points={`50,${l.y} 200,${l.y + 40} 200,${l.y + 62} 50,${l.y + 22}`} className="f-ink" opacity={0.85 - i * 0.1} />
          <polygon points={`350,${l.y} 200,${l.y + 40} 200,${l.y + 62} 350,${l.y + 22}`} className="f-ink" />
          <text x="200" y={l.y + 6} textAnchor="middle" className={`${l.t} t-mono`} fontSize="14" fontWeight="700" letterSpacing="2">{l.label}</text>
        </g>
      ))}
      <text x="24" y="440" className="t-ink" fontSize="48" fontWeight="800" letterSpacing="-2">3 layers.</text>
    </Board>
  ),

  api: (n) => (
    <Board n={n} label="request / response">
      <rect x="40" y="110" width="110" height="200" className="f-ink" />
      <rect x="250" y="110" width="110" height="200" className="f-acc" />
      <text x="95" y="215" textAnchor="middle" className="t-paper t-mono" fontSize="13" fontWeight="700">CLIENT</text>
      <text x="305" y="215" textAnchor="middle" className="t-ink t-mono" fontSize="13" fontWeight="700">SERVER</text>
      <line x1="150" y1="170" x2="240" y2="170" className="s-ink flow" strokeWidth="4" />
      <polygon points="240,162 252,170 240,178" className="f-ink" />
      <line x1="250" y1="250" x2="160" y2="250" className="s-acc flow" strokeWidth="4" />
      <polygon points="160,242 148,250 160,258" className="f-acc" />
      <text x="200" y="158" textAnchor="middle" className="t-ink t-mono" fontSize="11">GET</text>
      <text x="200" y="274" textAnchor="middle" className="t-ink t-mono" fontSize="11">200 OK</text>
      <text x="40" y="380" className="t-ink t-mono" fontSize="14">/api/projects</text>
      <text x="40" y="436" className="t-ink" fontSize="60" fontWeight="800" letterSpacing="-3">JSON</text>
    </Board>
  ),

  database: (n) => (
    <Board n={n} label="sql">
      {[0, 1, 2].map((i) => {
        const y = 110 + i * 90;
        return (
          <g key={i}>
            <rect x="90" y={y} width="220" height="70" className={i === 1 ? 'f-acc' : 'f-paper'} stroke="var(--ink)" strokeWidth="3" />
            <ellipse cx="200" cy={y + 70} rx="110" ry="22" className={i === 1 ? 'f-acc' : 'f-paper'} stroke="var(--ink)" strokeWidth="3" />
            <ellipse cx="200" cy={y} rx="110" ry="22" className={i === 1 ? 'f-acc' : 'f-paper'} stroke="var(--ink)" strokeWidth="3" />
            <rect x="92" y={y} width="216" height="68" className={i === 1 ? 'f-acc' : 'f-paper'} />
            <ellipse cx="200" cy={y} rx="110" ry="22" className="s-ink" strokeWidth="3" />
            <rect x="120" y={y + 34} width={60 + i * 30} height="6" className="f-ink" />
          </g>
        );
      })}
      <text x="24" y="436" className="t-ink t-mono" fontSize="16" fontWeight="700">SELECT * FROM work;</text>
    </Board>
  ),

  cloud: (n) => (
    <Board n={n} label="deploy">
      <circle cx="150" cy="200" r="70" className="f-ink" />
      <circle cx="240" cy="170" r="90" className="f-ink" />
      <circle cx="300" cy="225" r="55" className="f-ink" />
      <rect x="80" y="210" width="275" height="70" className="f-ink" />
      <line x1="215" y1="420" x2="215" y2="250" className="s-acc" strokeWidth="14" />
      <polygon points="175,262 215,205 255,262" className="f-acc slide" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={60 + i * 75} y="330" width="56" height="34" className="f-paper" stroke="var(--ink)" strokeWidth="2" />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={74 + i * 75} cy="347" r="4" className={i === 2 ? 'f-acc' : 'f-ink'} />
      ))}
      <text x="24" y="436" className="t-ink" fontSize="40" fontWeight="800" letterSpacing="-2">git push</text>
    </Board>
  ),

  pixel: (n) => (
    <Board n={n} label="grid system">
      {Array.from({ length: 12 }, (_, c) =>
        Array.from({ length: 12 }, (_, r) => {
          const on = (c * 7 + r * 3) % 11 === 0;
          const red = c === 8 && r === 3;
          return (
            <rect
              key={`${c}-${r}`}
              x={32 + c * 28}
              y={72 + r * 28}
              width="24"
              height="24"
              className={red ? 'f-acc pulse' : on ? 'f-ink' : 'f-bg'}
            />
          );
        }),
      )}
      <polygon points="270,170 270,214 281,203 290,224 298,220 289,199 304,199" className="f-ink" stroke="var(--c-white)" strokeWidth="2" />
    </Board>
  ),

  tree: (n) => (
    <Board n={n} label="component tree">
      <g className="s-ink" strokeWidth="3">
        <line x1="200" y1="120" x2="110" y2="220" />
        <line x1="200" y1="120" x2="290" y2="220" />
        <line x1="110" y1="220" x2="70" y2="320" />
        <line x1="110" y1="220" x2="150" y2="320" />
        <line x1="290" y1="220" x2="250" y2="320" />
        <line x1="290" y1="220" x2="330" y2="320" />
      </g>
      <rect x="150" y="96" width="100" height="44" className="f-ink" />
      <text x="200" y="124" textAnchor="middle" className="t-paper t-mono" fontSize="14" fontWeight="700">&lt;App/&gt;</text>
      <rect x="62" y="200" width="96" height="40" className="f-acc" />
      <text x="110" y="226" textAnchor="middle" className="t-ink t-mono" fontSize="12" fontWeight="700">&lt;Nav/&gt;</text>
      <rect x="242" y="200" width="96" height="40" className="f-paper" stroke="var(--ink)" strokeWidth="3" />
      <text x="290" y="226" textAnchor="middle" className="t-ink t-mono" fontSize="12" fontWeight="700">&lt;Main/&gt;</text>
      {[70, 150, 250, 330].map((x, i) => (
        <circle key={x} cx={x} cy="330" r="16" className={i === 2 ? 'f-acc pulse' : 'f-ink'} />
      ))}
      <text x="24" y="436" className="t-ink" fontSize="44" fontWeight="800" letterSpacing="-2">props ↓</text>
    </Board>
  ),

  mobile: (n) => (
    <Board n={n} label="mobile">
      <rect x="120" y="80" width="160" height="320" rx="22" className="f-ink" />
      <rect x="132" y="104" width="136" height="268" className="f-paper" />
      <rect x="180" y="88" width="40" height="6" rx="3" className="f-paper" />
      <rect x="144" y="118" width="112" height="70" className="f-acc" />
      <circle cx="200" cy="153" r="18" className="f-paper spin" />
      <rect x="144" y="200" width="80" height="8" className="f-ink" />
      <rect x="144" y="216" width="112" height="6" className="f-ink" opacity="0.4" />
      <rect x="144" y="228" width="96" height="6" className="f-ink" opacity="0.4" />
      <rect x="144" y="250" width="52" height="52" className="f-ink" />
      <rect x="204" y="250" width="52" height="52" className="f-ink" opacity="0.2" />
      <rect x="144" y="316" width="112" height="32" className="f-acc" />
      <text x="200" y="337" textAnchor="middle" className="t-ink t-mono" fontSize="11" fontWeight="700">TAP</text>
      <text x="24" y="440" className="t-ink" fontSize="36" fontWeight="800" letterSpacing="-1.5">iOS + Android</text>
    </Board>
  ),

  keyboard: (n) => (
    <Board n={n} label="input">
      {['Q', 'W', 'E', 'R', 'T', 'A', 'S', 'D', 'F', 'G', 'Z', 'X', 'C', 'V', 'B'].map((k, i) => {
        const col = i % 5;
        const row = Math.floor(i / 5);
        return (
          <g key={k}>
            <rect x={40 + col * 66 + row * 14} y={90 + row * 66} width="56" height="56" className="f-paper" stroke="var(--ink)" strokeWidth="2.5" />
            <text x={68 + col * 66 + row * 14} y={125 + row * 66} textAnchor="middle" className="t-ink t-mono" fontSize="16" fontWeight="700">{k}</text>
          </g>
        );
      })}
      <rect x="40" y="300" width="122" height="56" className="f-ink" />
      <text x="101" y="336" textAnchor="middle" className="t-paper" fontSize="24" fontWeight="800">⌘</text>
      <rect x="172" y="300" width="188" height="56" className="f-acc pulse" />
      <text x="266" y="336" textAnchor="middle" className="t-ink" fontSize="24" fontWeight="800">↵ enter</text>
      <text x="24" y="436" className="t-ink" fontSize="46" fontWeight="800" letterSpacing="-2">ship it.</text>
    </Board>
  ),

  pipeline: (n) => (
    <Board n={n} label="ci / cd">
      <line x1="70" y1="120" x2="70" y2="380" className="s-ink" strokeWidth="4" />
      <line x1="70" y1="120" x2="70" y2="380" className="s-acc flow" strokeWidth="4" />
      {['install', 'lint', 'test', 'build', 'deploy'].map((s, i) => {
        const y = 120 + i * 65;
        const done = i < 3;
        return (
          <g key={s}>
            <circle cx="70" cy={y} r="18" className={done ? 'f-ink' : i === 3 ? 'f-acc pulse' : 'f-paper'} stroke="var(--ink)" strokeWidth="3" />
            {done && <polyline points={`61,${y} 68,${y + 7} 80,${y - 7}`} className="s-paper" strokeWidth="3.5" />}
            <text x="108" y={y + 6} className="t-ink t-mono" fontSize="18" fontWeight={i === 3 ? 700 : 400}>{s}</text>
            <rect x="250" y={y - 6} width={done ? 110 : i === 3 ? 60 : 0} height="12" className={i === 3 ? 'f-acc' : 'f-ink'} />
          </g>
        );
      })}
      <text x="24" y="440" className="t-ink" fontSize="44" fontWeight="800" letterSpacing="-2">all green.</text>
    </Board>
  ),

  debug: (n) => (
    <Board n={n} label="debugger" dark>
      <g className="s-paper" strokeWidth="5">
        {[-1, 1].map((d) =>
          [0, 1, 2].map((i) => (
            <line key={`${d}${i}`} x1={200 + d * 40} y1={210 + i * 40} x2={200 + d * 110} y2={190 + i * 55} />
          )),
        )}
        <line x1="185" y1="140" x2="160" y2="96" />
        <line x1="215" y1="140" x2="240" y2="96" />
      </g>
      <ellipse cx="200" cy="260" rx="60" ry="90" className="f-acc" />
      <circle cx="200" cy="160" r="38" className="f-paper" />
      <line x1="200" y1="190" x2="200" y2="345" className="s-ink" strokeWidth="4" />
      <circle cx="320" cy="110" r="22" className="f-acc blink" />
      <text x="24" y="430" className="t-paper t-mono" fontSize="16">breakpoint hit · line 42</text>
    </Board>
  ),

  binary: (n) => (
    <Board n={n} label="base 2">
      {Array.from({ length: 8 }, (_, r) => (
        <text key={r} x="24" y={110 + r * 40} className={r === 3 ? 't-acc t-mono' : 't-ink t-mono'} fontSize="30" fontWeight={r === 3 ? 700 : 400} letterSpacing="7" opacity={r === 3 ? 1 : 0.18 + (r % 3) * 0.12}>
          {Array.from({ length: 12 }, (_, c) => ((r * 5 + c * 3 + r * c) % 3 === 0 ? '1' : '0')).join('')}
        </text>
      ))}
      <text x="24" y="440" className="t-ink" fontSize="110" fontWeight="800" letterSpacing="-6">01</text>
      <rect x="250" y="365" width="126" height="76" className="f-ink" />
    </Board>
  ),

  circuit: (n) => (
    <Board n={n} label="hardware">
      <rect x="150" y="190" width="100" height="100" className="f-ink" />
      <rect x="172" y="212" width="56" height="56" className="f-acc" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} className="s-ink" strokeWidth="3">
          <polyline points={`${165 + i * 23},190 ${165 + i * 23},${150 - i * 12} ${60 + i * 20},${150 - i * 12} ${60 + i * 20},90`} />
          <polyline points={`${165 + i * 23},290 ${165 + i * 23},${330 + i * 12} ${340 - i * 20},${330 + i * 12} ${340 - i * 20},400`} />
        </g>
      ))}
      <polyline points="250,215 330,215 330,110" className="s-acc flow" strokeWidth="4" />
      <polyline points="150,265 70,265 70,400" className="s-acc flow" strokeWidth="4" />
      {[[60, 90], [80, 90], [100, 90], [120, 90], [330, 110], [70, 400], [340, 400], [320, 400]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="7" className="f-paper" stroke="var(--ink)" strokeWidth="3" />
      ))}
      <text x="24" y="440" className="t-ink" fontSize="44" fontWeight="800" letterSpacing="-2">IoT / LAN</text>
    </Board>
  ),

  coffee: (n) => (
    <Board n={n} label="fuel">
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${160 + i * 40} 170 q 18 -30 0 -55 q -18 -25 0 -50`} className="s-ink slide" strokeWidth="4" opacity="0.6" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
      <path d="M110 190 H 290 L 272 360 H 128 Z" className="f-acc" />
      <path d="M290 220 q 55 0 50 50 q -5 45 -60 40" className="s-ink" strokeWidth="14" />
      <rect x="96" y="360" width="208" height="16" className="f-ink" />
      <text x="200" y="290" textAnchor="middle" className="t-ink t-mono" fontSize="20" fontWeight="700">{'{ ; }'}</text>
      <text x="24" y="440" className="t-ink t-mono" fontSize="16" fontWeight="700">while (alive) code();</text>
    </Board>
  ),
};

const TECH_ART: [RegExp, ArtName][] = [
  [/react native|flutter|swift|kotlin|mobile|ios|android/i, 'mobile'],
  [/sql|mongo|redis|postgres|database|prisma/i, 'database'],
  [/aws|amplify|cloud|gcp|azure|vercel|docker|kubernetes/i, 'cloud'],
  [/python|ai|ml|opencv|tensorflow|face/i, 'binary'],
  [/fastapi|django|nest|express|node|api|graphql/i, 'api'],
  [/react|next|vue|vite|svelte|angular/i, 'tree'],
  [/iot|arduino|raspberry|esp|network/i, 'circuit'],
  [/linux|bash|shell/i, 'terminal'],
];

/** a poster that fits a project's tech, used when the project has no screenshot */
export function artForTech(tech: string[], index = 0): ArtName {
  for (const [re, name] of TECH_ART) if (tech.some((t) => re.test(t))) return name;
  return (['braces', 'stack', 'pixel', 'pipeline', 'git'] as ArtName[])[index % 5];
}

/** one dev poster. `n` is the index printed in its corner. */
export default function DevArt({
  name,
  n = ART_NAMES.indexOf(name) + 1,
  className = '',
  title,
  fill = false,
}: {
  name: ArtName;
  n?: number;
  className?: string;
  title?: string;
  /** cover the box (cropping the poster) instead of keeping the whole poster */
  fill?: boolean;
}) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`art block w-full ${fill ? 'h-full' : 'h-auto'} ${className}`}
      role="img"
      aria-label={title ?? ART_CAPTIONS[name][1]}
      preserveAspectRatio={fill ? 'xMidYMid slice' : 'xMidYMid meet'}
    >
      {posters[name](n)}
    </svg>
  );
}
