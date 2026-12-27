// Product drawings: everything is seen from above on a white enamel plate with a blue rim.
const C = {
  rim: '#1b3fab', enamel: '#ffffff', shade: '#e3e8f3',
  bake: '#a85a16', crust: '#e39a2d', light: '#f7cd74', dough: '#fbe6b4',
  meat: '#6e3420', green: '#4d7a35', red: '#c4321d', cream: '#fff3cf', dark: '#3a1d12',
};

const round = (n) => Math.round(n * 10) / 10;

/** Repeatable scatter, so a drawing looks the same on every render. */
function scatter(count, radius, seed) {
  let s = seed;
  const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  return Array.from({ length: count }, () => {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * radius;
    return { x: round(100 + Math.cos(a) * r), y: round(100 + Math.sin(a) * r), t: round(next() * 180), k: next() };
  });
}

const seeds = (count, radius, seed, fill) => scatter(count, radius, seed)
  .map((p) => `<ellipse cx="${p.x}" cy="${p.y}" rx="2.2" ry="1.1" fill="${fill}" transform="rotate(${p.t} ${p.x} ${p.y})"/>`).join('');

const blisters = (count, radius, seed) => scatter(count, radius, seed)
  .map((p) => `<ellipse cx="${p.x}" cy="${p.y}" rx="${round(2 + p.k * 5)}" ry="${round(1.5 + p.k * 3)}" fill="${C.bake}" opacity=".45" transform="rotate(${p.t} ${p.x} ${p.y})"/>`).join('');

const STEPS_PER_TURN = 72;

function spiralPath(turns, inner, outer) {
  const steps = turns * STEPS_PER_TURN;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / STEPS_PER_TURN) * Math.PI * 2;
    const r = inner + ((outer - inner) * i) / steps;
    return `${i ? 'L' : 'M'}${round(100 + Math.cos(a) * r)} ${round(100 + Math.sin(a) * r)}`;
  }).join('');
}

