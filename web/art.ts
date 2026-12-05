// Procedural cartoon art: every card and player gets a deterministic doodle, so the whole game has art on day one.
// Replace any of it by dropping web/art/<card-id>.svg and listing the id in web/art/manifest.json.
import type { Card } from '../engine/types.ts';

const INK = '#1b1230';
const BODY = ['#5fd35a', '#ff7a66', '#b57bff', '#ffcf33', '#4cc3ff', '#ff8fc2', '#ff9f43', '#3ddc97'];

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => n.toFixed(1);
const wrap = (inner: string, vb = '0 0 120 90') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inner}</svg>`;

/** A wobbly blob: a circle whose radius is nudged per angle. Closed smooth path. */
function blob(cx: number, cy: number, rx: number, ry: number, wob: number, r: () => number): string {
  const n = 9, pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 1 + (r() - 0.5) * wob;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const m0 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], m1 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    d += (i === 0 ? `M${f(m0[0])} ${f(m0[1])}` : '') + `Q${f(p1[0])} ${f(p1[1])} ${f(m1[0])} ${f(m1[1])}`;
  }
  return d + 'Z';
}
function eye(x: number, y: number, size: number, r: () => number, dead = false): string {
  if (dead) return `<path d="M${f(x - size * 0.6)} ${f(y - size * 0.6)}l${f(size * 1.2)} ${f(size * 1.2)}m0 ${f(-size * 1.2)}l${f(-size * 1.2)} ${f(size * 1.2)}" stroke-width="3"/>`;
  const px = x + (r() - 0.5) * size * 0.7, py = y + (r() - 0.2) * size * 0.6;
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size)}" fill="#fff"/><circle cx="${f(px)}" cy="${f(py)}" r="${f(size * 0.45)}" fill="${INK}" stroke="none"/>`;
}
function mouth(x: number, y: number, w: number, kind: number, r: () => number): string {
  if (kind === 0) { // toothy grin
    let t = '';
    const n = 4;
    for (let i = 0; i < n; i++) t += `<path d="M${f(x - w / 2 + (i * w) / n + 1)} ${f(y)}l${f(w / n / 2 - 1)} 7l${f(w / n / 2 - 1)} -7z" fill="#fff" stroke-width="1.6"/>`;
    return `<path d="M${f(x - w / 2)} ${f(y)}Q${f(x)} ${f(y + 16)} ${f(x + w / 2)} ${f(y)}Z" fill="#7a1230"/>${t}`;
  }
  if (kind === 1) return `<path d="M${f(x - w / 2)} ${f(y + 3)}q${f(w / 6)} -8 ${f(w / 3)} 0t${f(w / 3)} 0t${f(w / 3)} 0" fill="none"/>`; // squiggle
  if (kind === 2) return `<ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="${f(w / 4)}" ry="${f(5 + r() * 3)}" fill="#7a1230"/>`; // shocked O
  return `<path d="M${f(x - w / 2)} ${f(y)}Q${f(x)} ${f(y + 14)} ${f(x + w / 2)} ${f(y)}" fill="none"/>`; // smile
}

