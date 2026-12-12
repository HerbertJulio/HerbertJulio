// Builds the static pictures of the profile: the astrolabe header and the toolbox.
// Run with `npm run build`. The daily pictures come from refresh.mjs instead.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as icons from 'simple-icons';
import { C, SERIF, MONO, esc, r2, rad, polar, rng, monoWidth, svgDocument } from './kit.mjs';

const out = new URL('../assets/', import.meta.url);
mkdirSync(out, { recursive: true });

/* ------------------------------------------------------------------ */
/* Header: an astrolabe whose plate is drawn for Rio de Janeiro.       */
/* ------------------------------------------------------------------ */

function hero() {
  const W = 1280;
  const H = 480;
  const CX = 1000;
  const CY = 246;
  const R1 = 292; // limb, outer edge
  const R2 = 252; // limb, inner edge
  const RP = 248; // plate edge = outer tropic
  const EPS = 23.44; // obliquity of the ecliptic
  const LAT = 22.9068; // Rio de Janeiro, 22°54′ S

  // Southern astrolabe: the south celestial pole sits at the centre and the
  // sky is projected from the north pole, so the outer tropic is Cancer.
  const REQ = RP / Math.tan(rad((90 + EPS) / 2));
  const RIN = REQ * Math.tan(rad((90 - EPS) / 2));
  const proj = (raHours, dec) => polar(CX, CY, REQ * Math.tan(rad((90 + dec) / 2)), raHours * 15);

  const parts = [];
  const add = (s) => parts.push(s);

  // Night sky.
  const rand = rng(2290);
  const stars = [];
  for (let i = 0; i < 170; i++) {
    const x = r2(rand() * W);
    const y = r2(rand() * H);
    if (Math.hypot(x - CX, y - CY) < R1 + 10) continue;
    if (x > 60 && x < 700 && y > 140 && y < 360 && rand() < 0.75) continue; // keep the text clear
    const r = r2(0.35 + rand() ** 3 * 1.5);
    const o = r2(0.25 + rand() * 0.6);
    const warm = rand() < 0.14;
    const tw = rand() < 0.3;
    const style = tw ? ` class="tw" style="animation-duration:${r2(2.4 + rand() * 2.4)}s;animation-delay:${r2(0.5 + rand() * 4)}s"` : '';
    stars.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${warm ? C.brass : C.silver}" opacity="${o}"${style}/>`);
  }

  add(`<defs>
  <radialGradient id="glow" cx="${CX}" cy="${CY}" r="520" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#12294D"/><stop offset=".55" stop-color="${C.night}"/><stop offset="1" stop-color="#081221"/>
  </radialGradient>
  <linearGradient id="brassText" x1="0" y1="150" x2="0" y2="240" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#F3C994"/><stop offset=".55" stop-color="${C.bronze}"/><stop offset="1" stop-color="#A9662A"/>
  </linearGradient>
  <clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
  <clipPath id="plate"><circle cx="${CX}" cy="${CY}" r="${RP}"/></clipPath>
</defs>`);

  add(`<g clip-path="url(#card)">`);
  add(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`);
  add(`<g>${stars.join('')}</g>`);

  /* Limb: degree scale. */
  const limb = [];
  limb.push(`<circle cx="${CX}" cy="${CY}" r="${(R1 + R2) / 2}" fill="none" stroke="${C.bronze}" stroke-opacity=".07" stroke-width="${R1 - R2}"/>`);
  limb.push(`<circle cx="${CX}" cy="${CY}" r="${R1}" fill="none" stroke="${C.bronze}" stroke-width="1.6"/>`);
  limb.push(`<circle cx="${CX}" cy="${CY}" r="${R1 - 5}" fill="none" stroke="${C.bronze}" stroke-opacity=".5" stroke-width=".6"/>`);
  limb.push(`<circle cx="${CX}" cy="${CY}" r="${R2}" fill="none" stroke="${C.bronze}" stroke-width="1.2"/>`);
  let ticks = '';
  for (let d = 0; d < 360; d++) {
    const len = d % 10 === 0 ? 14 : d % 5 === 0 ? 10 : 5;
    const [x1, y1] = polar(CX, CY, R2, d);
    const [x2, y2] = polar(CX, CY, R2 + len, d);
    ticks += `M${x1} ${y1}L${x2} ${y2}`;
  }
  limb.push(`<path d="${ticks}" stroke="${C.bronze}" stroke-opacity=".75" stroke-width=".7"/>`);
  for (let d = 10; d <= 360; d += 10) {
    const label = d % 90 === 0 ? 90 : d % 90;
    const [x, y] = polar(CX, CY, R2 + 24, d);
    limb.push(`<text x="${x}" y="${y}" transform="rotate(${d} ${x} ${y})" class="limbnum">${label}</text>`);
  }

  /* Plate: tropics, almucantars and azimuths for latitude 22°54′ S. */
  const plate = [];
  const sinL = Math.sin(rad(LAT));
  const cosL = Math.cos(rad(LAT));
  const almu = (a) => {
    const s = sinL + Math.sin(rad(a));
    return { cy: r2(CY - (REQ * cosL) / s), r: r2((REQ * Math.cos(rad(a))) / s) };
  };
  const horizon = almu(0);
  // Below the horizon the plate is a shade darker.
  plate.push(
    `<path d="M${CX - RP} ${CY}a${RP} ${RP} 0 1 0 ${RP * 2} 0a${RP} ${RP} 0 1 0 ${-RP * 2} 0Z M${CX - horizon.r} ${horizon.cy}a${horizon.r} ${horizon.r} 0 1 0 ${horizon.r * 2} 0a${horizon.r} ${horizon.r} 0 1 0 ${-horizon.r * 2} 0Z" fill="#060E1A" fill-opacity=".55" fill-rule="evenodd"/>`,
  );
  for (const r of [RP, REQ, RIN]) {
    plate.push(`<circle cx="${CX}" cy="${CY}" r="${r2(r)}" fill="none" stroke="${C.bronze}" stroke-opacity=".5" stroke-width=".8"/>`);
  }
  plate.push(`<path d="M${CX} ${CY - RP}V${CY + RP}M${CX - RP} ${CY}H${CX + RP}" stroke="${C.bronze}" stroke-opacity=".35" stroke-width=".6"/>`);
  for (let a = 0; a <= 85; a += 5) {
    const { cy, r } = almu(a);
    const major = a % 10 === 0;
    const w = a === 0 ? 1.3 : major ? 0.7 : 0.45;
    const o = a === 0 ? 0.85 : major ? 0.5 : 0.28;
    plate.push(`<circle cx="${CX}" cy="${cy}" r="${r}" fill="none" stroke="${C.bronze}" stroke-opacity="${o}" stroke-width="${w}"/>`);
  }
  const dusk = almu(-18);
  plate.push(`<circle cx="${CX}" cy="${dusk.cy}" r="${dusk.r}" fill="none" stroke="${C.bronze}" stroke-opacity=".35" stroke-width=".6" stroke-dasharray="3 5"/>`);
  // Azimuth circles all pass through the zenith and the nadir.
  const zen = CY - REQ * Math.tan(rad((90 - LAT) / 2));
  const nad = CY + REQ * Math.tan(rad((90 + LAT) / 2));
  const half = (nad - zen) / 2;
  const mid = (nad + zen) / 2;
  const az = [];
  for (let A = 15; A < 180; A += 15) {
    const off = half / Math.tan(rad(A));
    const r = half / Math.sin(rad(A));
    for (const side of [1, -1]) {
      az.push(`<circle cx="${r2(CX + side * off)}" cy="${r2(mid)}" r="${r2(r)}" fill="none"/>`);
    }
  }
  plate.push(
    `<clipPath id="sky"><circle cx="${CX}" cy="${horizon.cy}" r="${horizon.r}"/></clipPath><g clip-path="url(#sky)" stroke="${C.bronze}" stroke-opacity=".22" stroke-width=".5">${az.join('')}</g>`,
  );
  plate.push(`<circle cx="${CX}" cy="${r2(zen)}" r="2.2" fill="${C.bronze}" fill-opacity=".8"/>`);
  // The maker's marks engraved below the horizon.
  plate.push(`<text x="${CX}" y="${CY + 120}" class="engrave big">LAT. 22°54′ S</text>`);
  plate.push(`<text x="${CX}" y="${CY + 140}" class="engrave">RIO DE JANEIRO</text>`);
  plate.push(`<text x="${CX}" y="${CY + 182}" class="fecit">H. Cotta fecit</text>`);

  /* Rete: the star map that turns over the plate. */
  const rete = [];
  const rim = RP - 9;
  rete.push(`<circle cx="${CX}" cy="${CY}" r="${RP - 4.5}" fill="none" stroke="${C.bronze}" stroke-opacity=".16" stroke-width="9"/>`);
  rete.push(`<circle cx="${CX}" cy="${CY}" r="${RP}" fill="none" stroke="${C.bronze}" stroke-width="1.1"/>`);
  rete.push(`<circle cx="${CX}" cy="${CY}" r="${rim}" fill="none" stroke="${C.bronze}" stroke-width="1.1"/>`);

  // Ecliptic: the circle through the two solstices.
  const [sx, sy] = proj(6, EPS);
  const [wx, wy] = proj(18, -EPS);
  const ex = (sx + wx) / 2;
  const ey = (sy + wy) / 2;
  const er = Math.hypot(sx - wx, sy - wy) / 2;
  const band = 13;
  rete.push(`<circle cx="${r2(ex)}" cy="${r2(ey)}" r="${r2(er - band / 2)}" fill="none" stroke="${C.bronze}" stroke-opacity=".14" stroke-width="${band}"/>`);
  rete.push(`<circle cx="${r2(ex)}" cy="${r2(ey)}" r="${r2(er)}" fill="none" stroke="${C.bronze}" stroke-width="1.1"/>`);
  rete.push(`<circle cx="${r2(ex)}" cy="${r2(ey)}" r="${r2(er - band)}" fill="none" stroke="${C.bronze}" stroke-width=".9"/>`);
  let eticks = '';
  for (let lam = 0; lam < 360; lam += 5) {
    const dec = Math.asin(Math.sin(rad(EPS)) * Math.sin(rad(lam))) * (180 / Math.PI);
    const ra = (Math.atan2(Math.cos(rad(EPS)) * Math.sin(rad(lam)), Math.cos(rad(lam))) * 180) / Math.PI / 15;
    const [px, py] = proj((ra + 24) % 24, dec);
    const ux = (ex - px) / er;
    const uy = (ey - py) / er;
    const len = lam % 30 === 0 ? band : 5;
    eticks += `M${px} ${py}L${r2(px + ux * len)} ${r2(py + uy * len)}`;
  }
  rete.push(`<path d="${eticks}" stroke="${C.bronze}" stroke-width=".8"/>`);

  // Solstitial bar and hub.
  const [b1x, b1y] = polar(CX, CY, rim, 90);
  const [b2x, b2y] = polar(CX, CY, rim, 270);
  rete.push(`<path d="M${b1x} ${b1y - 2}L${b2x} ${b2y - 2}M${b1x} ${b1y + 2}L${b2x} ${b2y + 2}" stroke="${C.bronze}" stroke-width=".9"/>`);
  rete.push(`<circle cx="${CX}" cy="${CY}" r="20" fill="${C.night}" fill-opacity=".6" stroke="${C.bronze}" stroke-width="1.1"/>`);

  // Bright stars seen from Rio: right ascension in hours, declination in degrees.
  const brights = [
    ['Sirius', 6.752, -16.716],
    ['Canopus', 6.399, -52.696],
    ['Arcturus', 14.261, 19.182],
    ['Rigel', 5.242, -8.202],
    ['Procyon', 7.655, 5.225],
    ['Achernar', 1.629, -57.237],
    ['Betelgeuse', 5.919, 7.407],
    ['Altair', 19.846, 8.868],
    ['Acrux', 12.443, -63.099],
    ['Aldebaran', 4.599, 16.509],
    ['Antares', 16.49, -26.432],
    ['Spica', 13.42, -11.161],
    ['Fomalhaut', 22.961, -29.622],
    ['Regulus', 10.14, 11.967],
    ['Peacock', 20.427, -56.735],
  ];
  for (const [name, ra, dec] of brights) {
    const [tx, ty] = proj(ra, dec);
    const rr = Math.hypot(tx - CX, ty - CY);
    // Anchor the pointer to the nearest ring of the rete.
    const toEc = Math.hypot(tx - ex, ty - ey);
    const options = [
      { d: rim - rr, ax: CX + ((tx - CX) / rr) * rim, ay: CY + ((ty - CY) / rr) * rim },
      { d: rr - 20, ax: CX + ((tx - CX) / rr) * 20, ay: CY + ((ty - CY) / rr) * 20 },
      { d: Math.abs(toEc - er), ax: ex + ((tx - ex) / toEc) * er, ay: ey + ((ty - ey) / toEc) * er },
      { d: Math.abs(toEc - (er - band)), ax: ex + ((tx - ex) / toEc) * (er - band), ay: ey + ((ty - ey) / toEc) * (er - band) },
    ].filter((o) => o.d > 16);
    options.sort((a, b) => a.d - b.d);
    const { ax, ay, d } = options[0];
    const ux = (ax - tx) / d;
    const uy = (ay - ty) / d;
    const nx = -uy;
    const ny = ux;
    const L = 15;
    const bx = tx + ux * L;
    const by = ty + uy * L;
    const flame = `M${tx} ${ty}C${r2(tx + ux * 5 + nx * 4.5)} ${r2(ty + uy * 5 + ny * 4.5)} ${r2(bx + nx * 2.4)} ${r2(by + ny * 2.4)} ${r2(bx)} ${r2(by)}C${r2(bx - nx * 2.4)} ${r2(by - ny * 2.4)} ${r2(tx + ux * 5 - nx * 4.5)} ${r2(ty + uy * 5 - ny * 4.5)} ${tx} ${ty}Z`;
    const mx = (bx + ax) / 2 + nx * 5;
    const my = (by + ay) / 2 + ny * 5;
    rete.push(`<path d="${flame}" fill="${C.bronze}"/>`);
    if (d > L + 2) rete.push(`<path d="M${r2(bx)} ${r2(by)}Q${r2(mx)} ${r2(my)} ${r2(ax)} ${r2(ay)}" fill="none" stroke="${C.bronze}" stroke-width="1"/>`);
    rete.push(`<circle cx="${tx}" cy="${ty}" r="1.7" fill="${C.brass}"/>`);
    const lx = r2(tx - nx * 9 + ux * 6);
    const ly = r2(ty - ny * 9 + uy * 6);
    rete.push(`<text x="${lx}" y="${ly}" class="star">${esc(name)}</text>`);
  }

  /* Rule: fixed, pointing back at the name. */
  const ang = 252;
  const len = R2 - 4;
  const [p1x, p1y] = polar(CX, CY, len, ang);
  const [p2x, p2y] = polar(CX, CY, len, ang + 180);
  const [q1x, q1y] = polar(CX, CY, 7, ang + 90);
  const [q2x, q2y] = polar(CX, CY, 7, ang - 90);
  const rule = `<path d="M${p1x} ${p1y}L${q1x} ${q1y}L${p2x} ${p2y}L${q2x} ${q2y}Z" fill="${C.night}" fill-opacity=".6" stroke="${C.bronze}" stroke-width=".8"/>
<path d="M${p1x} ${p1y}L${p2x} ${p2y}" stroke="${C.brass}" stroke-opacity=".7" stroke-width=".6"/>
<circle cx="${CX}" cy="${CY}" r="6" fill="${C.night}" stroke="${C.brass}" stroke-width="1.2"/><circle cx="${CX}" cy="${CY}" r="1.6" fill="${C.brass}"/>`;

  add(`<g>${limb.join('')}</g>`);
  add(`<g clip-path="url(#plate)">${plate.join('')}</g>`);
  add(`<g class="rete">${rete.join('')}</g>`);
  add(rule);

  /* Words. */
  const X = 76;
  add(`<text x="${X}" y="226" class="name">Herbert Cotta</text>`);
  add(`<path d="M${X + 2} 258H${X + 92}" class="cut" stroke="${C.bronze}" stroke-width="1.4"/>`);
  add(`<text x="${X}" y="304" class="role">Senior Frontend Engineer</text>`);
  add(`<text x="${X}" y="342" class="stack">React · TypeScript · Vue.js · Micro-frontends</text>`);
  add(`</g>`);

  const css = `
.name{font-family:${SERIF};font-size:108px;fill:url(#brassText);stroke:${C.brass};stroke-width:.7;stroke-dasharray:1400;stroke-dashoffset:0;animation:engrave 3.4s cubic-bezier(.55,.1,.25,1) both}
.role{font-family:${MONO};font-weight:500;font-size:25px;letter-spacing:.5px;fill:${C.silver};animation:rise 1s 1.1s ease-out both}
.stack{font-family:${MONO};font-size:17px;fill:${C.mist};animation:rise 1s 1.4s ease-out both}
.cut{stroke-dasharray:90;animation:cut .9s .8s ease-out both}
.limbnum{font-family:${MONO};font-size:9.5px;fill:${C.bronze};text-anchor:middle;dominant-baseline:central}
.engrave{font-family:${MONO};font-size:9.5px;letter-spacing:3px;fill:${C.bronze};fill-opacity:.8;text-anchor:middle}
.engrave.big{font-weight:500;font-size:11.5px;fill-opacity:1}
.fecit{font-family:${SERIF};font-size:17px;fill:${C.bronze};text-anchor:middle}
.star{font-family:${MONO};font-size:8px;fill:${C.brass};fill-opacity:.85;text-anchor:middle;dominant-baseline:central}
.rete{transform-box:view-box;transform-origin:${CX}px ${CY}px;animation:turn 9s cubic-bezier(.15,.55,.2,1) both}
.tw{animation:twinkle 3s ease-in-out 2}
@keyframes turn{from{transform:rotate(-40deg)}}
@keyframes twinkle{50%{opacity:.08}}
@keyframes engrave{0%{stroke-dashoffset:1400;fill-opacity:0}55%{fill-opacity:0}100%{stroke-dashoffset:0;fill-opacity:1}}
@keyframes cut{from{stroke-dashoffset:90}}
@keyframes rise{from{opacity:0;transform:translateY(6px)}}`;

  return svgDocument({
    width: W,
    height: H,
    title: 'Herbert Cotta, Senior Frontend Engineer',
    desc: 'A bronze astrolabe on a night sky. Its plate is drawn for the latitude of Rio de Janeiro, 22°54′ S, and its star map turns into place. Beside it: Herbert Cotta, Senior Frontend Engineer, React, TypeScript, Vue.js, micro-frontends.',
    css,
    body: parts.join('\n'),
  });
}

/* ------------------------------------------------------------------ */
/* Toolbox: the stack, grouped, in one quiet colour.                   */
/* ------------------------------------------------------------------ */

const GROUPS = [
  ['Languages & styling', [['HTML5', 'html5'], ['CSS', 'css'], ['JavaScript', 'javascript'], ['TypeScript', 'typescript'], ['Sass', 'sass'], ['Tailwind CSS', 'tailwindcss']]],
  ['Frameworks & libraries', [['React', 'react'], ['React Native', 'react'], ['Next.js', 'nextdotjs'], ['Vue.js', 'vuedotjs'], ['Angular', 'angular'], ['TanStack Query', 'reactquery'], ['Storybook', 'storybook'], ['GraphQL', 'graphql']]],
  ['Build & federation', [['Vite', 'vite'], ['Webpack', 'webpack'], ['Module Federation', 'MF']]],
  ['Backend', [['Node.js', 'nodedotjs'], ['Express', 'express'], ['C#', 'C#'], ['ASP.NET', 'dotnet']]],
  ['Databases', [['PostgreSQL', 'postgresql'], ['MySQL', 'mysql'], ['SQL Server', 'SQL'], ['MongoDB', 'mongodb']]],
  ['Testing', [['Vitest', 'vitest'], ['Jest', 'jest'], ['Cypress', 'cypress']]],
  ['DevOps & cloud', [['Docker', 'docker'], ['AWS', 'aws'], ['GitHub Actions', 'githubactions'], ['Jenkins', 'jenkins'], ['SonarQube', 'sonarqubeserver']]],
  ['Observability', [['Grafana', 'grafana'], ['Sentry', 'sentry']]],
];

function iconPath(slug) {
  const key = `si${slug[0].toUpperCase()}${slug.slice(1)}`;
  return icons[key]?.path;
}

function stack() {
  const W = 1280;
  const PAD = 56;
  const ICON = 26;
  const NAME = 17;
  const GAP = 26; // between items
  const GROUP_GAP = 52; // between groups on one row
  const LABEL_H = 22;
  const ITEM_H = 40;
  const ROW_GAP = 34;
  const avail = W - PAD * 2;

  const itemW = (name) => ICON + 10 + monoWidth(name, NAME);
  const groups = GROUPS.map(([label, items]) => {
    const widths = items.map(([n]) => itemW(n));
    const width = widths.reduce((a, b) => a + b, 0) + GAP * (items.length - 1);
    if (width > avail) throw new Error(`Toolbox group "${label}" is ${Math.round(width)}px wide; the row has ${avail}px`);
    return { label, items, widths, width: Math.max(width, monoWidth(label.toUpperCase(), 13, 3)) };
  });

  // Pack groups into rows, left to right.
  const rows = [];
  let row = [];
  let used = 0;
  for (const g of groups) {
    const need = (row.length ? GROUP_GAP : 0) + g.width;
    if (row.length && used + need > avail) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(g);
    used += (row.length > 1 ? GROUP_GAP : 0) + g.width;
  }
  if (row.length) rows.push(row);

  const parts = [];
  let y = 70;
  parts.push(`<text x="${PAD}" y="${y}" class="title">Toolbox</text>`);
  parts.push(`<path d="M${PAD + 1} ${y + 18}H${PAD + 61}" stroke="${C.bronze}" stroke-width="1.2" class="cut"/>`);
  y += 58;
  for (const rw of rows) {
    let x = PAD;
    for (const g of rw) {
      const lw = monoWidth(g.label.toUpperCase(), 13, 3);
      parts.push(`<text x="${x}" y="${y}" class="label">${esc(g.label.toUpperCase())}</text>`);
      if (g.width - lw > 40) parts.push(`<path d="M${r2(x + lw + 14)} ${y - 4}H${r2(x + g.width)}" stroke="${C.faint}" stroke-width="1" pathLength="1" class="line" style="animation-delay:${r2(0.2 + rows.indexOf(rw) * 0.15)}s"/>`);
      let ix = x;
      g.items.forEach(([name, slug], i) => {
        const cy = y + LABEL_H + ITEM_H / 2 - 8;
        const path = iconPath(slug);
        let glyph;
        if (path) {
          const s = ICON / 24;
          glyph = `<path transform="translate(${r2(ix)} ${r2(cy - ICON / 2)}) scale(${r2(s)})" d="${path}" fill="${C.silver}"/>`;
        } else {
          // Brands without a free mark get an engraved monogram.
          glyph = `<circle cx="${r2(ix + ICON / 2)}" cy="${r2(cy)}" r="${ICON / 2 - 0.8}" fill="none" stroke="${C.silver}" stroke-width="1.5"/><text x="${r2(ix + ICON / 2)}" y="${r2(cy)}" class="mono">${esc(slug)}</text>`;
        }
        parts.push(
          `<g>${glyph}<text x="${r2(ix + ICON + 10)}" y="${r2(cy)}" class="nm">${esc(name)}</text></g>`,
        );
        ix += g.widths[i] + GAP;
      });
      x += g.width + GROUP_GAP;
    }
    y += LABEL_H + ITEM_H + ROW_GAP;
  }
  const H = Math.round(y + 4);

  const css = `
.title{font-family:${SERIF};font-size:40px;fill:${C.brass}}
.label{font-family:${MONO};font-weight:500;font-size:13px;letter-spacing:3px;fill:${C.bronze}}
.nm{font-family:${MONO};font-size:${NAME}px;fill:${C.silver};dominant-baseline:central}
.mono{font-family:${MONO};font-weight:500;font-size:9.5px;fill:${C.silver};text-anchor:middle;dominant-baseline:central}
.line{stroke-dasharray:1;animation:line 1.6s cubic-bezier(.6,.1,.3,1) both}
.cut{stroke-dasharray:60;animation:cut .9s .1s ease-out both}
@keyframes line{from{stroke-dashoffset:1}}
@keyframes cut{from{stroke-dashoffset:60}}`;

  const body = `<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.night}"/>
<path d="M0 .5H${W}" stroke="${C.faint}"/>
${parts.join('\n')}
</g>`;

  const list = GROUPS.map(([label, items]) => `${label}: ${items.map(([n]) => n).join(', ')}`).join('. ');
  return svgDocument({ width: W, height: H, title: 'Toolbox', desc: `${list}.`, css, body });
}

/* ------------------------------------------------------------------ */
/* Contact buttons: a small engraved mark and a word, with a point of  */
/* light going round the edge like the rete going round the plate.     */
/* ------------------------------------------------------------------ */

// Each mark is drawn in a 20 px box centred on (24, 24).
const MARKS = {
  linkedin: `<rect x="15" y="15" width="18" height="18" rx="3.6" fill="${C.brass}"/>
<circle cx="19.5" cy="19.4" r="1.55" fill="${C.deep}"/><rect x="18.2" y="22" width="2.6" height="7.4" rx=".4" fill="${C.deep}"/>
<path d="M22.7 22h2.5v1.1c.5-.8 1.4-1.3 2.5-1.3 2 0 2.9 1.2 2.9 3.3v4.3H28v-3.9c0-1-.3-1.7-1.3-1.7s-1.5.8-1.5 1.8v3.8h-2.5Z" fill="${C.deep}"/>`,
  email: `<rect x="14.8" y="17.4" width="18.4" height="13.2" rx="2.2" fill="none" stroke="${C.brass}" stroke-width="1.6"/>
<path d="M15.8 18.6 24 24.8l8.2-6.2" fill="none" stroke="${C.brass}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  howlks: `<rect x="15" y="15" width="18" height="18" rx="4.6" fill="none" stroke="${C.brass}" stroke-width="1.4"/>
<path d="M20.4 19.6v8.8M27.6 19.6v8.8M20.4 24h7.2" stroke="${C.brass}" stroke-width="2" stroke-linecap="round"/>`,
  // The Specialist Agent cube, in three bronzes instead of its oranges.
  specialist: `<g transform="translate(24 24.4) scale(.36) translate(-32 -37.9)" stroke-linejoin="round" stroke-width="2.4">
<polygon points="32,13 54,25.7 32,38.4 10,25.7" fill="${C.brass}" stroke="${C.brass}"/>
<polygon points="10,25.7 32,38.4 32,62.8 10,50.1" fill="${C.bronze}" stroke="${C.bronze}"/>
<polygon points="32,38.4 54,25.7 54,50.1 32,62.8" fill="${C.umber}" stroke="${C.umber}"/>
<polygon points="10,31.9 32,44.6 32,48.8 10,36.1" fill="#F6D7AE" stroke="none"/><polygon points="32,44.6 54,31.9 54,36.1 32,48.8" fill="#E2BE92" stroke="none"/>
<polygon points="10,39.3 32,52 32,56.2 10,43.5" fill="#F6D7AE" stroke="none"/><polygon points="32,52 54,39.3 54,43.5 32,56.2" fill="#E2BE92" stroke="none"/></g>`,
};

const LINKS = [
  { file: 'link-linkedin.svg', label: 'LinkedIn', mark: 'linkedin' },
  { file: 'link-email.svg', label: 'Email', mark: 'email' },
  { file: 'link-howlks.svg', label: 'howlks.com', mark: 'howlks' },
  { file: 'link-specialist-agent.svg', label: 'Specialist Agent', mark: 'specialist' },
];

function contact({ label, mark }, index) {
  const H = 48;
  const FONT = 15.5;
  const W = Math.round(50 + monoWidth(label, FONT, 0.6) + 22);
  const edge = `M24 1.5H${W - 24}A22.5 22.5 0 0 1 ${W - 24} 46.5H24A22.5 22.5 0 0 1 24 1.5Z`;
  const body = `<defs><clipPath id="pill"><rect width="${W}" height="${H}" rx="24"/></clipPath></defs>
<g clip-path="url(#pill)"><rect width="${W}" height="${H}" fill="${C.night}"/></g>
<path d="${edge}" fill="none" stroke="${C.bronze}" stroke-opacity=".5" stroke-width="1"/>
<path d="${edge}" fill="none" stroke="${C.brass}" stroke-width="1.6" stroke-linecap="round" pathLength="100" class="orbit" style="animation-delay:${r2(0.6 + index * 0.35)}s"/>
<circle cx="24" cy="24" r="17" fill="${C.deep}" stroke="${C.bronze}" stroke-opacity=".55" stroke-width="1"/>
${MARKS[mark]}
<text x="50" y="24.5" class="label">${esc(label)}</text>`;
  const css = `
.label{font-family:${MONO};font-weight:500;font-size:${FONT}px;letter-spacing:.6px;fill:${C.silver};dominant-baseline:central}
.orbit{stroke-dasharray:7 93;stroke-opacity:0;animation:orbit 2.6s cubic-bezier(.45,.05,.35,1) both}
@keyframes orbit{0%{stroke-dashoffset:100;stroke-opacity:0}12%,80%{stroke-opacity:1}100%{stroke-dashoffset:0;stroke-opacity:0}}`;
  return svgDocument({ width: W, height: H, title: label, desc: label, css, body, fonts: ['mono500'] });
}

writeFileSync(new URL('hero.svg', out), hero());
writeFileSync(new URL('stack.svg', out), stack());
LINKS.forEach((link, i) => writeFileSync(new URL(link.file, out), contact(link, i)));
console.log(`assets/hero.svg, assets/stack.svg and ${LINKS.length} contact buttons written`);
