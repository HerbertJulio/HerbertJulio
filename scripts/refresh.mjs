// Builds the pictures that change every day: the contribution sky and the two project cards,
// then hands them to page.mjs, which draws the whole README page in English and Portuguese.
// Usage: node scripts/refresh.mjs <out-dir>
// Needs GITHUB_TOKEN (any token that can read public data). PROFILE_LOGIN defaults to HerbertJulio.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { C, SERIF, MONO, esc, r2, polar, svgDocument } from './kit.mjs';
import { drawPage } from './page.mjs';

const outDir = resolve(process.argv[2] ?? 'dist');
const login = process.env.PROFILE_LOGIN || 'HerbertJulio';
const token = process.env.GITHUB_TOKEN;

const fmt = (iso, opts = { month: 'short', day: 'numeric' }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const num = (n) => n.toLocaleString('en-US');
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function calendar() {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel weekday}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-refresh' },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GitHub GraphQL failed: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
  const cal = body.data.user.contributionsCollection.contributionCalendar;
  return { total: cal.totalContributions, weeks: cal.weeks, days: cal.weeks.flatMap((w) => w.contributionDays) };
}

function stats(days) {
  let longest = { len: 0, from: null, to: null };
  let run = 0;
  let start = null;
  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) start = d.date;
      run++;
      if (run > longest.len) longest = { len: run, from: start, to: d.date };
    } else run = 0;
  }
  // Today still counts as open: a streak only breaks once a whole day passes empty.
  let i = days.length - 1;
  if (days[i]?.contributionCount === 0) i--;
  let current = 0;
  while (i >= 0 && days[i].contributionCount > 0) {
    current++;
    i--;
  }
  const busiest = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a), days[0]);
  const perWeekday = Array(7).fill(0);
  for (const d of days) perWeekday[d.weekday] += d.contributionCount;
  const topWeekday = perWeekday.indexOf(Math.max(...perWeekday));
  const active = days.filter((d) => d.contributionCount > 0).length;
  return { longest, current, busiest, topWeekday, active, count: days.length };
}

// A four-point star, the mark used for the busiest days.
const sparkle = (x, y, s) => {
  const k = s * 0.22;
  return `M${r2(x)} ${r2(y - s)}Q${r2(x + k)} ${r2(y - k)} ${r2(x + s)} ${r2(y)}Q${r2(x + k)} ${r2(y + k)} ${r2(x)} ${r2(y + s)}Q${r2(x - k)} ${r2(y + k)} ${r2(x - s)} ${r2(y)}Q${r2(x - k)} ${r2(y - k)} ${r2(x)} ${r2(y - s)}Z`;
};