function monsterArt(c: Extract<Card, { kind: 'monster' }>): string {
  const h = hash(c.id), r = rng(h);
  const undead = c.tags.includes('undead'), dragon = c.tags.includes('dragon'), gob = c.tags.includes('goblinoid'), bur = c.tags.includes('bureaucrat');
  const col = undead ? '#d9f2e6' : gob ? '#8fe05a' : dragon ? '#ff7a66' : BODY[h % BODY.length];
  const big = 24 + Math.min(c.level, 12) * 1.4;
  let out = '';
  if (dragon) out += `<path d="M18 38q-14 -20 -4 -30q8 14 22 18z" fill="#ffcf33"/><path d="M102 38q14 -20 4 -30q-8 14 -22 18z" fill="#ffcf33"/>`;
  if (gob) out += `<path d="M24 42l-18 -10l16 -2z" fill="${col}"/><path d="M96 42l18 -10l-16 -2z" fill="${col}"/>`;
  const cx = 60, cy = undead ? 40 : 46;
  out += `<ellipse cx="60" cy="84" rx="${f(big * 0.9)}" ry="4" fill="${INK}" opacity=".18" stroke="none"/>`;
  out += `<path d="${blob(cx, cy, big + 12, big + (undead ? 6 : 0), 0.28, r)}" fill="${col}"/>`;
  if (undead) out += `<path d="M${cx - big - 8} ${cy + 18}q6 20 14 4q6 20 14 0q6 20 14 0q6 20 14 0q6 20 14 4q8 -8 4 -22z" fill="${col}"/>`;
  else out += `<path d="M${cx - big * 0.6} ${cy + big * 0.35}q${f(big * 0.6)} ${f(big * 0.6)} ${f(big * 1.2)} 0q${f(-big * 0.6)} ${f(big * 0.25)} ${f(-big * 1.2)} 0z" fill="#ffffff" opacity=".35" stroke="none"/>`;
  if (dragon || r() < 0.3) out += `<path d="M44 14l4 -9l6 8l6 -10l6 10l6 -8l4 9" fill="#ffcf33"/>`;
  const eyes = bur ? 2 : 1 + Math.floor(r() * 3);
  const es = eyes === 1 ? 11 : eyes === 2 ? 8.5 : 6.5;
  for (let i = 0; i < eyes; i++) out += eye(cx + (i - (eyes - 1) / 2) * es * 2.4, cy - 7 + (eyes === 3 && i === 1 ? -5 : 0), es, r, undead && i === 0 && r() < 0.5);
  if (bur) out += `<g fill="none"><circle cx="${cx - es * 1.2}" cy="${cy - 7}" r="${es + 2.5}"/><circle cx="${cx + es * 1.2}" cy="${cy - 7}" r="${es + 2.5}"/><path d="M${cx - 2} ${cy - 7}h4"/></g>`;
  out += mouth(cx, cy + 12, big * 0.9, Math.floor(r() * 4), r);
  if (bur) out += `<path d="M60 ${cy + 26}l-6 8l6 20l6 -20z" fill="#ff3d8b"/>`;
  if (c.tags.includes('beast') && !undead) out += `<path d="M${cx - big - 2} ${cy - 10}l-10 -18l18 8z" fill="${col}"/><path d="M${cx + big + 2} ${cy - 10}l10 -18l-18 8z" fill="${col}"/>`;
  if (c.tags.includes('metal')) out += [[-big * 0.7, -big * 0.4], [big * 0.7, -big * 0.4], [-big * 0.5, big * 0.55], [big * 0.5, big * 0.55]].map(([dx, dy]) => `<circle cx="${f(cx + dx)}" cy="${f(cy + dy)}" r="2.6" fill="#c9d3e6"/>`).join('');
  return wrap(out);
}

function itemArt(c: Extract<Card, { kind: 'item' }>): string {
  const metal = c.tags.includes('metal'), magic = c.tags.includes('magic');
  const main = metal ? '#b9c7e8' : magic ? '#b57bff' : '#e0a458';
  const alt = metal ? '#7f93c4' : magic ? '#ffcf33' : '#9b6a2e';
  const spark = magic ? `<path d="M100 14l3 7l7 3l-7 3l-3 7l-3 -7l-7 -3l7 -3z" fill="#ffcf33"/><path d="M18 62l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" fill="#fff"/>` : '';
  let g = '';
  switch (c.slot) {
    case 'weapon': g = c.hands === 2
      ? `<g transform="rotate(-35 60 45)"><rect x="52" y="2" width="16" height="58" rx="5" fill="${main}"/><rect x="38" y="58" width="44" height="9" rx="4" fill="${alt}"/><rect x="55" y="66" width="10" height="20" rx="4" fill="#9b6a2e"/></g>`
      : `<g transform="rotate(40 60 45)"><rect x="55" y="4" width="10" height="52" rx="5" fill="${main}"/><rect x="43" y="54" width="34" height="8" rx="4" fill="${alt}"/><rect x="56" y="62" width="8" height="18" rx="4" fill="#9b6a2e"/></g>`; break;
    case 'armor': g = `<path d="M30 20l16 -8q14 8 28 0l16 8l12 18l-14 6l-4 -8v42h-48v-42l-4 8l-14 -6z" fill="${main}"/><path d="M46 12q14 10 28 0" fill="none"/><circle cx="60" cy="52" r="6" fill="${alt}"/>`; break;
    case 'head': g = `<path d="M24 60q0 -40 36 -40t36 40z" fill="${main}"/><rect x="18" y="58" width="84" height="10" rx="5" fill="${alt}"/><path d="M60 20v-10" /><circle cx="60" cy="8" r="5" fill="#ff3d8b"/>`; break;
    case 'feet': g = `<path d="M34 12h26v34q0 10 12 14l22 8q8 4 4 12h-66z" fill="${main}"/><rect x="34" y="12" width="26" height="9" fill="${alt}"/><path d="M34 76h66" />`; break;
    default: g = `<circle cx="60" cy="52" r="26" fill="none" stroke-width="9"/><circle cx="60" cy="52" r="26" fill="none" stroke="${alt}" stroke-width="4"/><path d="M60 26l-10 -12l10 -6l10 6z" fill="#ff3d8b"/>`;
  }
  return wrap(spark + g);
}

