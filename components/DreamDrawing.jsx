// Схематичний вид авто збоку: власний SVG, без фото й чужої графіки. Передок праворуч.
// Центри коліс однакові для всіх кузовів, тому колеса «не стрибають» під час перемикання.
import { useId } from 'react';
import s from './DreamCar.module.css';

const SILL = 'H68 A28 28 0 0 1 124 126 H278 A28 28 0 0 1 334 126';

// body — контур, glass — вікна, lines — двері, head / tail — фари, mirror — дзеркало [x, y], clad — чорний обвіс
const SHAPES = {
  'Седан': {
    body: `M26 126 ${SILL} H366 C376 126 382 118 382 108 C382 96 374 90 362 88 L292 78 L240 46 C230 40 212 37 190 37 L160 37 C138 39 122 48 106 60 L84 76 L40 82 C26 84 20 92 20 104 V116 C20 122 22 126 26 126 Z`,
    glass: ['M112 74 C126 58 142 45 162 44 H190 C210 44 224 46 232 50 L274 77 Z'],
    lines: 'M190 44 V121 M128 78 C126 92 126 108 130 118 M272 78 C278 94 278 108 274 119',
    head: 'M366 91 C374 93 380 97 381 104 L364 100 Z', tail: 'M22 94 L38 90 V100 L21 103 Z', mirror: [262, 74], handles: [[160, 90], [232, 90]],
  },
  'Кросовер / позашляховик': {
    body: `M42 126 ${SILL} H360 C372 126 378 118 378 106 L376 90 C374 82 366 78 354 76 L296 68 L248 27 C238 20 224 17 204 17 H118 C100 17 88 21 80 30 L56 68 C46 74 40 84 40 96 V116 C40 122 40 126 42 126 Z`,
    glass: ['M70 66 L91 34 C96 27 105 25 118 25 H202 C220 25 232 27 240 32 L282 66 Z'],
    lines: 'M188 25 V121 M134 25 L129 66 M130 74 C127 92 127 108 132 118 M278 70 C285 90 285 108 278 119',
    head: 'M362 79 C370 81 375 85 376 92 L360 88 Z', tail: 'M44 76 L55 64 L57 88 L42 92 Z', mirror: [268, 65], handles: [[156, 80], [234, 80]], clad: true,
  },
  'Хетчбек': { // короткий, задні двері круто скошені
    body: `M64 126 ${SILL} H356 C366 126 372 118 372 108 C372 96 364 90 352 88 L292 78 L238 40 C228 34 214 32 192 32 H150 C138 32 130 35 122 41 L72 78 C62 85 58 92 58 102 V117 C58 123 60 126 64 126 Z`,
    glass: ['M94 73 L126 47 C132 42 140 39 150 39 H192 C212 39 224 41 232 46 L276 76 Z'],
    solid: 'M148 32 L117 36 L119 42 L123 40 C130 35 138 32 148 32 Z', // спойлер
    lines: 'M182 39 V121 M132 80 C128 94 128 108 132 118 M272 79 C278 94 278 108 274 119',
    head: 'M356 91 C364 93 370 97 371 104 L354 100 Z', tail: 'M61 89 L76 80 L77 92 L59 99 Z', mirror: [262, 74], handles: [[150, 89], [232, 89]],
  },
  'Універсал': { // довгий, зад майже прямовисний, на даху рейлінги
    body: `M24 126 ${SILL} H366 C376 126 382 118 382 108 C382 96 374 90 362 88 L292 78 L242 43 C232 36 216 33 196 33 H44 C34 33 29 37 28 46 L21 82 C19 90 18 96 18 104 V116 C18 122 20 126 24 126 Z`,
    glass: ['M36 74 L40 47 C41 42 44 40 50 40 H96 V74 Z', 'M104 40 H184 V75 H104 Z', 'M192 40 H196 C214 40 226 42 234 47 L276 76 L192 75 Z'],
    rails: 'M54 26 H204 M66 26 V33 M192 26 V33',
    lines: 'M188 40 V121 M128 80 C126 94 126 108 130 118 M272 79 C278 94 278 108 274 119',
    head: 'M366 91 C374 93 380 97 381 104 L364 100 Z', tail: 'M27 60 L34 58 L32 86 L22 88 Z', mirror: [262, 74], handles: [[140, 89], [232, 89]],
  },
  'Купе': {
    body: `M26 126 ${SILL} H366 C376 126 384 120 384 112 C384 102 376 97 362 95 L284 84 L226 56 C212 50 196 48 176 49 C150 51 118 64 86 80 L40 85 C28 88 20 96 20 106 V118 C20 124 22 126 26 126 Z`,
    glass: ['M124 81 C142 67 160 57 180 56 C196 55 208 57 218 61 L264 83 Z'],
    lines: 'M196 56 V82 M150 84 C144 96 146 110 152 119 M264 85 C272 98 272 110 268 120',
    head: 'M366 98 C374 100 381 103 382 109 L364 106 Z', tail: 'M22 98 L42 92 V100 L21 106 Z', mirror: [256, 80], handles: [[170, 94]],
  },
  'Кабріолет': {
    body: `M26 126 ${SILL} H366 C376 126 384 118 384 110 C384 100 376 95 362 93 L282 83 H128 L110 76 L40 82 C28 84 20 92 20 104 V116 C20 122 22 126 26 126 Z`,
    glass: ['M276 80 L246 57 L262 80 Z'],
    solid: 'M284 84 L247 52 C243 50 238 51 236 54 L268 84 Z', // рамка лобового скла
    seats: 'M146 83 V72 C146 66 150 63 155 63 C161 63 164 67 163 73 L162 83 Z M192 83 V72 C192 66 196 63 201 63 C207 63 210 67 209 73 L208 83 Z',
    lines: 'M140 88 C136 100 138 112 144 119 M268 86 C274 98 274 110 270 119',
    head: 'M366 96 C374 98 381 101 382 107 L364 104 Z', tail: 'M22 94 L38 90 V100 L21 103 Z', mirror: [266, 80], handles: [[196, 93]],
  },
  'Мінівен': {
    body: `M26 126 ${SILL} H366 C376 126 382 118 382 108 L380 98 C378 90 370 85 358 83 L322 76 L258 28 C248 21 234 19 214 19 H68 C50 19 40 24 34 38 L22 78 C20 86 20 92 20 100 V116 C20 122 22 126 26 126 Z`,
    glass: ['M34 68 L44 38 C47 30 55 27 68 27 H108 V68 Z', 'M116 27 H186 V70 H116 Z', 'M194 27 H214 C232 27 244 29 252 34 L304 72 L194 70 Z'],
    lines: 'M190 72 V121 M112 72 V100 M272 78 C280 94 280 108 276 119',
    head: 'M364 86 C373 88 379 92 380 100 L362 95 Z', tail: 'M23 76 L32 50 L36 52 L30 92 L22 92 Z', mirror: [282, 72], handles: [[160, 84], [216, 84]],
  },
  'Пікап': {
    body: `M22 126 ${SILL} H368 C378 126 384 118 384 108 L382 86 C380 78 374 75 364 74 L304 68 L272 34 C266 29 256 27 244 27 H188 C178 27 172 32 172 42 L170 74 H22 C18 74 16 76 16 80 V120 C16 124 18 126 22 126 Z`,
    glass: ['M180 66 L181 42 C181 36 184 34 190 34 H220 V66 Z', 'M228 34 H244 C254 34 260 36 264 40 L290 66 H228 Z'],
    lines: 'M170 74 V121 M224 34 V121 M19 84 H168 M294 72 C300 90 300 108 292 119',
    head: 'M368 78 C376 80 381 84 382 91 L366 87 Z', tail: 'M17 82 H24 V100 H17 Z', mirror: [280, 64], handles: [[196, 78], [240, 78]], clad: true,
  },
};