function sky({ total, days }, updated) {
  const W = 1280;
  const H = 560;
  const DX = 304;
  const DY = 280;
  const R0 = 104;
  const STEP = 19.5;
  const RS = R0 + STEP * 6 + 22; // scale ring
  const s = stats(days);
  const parts = [];
  const N = days.length;
  const WAVE = 5; // seconds for the light to go round the year, once

  // Scale ring: one tick per week, a longer one where a month starts.
  parts.push(`<circle cx="${DX}" cy="${DY}" r="${RS}" fill="none" stroke="${C.bronze}" stroke-width="1.1"/>`);
  parts.push(`<circle cx="${DX}" cy="${DY}" r="${R0 - 16}" fill="none" stroke="${C.bronze}" stroke-opacity=".45" stroke-width=".7"/>`);
  let ticks = '';
  const angleOf = (i) => ((i + 1) / N) * 360;
  days.forEach((d, i) => {
    const day = Number(d.date.slice(8, 10));
    const isMonth = day === 1;
    if (!isMonth && d.weekday !== 0) return;
    const [x1, y1] = polar(DX, DY, RS, angleOf(i));
    const [x2, y2] = polar(DX, DY, RS + (isMonth ? 13 : 5), angleOf(i));
    ticks += `M${x1} ${y1}L${x2} ${y2}`;
    if (isMonth) {
      const [lx, ly] = polar(DX, DY, RS + 26, angleOf(i));
      parts.push(`<text x="${lx}" y="${ly}" class="month">${fmt(d.date, { month: 'short' }).toUpperCase()}</text>`);
    }
  });
  parts.push(`<path d="${ticks}" stroke="${C.bronze}" stroke-opacity=".8" stroke-width=".8"/>`);

  // One mark per day; time runs clockwise, Sunday on the inner ring.
  const marks = [];
  days.forEach((d, i) => {
    const r = R0 + d.weekday * STEP;
    const [x, y] = polar(DX, DY, r, angleOf(i));
    const delay = r2(0.3 + (i / N) * WAVE);
    const anim = `style="animation-delay:${delay}s"`;
    switch (d.contributionLevel) {
      case 'NONE':
        marks.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="${C.faint}"/>`);
        break;
      case 'FIRST_QUARTILE':
        marks.push(`<circle cx="${x}" cy="${y}" r="1.9" fill="${C.sky}" class="p" ${anim}/>`);
        break;
      case 'SECOND_QUARTILE':
        marks.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="${C.silver}" class="p" ${anim}/>`);
        break;
      case 'THIRD_QUARTILE':
        marks.push(`<path d="${sparkle(x, y, 4.6)}" fill="${C.brass}" class="p" ${anim}/>`);
        break;
      default:
        marks.push(`<circle cx="${x}" cy="${y}" r="7" fill="${C.bronze}" fill-opacity=".16"/><path d="${sparkle(x, y, 6.6)}" fill="#FFFFFF" class="p" ${anim}/>`);
    }
  });
  parts.push(`<g>${marks.join('')}</g>`);

  // Today, at twelve o'clock.
  const [tx, ty] = polar(DX, DY, RS + 6, 360);
  parts.push(`<path d="M${tx} ${ty}l-5 -9h10z" fill="${C.brass}" class="today"/>`);

  // Centre.
  parts.push(`<text x="${DX}" y="${DY + 8}" class="total">${num(total)}</text>`);
  parts.push(`<text x="${DX}" y="${DY + 36}" class="cap">CONTRIBUTIONS</text>`);

  // Readings.
  const X = 640;
  parts.push(`<text x="${X}" y="104" class="title">The last twelve months</text>`);
  parts.push(`<text x="${X}" y="142" class="note">Each point is a day of work on GitHub.</text>`);
  parts.push(`<text x="${X}" y="166" class="note">Rings are weekdays, Sunday inside.</text>`);
  parts.push(`<text x="${X}" y="190" class="note">Brighter means busier.</text>`);
  const cell = (x, y, label, value, sub) => {
    parts.push(`<text x="${x}" y="${y}" class="label">${esc(label)}</text>`);
    parts.push(`<text x="${x}" y="${y + 50}" class="value">${esc(value)}</text>`);
    if (sub) parts.push(`<text x="${x}" y="${y + 76}" class="sub">${esc(sub)}</text>`);
  };
  const days1 = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const range = (a, b) => (a === b ? fmt(a) : `${fmt(a)} – ${fmt(b)}`);
  cell(X, 246, 'LONGEST STREAK', days1(s.longest.len), s.longest.len ? range(s.longest.from, s.longest.to) : '');
  cell(X + 300, 246, 'CURRENT STREAK', days1(s.current), s.current ? 'and counting' : 'starts with the next commit');
  cell(X, 374, 'BUSIEST DAY', num(s.busiest.contributionCount), fmt(s.busiest.date, { month: 'short', day: 'numeric', year: 'numeric' }));
  cell(X + 300, 374, 'ACTIVE DAYS', `${s.active} of ${s.count}`, `most on ${WEEKDAYS[s.topWeekday]}s`);
  parts.push(`<text x="${X}" y="512" class="stamp">UPDATED ${fmt(updated, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</text>`);

  const css = `
.month{font-family:${MONO};font-size:11px;letter-spacing:1.5px;fill:${C.bronze};text-anchor:middle;dominant-baseline:central}
.total{font-family:${SERIF};font-weight:620;letter-spacing:-.02em;font-size:56px;fill:${C.brass};text-anchor:middle}
.cap{font-family:${MONO};font-weight:500;font-size:10.5px;letter-spacing:3px;fill:${C.mist};text-anchor:middle}
.title{font-family:${SERIF};font-weight:620;letter-spacing:-.02em;font-size:40px;fill:${C.brass}}
.note{font-family:${MONO};font-size:16px;fill:${C.mist}}
.label{font-family:${MONO};font-weight:500;font-size:13px;letter-spacing:3px;fill:${C.bronze}}
.value{font-family:${SERIF};font-weight:620;letter-spacing:-.02em;font-size:42px;fill:${C.silver}}
.sub{font-family:${MONO};font-size:15px;fill:${C.mist}}
.stamp{font-family:${MONO};font-size:12px;letter-spacing:3px;fill:${C.mist};fill-opacity:.55}
.p{opacity:.9;animation:wave 1.1s ease-out both}
.today{animation:blink 1.2s ease-in-out ${WAVE + 0.3}s 3}
@keyframes wave{0%{opacity:.15}30%{opacity:1}100%{opacity:.9}}
@keyframes blink{50%{opacity:.35}}`;

  const body = `<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<radialGradient id="glow" cx="${DX}" cy="${DY}" r="460" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1A1A1E"/><stop offset=".6" stop-color="${C.night}"/><stop offset="1" stop-color="#070708"/></radialGradient></defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="url(#glow)"/>
${parts.join('\n')}
</g>`;

  return svgDocument({
    width: W,
    height: H,
    title: `${num(total)} contributions in the last twelve months`,
    desc: `A round calendar of ${login}'s GitHub contributions, one point per day. Longest streak ${days1(s.longest.len)}, current streak ${days1(s.current)}, busiest day ${num(s.busiest.contributionCount)} contributions on ${fmt(s.busiest.date, { month: 'long', day: 'numeric', year: 'numeric' })}, ${s.active} active days.`,
    css,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* Project cards.                                                       */
/* ------------------------------------------------------------------ */

const PROJECTS = [
  {
    file: 'card-specialist-agent.svg',
    kind: 'APP · WINDOWS, MAC, LINUX',
    name: 'Specialist Agent',
    text: "Your AI's package manager: install, update and switch off the skills, plugins, mods and MCP connectors of Claude Code from one window.",
    npm: 'specialist-agent',
    link: 'specialistagent.com.br',
  },
  {
    file: 'card-specialist-context.svg',
    kind: 'LIBRARY · CLI · MCP',
    name: 'Specialist Context',
    text: "Takes what the task does not use out of your AI's context: measures the token cost, applies profiles and loads skills on demand.",
    npm: 'specialist-context',
    link: 'Howlks/specialist-agent',
  },
];

// The profile views counted by komarev.com. Its badge cannot take the page colors, so the README
// counts each visit with an invisible komarev pixel and shows this number in its own badge.
// Reading the number counts one visit too: one a day, from this job.
async function profileViews() {
  try {
    const res = await fetch(`https://komarev.com/ghpvc/?username=${encodeURIComponent(login)}&style=flat&label=views`);
    if (!res.ok) return null;
    const texts = [...(await res.text()).matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1].trim());
    const count = Number(texts.at(-1)?.replace(/[^\d]/g, ''));
    return Number.isFinite(count) && count > 0 ? count : null;
  } catch {
    return null;
  }
}

async function npmVersion(pkg) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${pkg}/latest`, { headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    return (await res.json()).version ?? null;
  } catch {
    return null;
  }
}

function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > max) {
      lines.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function card(p, version) {
  const W = 640;
  const H = 300;
  const X = 44;
  const per = 2 * (W - 24 + H - 24);
  const parts = [];
  parts.push(`<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="10" fill="none" stroke="${C.bronze}" stroke-opacity=".55" stroke-width="1" class="frame"/>`);
  for (const [x, y] of [[12, 12], [W - 12, 12], [12, H - 12], [W - 12, H - 12]]) {
    parts.push(`<path d="${sparkle(x, y, 5)}" fill="${C.brass}"/>`);
  }
  parts.push(`<text x="${X}" y="66" class="kind">${esc(p.kind)}</text>`);
  parts.push(`<text x="${X}" y="120" class="name">${esc(p.name)}</text>`);
  wrap(p.text, 50).forEach((line, i) => parts.push(`<text x="${X}" y="${162 + i * 27}" class="text">${esc(line)}</text>`));
  const meta = version ? `v${version} on npm · TypeScript · MIT` : 'on npm · TypeScript · MIT';
  parts.push(`<circle cx="${X + 4}" cy="${H - 50}" r="3.5" fill="${C.bronze}" class="live"/>`);
  parts.push(`<text x="${X + 16}" y="${H - 50}" class="meta">${esc(meta)}</text>`);
  parts.push(`<text x="${W - 70}" y="${H - 50}" class="link">${esc(p.link)}</text>`);
  parts.push(`<path d="M${W - 60} ${H - 45}l8 -8m-6 0h6v6" fill="none" stroke="${C.brass}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`);

  const css = `
.kind{font-family:${MONO};font-weight:500;font-size:13px;letter-spacing:3px;fill:${C.bronze}}
.name{font-family:${SERIF};font-weight:620;letter-spacing:-.02em;font-size:46px;fill:${C.brass}}
.text{font-family:${MONO};font-size:17.5px;fill:${C.silver}}
.meta{font-family:${MONO};font-size:14.5px;fill:${C.mist};dominant-baseline:central}
.link{font-family:${MONO};font-size:14.5px;fill:${C.brass};text-anchor:end;dominant-baseline:central}
.frame{stroke-dasharray:${per};animation:frame 2.2s cubic-bezier(.6,.1,.3,1) both}
.live{animation:blink 1.6s ease-in-out 1s 3}
@keyframes frame{from{stroke-dashoffset:${per}}}
@keyframes blink{50%{opacity:.25}}`;

  const body = `<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.night}"/>
${parts.join('\n')}
</g>`;
  return svgDocument({ width: W, height: H, title: p.name, desc: `${p.text} ${meta}. ${p.link}`, css, body });
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const updated = new Date().toISOString().slice(0, 10);
  const cal = await calendar();
  const versions = { agent: await npmVersion('specialist-agent'), context: await npmVersion('specialist-context') };
  const inputs = { 'sky.svg': sky(cal, updated) };
  PROJECTS.forEach((p, i) => { inputs[p.file] = card(p, i === 0 ? versions.agent : versions.context); });
  const repo = (f) => readFileSync(new URL(`../assets/${f}`, import.meta.url), 'utf8');
  inputs['stack.svg'] = repo('stack.svg');
  inputs['stack-pt.svg'] = repo('stack-pt.svg');
  // The plain pictures stay under their old names, for any README that still points at them.
  for (const [file, svg] of Object.entries(inputs)) if (!file.startsWith('stack')) writeFileSync(resolve(outDir, file), svg);
  const views = await profileViews();
  const report = drawPage({ calendar: { totalContributions: cal.total, weeks: cal.weeks }, versions, inputs, views }, outDir);
  console.log(`wrote the page to ${outDir} (${cal.total} contributions)`);
  for (const line of report) console.log(`  ${line}`);
}

await main();