function curseArt(c: Extract<Card, { kind: 'curse' }>): string {
  const r = rng(hash(c.id));
  let sw = '';
  for (let i = 0; i < 3; i++) sw += `<path d="M${14 + i * 38} 82q10 -${14 + r() * 8} 0 -28q-10 -14 0 -28" fill="none" stroke="#b57bff" stroke-width="4" opacity=".75"/>`;
  return wrap(`${sw}<path d="M60 8q-30 0 -30 30q0 14 10 20v14h40v-14q10 -6 10 -20q0 -30 -30 -30z" fill="#fff6dc"/><circle cx="48" cy="38" r="8" fill="${INK}"/><circle cx="72" cy="38" r="8" fill="${INK}"/><path d="M60 46l-4 8h8z" fill="${INK}"/><path d="M48 62v10M60 62v10M72 62v10" />`);
}

function actionArt(c: Extract<Card, { kind: 'action' }>): string {
  const word = c.effect.type === 'combat' ? (c.effect.side === 'hero' ? 'POW' : 'BOO') : c.effect.type === 'flee' ? (c.effect.n > 0 ? 'ZIP' : 'OOPS') : c.effect.type === 'steal' ? 'SNAG' : c.effect.type === 'level' ? 'DING' : 'AAH';
  const col = c.effect.type === 'combat' && c.effect.side === 'monster' ? '#ff7a66' : c.effect.type === 'flee' && c.effect.n < 0 ? '#ff7a66' : '#ffcf33';
  let star = '';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? 26 : 42; star += `${i ? 'L' : 'M'}${f(60 + Math.cos(a) * rr * 1.3)} ${f(45 + Math.sin(a) * rr)}`; }
  return wrap(`<path d="${star}Z" fill="${col}"/><text x="60" y="54" text-anchor="middle" font-size="22" font-weight="900" fill="${INK}" stroke="#fff" stroke-width="4" paint-order="stroke" font-family="Impact, 'Arial Black', sans-serif" transform="rotate(-6 60 45)">${word}</text>`);
}

function badgeArt(c: Extract<Card, { kind: 'race' | 'class' }>): string {
  const h = hash(c.id), r = rng(h);
  const col = BODY[h % BODY.length];
  const face = `<circle cx="60" cy="50" r="30" fill="${col}"/>${eye(50, 46, 6, r)}${eye(70, 46, 6, r)}${mouth(60, 58, 22, 3, r)}`;
  if (c.kind === 'class') return wrap(`${face}<path d="M30 30l30 -26l30 26z" fill="#b57bff"/><rect x="26" y="28" width="68" height="8" rx="4" fill="#ffcf33"/>`);
  return wrap(`${face}<path d="M30 42l-14 -16l20 6z" fill="${col}"/><path d="M90 42l14 -16l-20 6z" fill="${col}"/>`);
}

function eventArt(c: Extract<Card, { kind: 'event' }>): string {
  const r = rng(hash(c.id));
  let bolt = '';
  for (let i = 0; i < 12; i++) bolt += `<circle cx="${f(10 + r() * 100)}" cy="${f(8 + r() * 74)}" r="${f(1.5 + r() * 2.5)}" fill="#fff" stroke="none"/>`;
  return wrap(`${bolt}<path d="M70 4L36 50h22l-10 36l42 -50H66z" fill="#ffcf33"/>`);
}

export function cardArt(c: Card): string {
  switch (c.kind) {
    case 'event': return eventArt(c);
    case 'monster': return monsterArt(c);
    case 'item': return itemArt(c);
    case 'curse': return curseArt(c);
    case 'action': return actionArt(c);
    case 'race': case 'class': return badgeArt(c);
    default: return wrap(`<circle cx="60" cy="45" r="30" fill="#ffcf33"/><text x="60" y="56" text-anchor="middle" font-size="30" font-weight="900" fill="${INK}" stroke="none">$</text>`);
  }
}

/** A round little face for a player seat, deterministic from the name. */
export function avatar(name: string): string {
  const h = hash(name), r = rng(h);
  const col = BODY[h % BODY.length];
  return wrap(`<path d="${blob(60, 48, 40, 38, 0.2, r)}" fill="${col}"/>${eye(46, 42, 9, r)}${eye(74, 42, 9, r)}${mouth(60, 62, 36, h % 4, r)}`, '0 0 120 100');
}