export function spiral({ turns = 4, outer = 70, filling = null } = {}) {
  const gap = (outer - 2) / turns;
  const d = spiralPath(turns, 2, outer);
  const stroke = (color, width, extra = '') =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${round(width)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  return stroke(C.bake, gap + 2)
    + stroke(C.crust, gap * 0.8)
    + stroke(C.light, gap * 0.34, 'stroke-dasharray="26 9 11 14"')
    + stroke(C.bake, gap * 0.13, 'stroke-dasharray="5 31 9 22" opacity=".55"')
    + (filling ? scatter(16, outer - 6, 91).map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${round(1.8 + p.k * 2)}" fill="${filling}"/>`).join('') : '');
}

function wedge(filling) {
  // One quarter of a round burek: crisp top, layered cut edges.
  return `<g transform="translate(-4 2)">
    <path d="M58 142 L58 46 A96 96 0 0 1 154 142 Z" fill="${C.bake}"/>
    <path d="M58 170 L58 142 L154 142 L154 170 Q106 176 58 170Z" fill="${C.dough}" stroke="${C.bake}" stroke-width="2"/>
    <path d="M60 155 q12 -5 23 0 t23 0 t23 0 t23 0" fill="none" stroke="${filling}" stroke-width="12"/>
    <path d="M60 166 H152" stroke="${C.crust}" stroke-width="2.500"/>
    <path d="M62 138 L62 52 A86 86 0 0 1 148 138 Z" fill="${C.crust}"/>
    <path d="M70 70 Q104 78 124 118 M70 92 Q96 96 108 128 M84 62 Q118 74 136 112 M70 114 Q84 116 90 132" fill="none" stroke="${C.light}" stroke-width="6" stroke-linecap="round"/>
    <path d="M78 82 Q86 84 92 90 M112 104 Q118 112 121 120 M74 122 l6 3 M104 74 l9 6" fill="none" stroke="${C.bake}" stroke-width="4" stroke-linecap="round" opacity=".55"/>
  </g>`;
}

const roll = (y, x) => `<g transform="translate(${x} ${y})">
  <rect x="42" y="0" width="112" height="25" rx="12.500" fill="${C.bake}"/>
  <rect x="44" y="2" width="108" height="19" rx="9.500" fill="${C.crust}"/>
  <path d="M56 7 H88 M98 7 H132 M64 14 H78" stroke="${C.light}" stroke-width="4" stroke-linecap="round"/>
  <path d="M104 15 H122 M136 13 H141" stroke="${C.bake}" stroke-width="3" stroke-linecap="round" opacity=".55"/></g>`;

const flatbread = (r) => `<circle cx="100" cy="100" r="${r}" fill="${C.bake}"/><circle cx="100" cy="99" r="${r - 3}" fill="${C.crust}"/>
  <circle cx="100" cy="98" r="${r - 13}" fill="${C.light}"/>`;

const cevap = (x, y, t) => `<g transform="rotate(${t} ${x} ${y})"><rect x="${x - 22}" y="${y - 7}" width="44" height="14" rx="7" fill="${C.dark}"/>
  <rect x="${x - 21}" y="${y - 6.5}" width="42" height="11" rx="5.500" fill="#8a4527"/><path d="M${x - 10} ${y - 6}v10M${x} ${y - 6}v10M${x + 10} ${y - 6}v10" stroke="${C.dark}" stroke-width="2.500"/></g>`;

const onion = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#c98bb4" stroke-width="3.500"/><circle cx="${x}" cy="${y}" r="${r - 4}" fill="none" stroke="#f3e2ee" stroke-width="3"/>`;

const cup = (liquid, foam) => `<circle cx="103" cy="105" r="56" fill="${C.shade}"/><circle cx="100" cy="100" r="54" fill="${C.rim}"/>
  <circle cx="100" cy="100" r="49" fill="#fff"/><circle cx="100" cy="100" r="43" fill="${liquid}"/>${foam}`;

const ART = {
  'burek-fleisch': () => wedge(C.meat),
  'burek-kaese': () => wedge('#ffffff'),
  spirale: () => spiral({ turns: 5, outer: 74 }),
  'spirale-spinat': () => spiral({ turns: 3, outer: 64, filling: C.green }),
  rollen: () => roll(52, 0) + roll(82, 4) + roll(112, -2),
  brot: () => `<g transform="rotate(-24 100 100)"><rect x="28" y="62" width="144" height="76" rx="38" fill="${C.bake}"/>
    <rect x="31" y="63" width="138" height="69" rx="34" fill="${C.crust}"/>
    ${[58, 86, 114].map((x) => `<path d="M${x} 118 Q${x + 4} 92 ${x + 24} 76 Q${x + 26} 100 ${x} 118Z" fill="${C.dough}" stroke="${C.bake}" stroke-width="2"/>`).join('')}
    </g>`,
  somun: () => `${flatbread(66)}<path d="M62 72 L128 138 M80 58 L142 120 M54 92 L108 146 M138 72 L72 138 M120 58 L58 120 M146 92 L92 146" stroke="${C.crust}" stroke-width="5" stroke-linecap="round"/>${seeds(34, 46, 77, C.dark)}`,
  kifle: () => `<g transform="translate(0 6)"><path d="M36 128 Q38 46 100 44 Q162 46 164 128 Q150 134 140 122 Q132 92 100 92 Q68 92 60 122 Q50 134 36 128Z" fill="${C.bake}"/>
    <path d="M40 124 Q43 50 100 48 Q157 50 160 124 Q151 128 144 119 Q136 87 100 87 Q64 87 56 119 Q49 128 40 124Z" fill="${C.crust}"/>
    <path d="M82 50 Q74 68 80 89 M118 50 Q126 68 120 89 M56 74 Q58 92 66 102 M144 74 Q142 92 134 102" fill="none" stroke="${C.bake}" stroke-width="3.500" stroke-linecap="round"/>
    ${[[92, 58], [104, 64], [98, 76], [110, 80], [70, 66], [66, 82], [132, 66], [136, 84], [50, 100], [150, 102], [48, 114], [152, 116]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="3.200" ry="1.700" fill="${C.cream}" transform="rotate(${i * 47} ${x} ${y})"/>`).join('')}</g>`,
  cevapi: () => `${flatbread(68)}${cevap(78, 72, -18)}${cevap(124, 78, 14)}${cevap(74, 98, 8)}${cevap(120, 104, -12)}${cevap(88, 126, -6)}${onion(138, 128, 12)}${onion(118, 134, 9)}
    <path d="M52 116 q10 -8 14 4 q-2 12 -12 8z" fill="${C.red}"/>`,
  pljeskavica: () => `${flatbread(70)}<path d="M48 96 Q40 74 62 66 Q74 46 98 54 Q124 44 138 64 Q160 76 150 98 Q158 124 134 134 Q118 152 96 144 Q70 150 60 130 Q40 118 48 96Z" fill="${C.green}"/>
    <circle cx="100" cy="98" r="42" fill="${C.dark}"/><circle cx="100" cy="97" r="40" fill="#8a4527"/>
    <path d="M70 76 L124 130 M84 62 L138 116 M62 96 L102 136" stroke="${C.dark}" stroke-width="6" stroke-linecap="round"/>
    ${onion(120, 78, 13)}${onion(84, 116, 11)}<path d="M92 84 q14 -10 20 4 q2 14 -12 12 q-14 -2 -8 -16z" fill="${C.red}"/>`,
  baklava: () => [[100, 66], [66, 100], [134, 100], [100, 134]].map(([x, y]) => `<path d="M${x} ${y - 32}L${x + 32} ${y}L${x} ${y + 32}L${x - 32} ${y}Z" fill="${C.bake}" stroke="#fff" stroke-width="3"/>
    <path d="M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 21}L${x - 24} ${y}Z" fill="${C.crust}"/><path d="M${x - 15} ${y - 1}L${x} ${y - 16}M${x - 8} ${y + 6}L${x + 8} ${y - 10}" stroke="${C.light}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="${x + 3}" cy="${y + 3}" r="5.500" fill="${C.green}"/><circle cx="${x + 9}" cy="${y - 2}" r="3" fill="#7fa650"/>`).join(''),
  krempita: () => `<g transform="translate(0 2)"><rect x="46" y="52" width="108" height="24" rx="4" fill="${C.bake}"/><rect x="48" y="53" width="104" height="18" rx="3" fill="${C.crust}"/>
    <path d="M56 60 H84 M96 60 H134 M66 67 H112" stroke="${C.light}" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M48 76 H152 V126 H48Z" fill="${C.cream}" stroke="#ecd596" stroke-width="2"/><path d="M48 90 q13 6 26 0 t26 0 t26 0 t26 0" fill="none" stroke="#ecd596" stroke-width="2.500"/>
    <rect x="46" y="126" width="108" height="16" rx="4" fill="${C.bake}"/><rect x="48" y="127" width="104" height="10" rx="3" fill="${C.crust}"/>
    ${[[62, 50], [80, 47], [96, 51], [118, 48], [138, 51]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${C.shade}"/>`).join('')}</g>`,
  joghurt: () => cup('#fbfcff', `<path d="M78 98 Q92 78 112 90 Q126 104 106 114 Q90 118 92 104" fill="none" stroke="${C.shade}" stroke-width="6" stroke-linecap="round"/>`),
  kaffee: () => cup(C.dark, `<path d="M68 92 Q78 68 104 66" fill="none" stroke="#a5683d" stroke-width="5" stroke-linecap="round"/><circle cx="118" cy="118" r="5" fill="#a5683d"/><circle cx="106" cy="126" r="3" fill="#a5683d"/><circle cx="127" cy="107" r="2.500" fill="#a5683d"/>`),
};

export const ART_NAMES = Object.keys(ART);

/** SVG markup for a drawing; purely decorative, the product name stands next to it. */
export function plate(name) {
  const food = (ART[name] ?? ART.somun)();
  return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <circle cx="100" cy="100" r="98" fill="${C.rim}"/><circle cx="100" cy="100" r="92" fill="${C.enamel}"/>
    <circle cx="100" cy="100" r="79" fill="none" stroke="${C.shade}" stroke-width="2.500"/>${food}</svg>`;
}

/** The large tray in the page header. */
export function tray() {
  return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <circle cx="100" cy="100" r="99" fill="#fff"/><circle cx="100" cy="100" r="95" fill="${C.shade}"/><circle cx="100" cy="100" r="93" fill="#fff"/>
    ${spiral({ turns: 7, outer: 82 })}${blisters(26, 80, 4242)}</svg>`;
}