const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn((i * 360) / n));

function Wheel({ cx, cy = 124, type, uid }) {
  const sport = type === 'Спортивні';
  const dark = type === 'Чорні';
  const rim = sport ? 18 : 15.5;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r="23" fill="#17181d" />
      <circle r={rim} fill={dark ? '#0d0e11' : '#3a3e48'} />
      {sport && <path d="M-13 -3 A13.5 13.5 0 0 1 -3 -13" fill="none" stroke="#d0392f" strokeWidth="5" />}
      <g key={type} className={s.spin}>
        {sport
          ? ring(5, (a) => <path key={a} d="M-1 0 L-5.5 -16.5 M1 0 L5.5 -16.5" transform={`rotate(${a})`} stroke="#e4e6eb" strokeWidth="1.9" strokeLinecap="round" />)
          : ring(5, (a) => <path key={a} d="M0 -2 V-14" transform={`rotate(${a})`} stroke={dark ? '#3b3f48' : '#dadde3'} strokeWidth="5" strokeLinecap="round" />)}
        <circle r={rim - 1} fill="none" stroke={dark ? '#4b505b' : `url(#${uid}rim)`} strokeWidth="2.4" />
        <circle r="4.2" fill={dark ? '#6a707c' : sport ? '#b44848' : '#8b909b'} />
      </g>
    </g>
  );
}

/** Колесо крупно — для кнопок вибору дисків. */
export function WheelIcon({ type }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="-24 -24 48 48" className={s.wheelIcon} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f5f7" />
          <stop offset="1" stopColor="#8f95a1" />
        </linearGradient>
      </defs>
      <Wheel cx={0} cy={0} type={type} uid={uid} />
    </svg>
  );
}

/** mini — маленький силует для кнопок вибору кузова. */
export default function DreamDrawing({ body, paint, wheels = 'Сріблясті', interior, label, mini = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sh = SHAPES[body] || SHAPES['Кросовер / позашляховик'];
  if (mini) {
    return (
      <svg viewBox="0 10 400 142" className={s.mini} aria-hidden="true">
        <path d={sh.body} fill="currentColor" />
        {sh.solid && <path d={sh.solid} fill="currentColor" />}
        {sh.rails && <path d={sh.rails} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />}
        {sh.seats && <path d={sh.seats} fill="currentColor" />}
        {sh.glass.map((d) => <path key={d} d={d} fill="#fff" fillOpacity=".85" />)}
        <circle cx="96" cy="124" r="23" fill="currentColor" /><circle cx="96" cy="124" r="10" fill="#fff" />
        <circle cx="306" cy="124" r="23" fill="currentColor" /><circle cx="306" cy="124" r="10" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 8 400 148" className={s.car} role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${uid}shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".38" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".06" />
          <stop offset=".62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".28" />
        </linearGradient>
        <linearGradient id={`${uid}glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8393ab" />
          <stop offset=".5" stopColor="#3b465c" />
          <stop offset="1" stopColor="#222a3a" />
        </linearGradient>
        <linearGradient id={`${uid}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f5f7" />
          <stop offset="1" stopColor="#8f95a1" />
        </linearGradient>
      </defs>
      <ellipse cx="201" cy="147" rx="188" ry="6" fill="#000" opacity=".13" />
      <path d={sh.body} className={s.paint} style={{ fill: paint }} />
      <path d={sh.body} fill={`url(#${uid}shine)`} stroke="#15171d" strokeOpacity=".55" strokeWidth="1.3" strokeLinejoin="round" />
      {sh.solid && <path d={sh.solid} fill="#2b2f3a" />}
      {sh.rails && <path d={sh.rails} fill="none" stroke="#2b2f3a" strokeWidth="4" strokeLinecap="round" />}
      {sh.seats && <path d={sh.seats} className={s.paint} style={{ fill: interior || '#3a3f4b' }} stroke="#15171d" strokeOpacity=".5" />}
      {sh.glass.map((d) => <path key={d} d={d} fill={`url(#${uid}glass)`} stroke="#15171d" strokeOpacity=".65" strokeWidth="1.2" strokeLinejoin="round" />)}
      <path d={sh.lines} fill="none" stroke="#15171d" strokeOpacity=".3" strokeWidth="1.2" strokeLinecap="round" />
      {sh.handles.map(([x, y]) => <rect key={x} x={x} y={y} width="13" height="3.2" rx="1.6" fill="#15171d" opacity=".42" />)}
      {sh.clad && <path d="M30 123 H66 A30 30 0 0 1 126 123 H276 A30 30 0 0 1 336 123 H376" fill="none" stroke="#24262d" strokeWidth="6" strokeLinecap="round" />}
      <path d={sh.head} fill="#fff4c4" stroke="#15171d" strokeOpacity=".45" />
      <path d={sh.tail} fill="#d7433b" stroke="#15171d" strokeOpacity=".45" />
      <path d={`M${sh.mirror[0]} ${sh.mirror[1]} h11 c4 0 5 8 0 8 h-8 z`} className={s.paint} style={{ fill: paint }} stroke="#15171d" strokeOpacity=".55" />
      <Wheel cx={96} type={wheels} uid={uid} />
      <Wheel cx={306} type={wheels} uid={uid} />
    </svg>
  );
}
