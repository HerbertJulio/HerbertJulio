// Draws the README as one page, in English and Portuguese: the header, the about card, the
// project cards, the contribution sky and the toolbox. Cursor agents build every picture once;
// a team of named cursors works side by side, each on its own part, and the contribution sky
// keeps a radar sweeping the year. Called by refresh.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const here = (f) => new URL(f, import.meta.url);
const b64 = (f) => readFileSync(here(f)).toString('base64');
const FONTS = `@font-face{font-family:'HK Sans';font-weight:200 900;src:url(data:font/woff2;base64,${b64('./fonts/mona-sans.woff2')}) format('woff2')}
@font-face{font-family:'HK Mono';font-weight:100 900;src:url(data:font/woff2;base64,${b64('./fonts/geist-mono.woff2')}) format('woff2')}`;
const SANS = `'HK Sans','Mona Sans',system-ui,sans-serif`;
const MONO = `'HK Mono','Geist Mono',ui-monospace,monospace`;
const C = {
  bg: '#0B0B0C', panel: '#0F0F11', raised: '#1C1C1F', line: '#2A2A2F', fg: '#F4F4F5',
  muted: '#A1A1A8', subtle: '#6E6E76', copper: '#E8894A', red: '#FF4D55', amber: '#F5B526',
};
const INK = { [C.copper]: '#1C1008', [C.red]: '#1A0203', [C.amber]: '#000000', [C.fg]: '#0B0B0C' };
// The cursors build the page once; only the terminal and the sky radar keep moving.
const ONCE = true;
// Stretches every build timeline below (written in seconds) without changing its keyframes.
const PACE = 1.5;
const r2 = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (t, T) => `${r2(Math.min(100, Math.max(0, (t / T) * 100)))}%`;
const monoW = (s, size) => s.length * size * 0.6;
// Mona Sans widths from a per-character table (no kerning): [[text, size, weight]] -> widths.
const MONA = JSON.parse(readFileSync(here('./mona-widths.json'), 'utf8')).widths;
const mona = (items) => items.map(([text, size, weight]) => {
  const table = MONA[weight] ?? MONA[620];
  return ([...text].reduce((sum, ch) => sum + (table[ch] ?? 55), 0) * size) / 100;
});

/* ---------------- the day's data (set by drawPage) ---------------- */
let cal, days, longest, busiest, bdate, vAgent, vContext, recent, L, INPUT;
const MONTH_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const shortEn = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortPt = (iso) => { const d = new Date(`${iso}T00:00:00Z`); return `${d.getUTCDate()} ${MONTH_PT[d.getUTCMonth()]}`; };
// The last 30 days of the calendar: total, active days, best day and the last three weeks.
function lastDays() {
  const last = days.slice(-30);
  return {
    sum: last.reduce((a, d) => a + d.contributionCount, 0),
    active: last.filter((d) => d.contributionCount > 0).length,
    best: Math.max(...last.map((d) => d.contributionCount)),
    weeks: cal.weeks.slice(-3).map((w) => ({ from: w.contributionDays[0].date, total: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0) })),
    from: last[0].date,
    to: last[last.length - 1].date,
  };
}

/* ---------------- words ---------------- */
const words = () => ({
  en: {
    eyebrow: 'SENIOR FULL-STACK + AI ENGINEER · RIO DE JANEIRO',
    sub: 'Micro-frontends and AI agents, in TypeScript.', subKey: 'AI agents',
    chips: ['Module Federation', 'Edge', 'LLM', 'RAG', 'MCP', '10+ years'],
    blocks: [
      ['analyze github.com/HerbertJulio', [['contributions', `${cal.totalContributions.toLocaleString('en-US')} in the last year`], ['longest streak', `${longest} days`], ['busiest day', `${busiest.contributionCount} on ${bdate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`], ['last 30 days', `${recent.sum.toLocaleString('en-US')} contributions, ${recent.active} active days`]]],
      ['whoami', [['role', 'senior full-stack + AI engineer'], ['city', 'Rio de Janeiro'], ['front-end', 'micro-frontends, edge, metrics'], ['ai', 'LLM agents, RAG, MCP servers'], ['award', 'Engineering Jedi Master, 2024']]],
      ['ls ~/building', [['specialist-agent', vAgent ? `v${vAgent} · AI package manager` : 'AI package manager'], ['specialist-context', vContext ? `v${vContext} · context controller` : 'context controller'], ['howlks.com', 'software and AI studio'], ['status', 'shipping every day']]],
      ['gh achievements', [['pull shark', 'x4 · gold'], ['pair extraordinaire', 'x4 · gold'], ['starstruck', 'a repo people starred'], ['yolo', 'merged without a review'], ['quickdraw', 'closed one in 5 minutes']]],
    ],
    readme: ['# Herbert Cotta', 'Senior full-stack + AI engineer · 10+ years', 'React · TypeScript · Vue · Next.js', 'Module Federation, served from the edge', 'LLM agents, RAG and MCP servers', 'Engineering Jedi Master · Azion 2024'],
    keys: { 1: ['10+ years'], 2: ['React', 'TypeScript', 'Vue', 'Next.js'], 3: ['Module Federation', 'edge'], 4: ['LLM', 'RAG', 'MCP'], 5: ['Engineering Jedi Master'] },
    cards: [
      ['APP · NPM', 'Specialist Agent', ["Your AI's package manager:", 'skills, plugins, mods and', 'MCP connectors in one window.'], vAgent],
      ['LIBRARY · CLI · MCP', 'Specialist Context', ['Takes out of the context', 'what the task does not use.', 'Profiles and token cost.'], vContext],
    ],
    cardKey: 'token cost', onNpm: 'on npm',
    actRight: 'last 12 months',
    legend: [`${cal.totalContributions.toLocaleString('en-US')}`, ' contributions · ', `${longest}`, '-day streak · ', `busiest day ${busiest.contributionCount}`, ` on ${bdate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`],
    decTitle: 'last-30-days.diff', decRight: `${shortEn(recent.from)} – ${shortEn(recent.to)}`, dec: [[recent.sum.toLocaleString('en-US'), 'contributions'], [`${recent.active}/30`, 'active days'], [recent.best.toLocaleString('en-US'), 'best day']], week: (iso) => `week of ${shortEn(iso)}`,
    aria: 'Herbert Cotta, senior full-stack and AI engineer. A team of named cursors builds the header while a terminal agent reads the profile.',
    about: {
      title: 'about.md', eyebrow: 'ABOUT', st: ['10+ years building', 'micro-frontend platforms.'], st2: ['Now AI engineering:', 'agents, RAG and MCP.'],
      award: ['Engineering Jedi Master', ' · Azion Partner Awards 2024'],
      facts: [['role', 'senior full-stack + AI engineer'], ['based in', 'Rio de Janeiro, Brasil'], ['stack', 'React · TypeScript · Vue · Next.js'], ['glue', 'Module Federation'], ['served', 'from the edge'], ['tuned for', 'performance'], ['watched in', 'Grafana · Sentry'], ['ai', 'LLM agents · RAG · MCP · evals'], ['building', 'Specialist Agent · Specialist Context']],
      aria: 'About Herbert Cotta: senior full-stack and AI engineer in Rio de Janeiro, 10+ years on micro-frontend platforms, now building LLM agents, RAG and MCP tools at Howlks.',
    },
  },
  pt: {
    eyebrow: 'ENGENHEIRO FULL-STACK SÊNIOR + IA · RIO DE JANEIRO',
    sub: 'Micro-frontends e agentes de IA em TypeScript.', subKey: 'agentes de IA',
    chips: ['Module Federation', 'Edge', 'LLM', 'RAG', 'MCP', '10+ anos'],
    blocks: [
      ['analyze github.com/HerbertJulio', [['contribuições', `${cal.totalContributions.toLocaleString('pt-BR')} no último ano`], ['maior sequência', `${longest} dias`], ['dia mais forte', `${busiest.contributionCount} em ${bdate.getUTCDate()} de ${MONTH_PT[bdate.getUTCMonth()]}`], ['últimos 30 dias', `${recent.sum.toLocaleString('pt-BR')} contribuições, ${recent.active} dias ativos`]]],
      ['whoami', [['cargo', 'engenheiro full-stack sênior + IA'], ['cidade', 'Rio de Janeiro'], ['front-end', 'micro-frontends, edge, métricas'], ['ia', 'agentes LLM, RAG, servidores MCP'], ['prêmio', 'Engineering Jedi Master, 2024']]],
      ['ls ~/building', [['specialist-agent', vAgent ? `v${vAgent} · pacotes para IA` : 'pacotes para IA'], ['specialist-context', vContext ? `v${vContext} · controle de contexto` : 'controle de contexto'], ['howlks.com', 'estúdio de software e IA'], ['status', 'entregando todo dia']]],
      ['gh achievements', [['pull shark', 'x4 · ouro'], ['pair extraordinaire', 'x4 · ouro'], ['starstruck', 'um repo com estrelas'], ['yolo', 'mesclou sem revisão'], ['quickdraw', 'fechou um em 5 minutos']]],
    ],
    readme: ['# Herbert Cotta', 'Engenheiro full-stack sênior + IA · 10+ anos', 'React · TypeScript · Vue · Next.js', 'Module Federation, servido na edge', 'Agentes LLM, RAG e servidores MCP', 'Engineering Jedi Master · Azion 2024'],
    keys: { 1: ['10+ anos'], 2: ['React', 'TypeScript', 'Vue', 'Next.js'], 3: ['Module Federation', 'edge'], 4: ['LLM', 'RAG', 'MCP'], 5: ['Engineering Jedi Master'] },
    cards: [
      ['APP · NPM', 'Specialist Agent', ['O gerenciador de pacotes', 'da sua IA: skills, plugins,', 'mods e conectores MCP.'], vAgent],
      ['BIBLIOTECA · CLI · MCP', 'Specialist Context', ['Tira do contexto o que', 'a tarefa não usa.', 'Perfis e custo de tokens.'], vContext],
    ],
    cardKey: 'custo de tokens', onNpm: 'no npm',
    actRight: 'últimos 12 meses',
    legend: [`${cal.totalContributions.toLocaleString('pt-BR')}`, ' contribuições · ', `${longest}`, ' dias seguidos · ', `pico: ${busiest.contributionCount}`, ` em ${bdate.getUTCDate()} ${MONTH_PT[bdate.getUTCMonth()]}`],
    decTitle: 'ultimos-30-dias.diff', decRight: `${shortPt(recent.from)} – ${shortPt(recent.to)}`, dec: [[recent.sum.toLocaleString('pt-BR'), 'contribuições'], [`${recent.active}/30`, 'dias ativos'], [recent.best.toLocaleString('pt-BR'), 'melhor dia']], week: (iso) => `semana de ${shortPt(iso)}`,
    aria: 'Herbert Cotta, engenheiro full-stack sênior e de IA. Uma equipe de cursores com nomes monta o cabeçalho enquanto um agente de terminal lê o perfil.',
    about: {
      title: 'sobre.md', eyebrow: 'SOBRE', st: ['10+ anos construindo', 'plataformas micro-frontend.'], st2: ['Agora engenharia de IA:', 'agentes, RAG e MCP.'],
      award: ['Engineering Jedi Master', ' · Azion Partner Awards 2024'],
      facts: [['cargo', 'engenheiro full-stack sênior + IA'], ['mora em', 'Rio de Janeiro, Brasil'], ['stack', 'React · TypeScript · Vue · Next.js'], ['cola', 'Module Federation'], ['servido', 'na edge'], ['afinado', 'para performance'], ['observado', 'Grafana · Sentry'], ['ia', 'agentes LLM · RAG · MCP · evals'], ['construindo', 'Specialist Agent · Specialist Context']],
      aria: 'Sobre Herbert Cotta: engenheiro full-stack sênior e de IA no Rio de Janeiro, 10+ anos em plataformas micro-frontend, hoje construindo agentes LLM, RAG e ferramentas MCP na Howlks.',
    },
  },
});

/* ---------------- animation kit (a fresh one per image) ---------------- */
function kit() {
  const k = { css: '', n: 0 };
  k.uid = (p) => `${p}${++k.n}`;
  // `once`: play the build a single time and keep the last frame (the page then stays still,
  // apart from the terminal and the radar). Reloading the page plays it again.
  k.loop = (T, frames, timing = 'linear', extra = '', once = false) => {
    const name = k.uid('k');
    const all = [...frames];
    if (all[0][0] !== 0) all.unshift([0, all[0][1]]);
    if (all[all.length - 1][0] !== T) all.push([T, all[all.length - 1][1]]);
    k.css += `@keyframes ${name}{${all.map(([t, v]) => `${pct(t, T)}{${v}}`).join('')}}.${name}{${extra}animation:${name} ${once ? r2(T * PACE) : T}s ${timing} ${once ? '1 both' : 'infinite'}}\n`;
    return name;
  };
  k.steps = (T, pairs, extra = '') => {
    const frames = [];
    pairs.forEach(([t, v], i) => { if (i > 0) frames.push([Math.max(0, t - 0.001), pairs[i - 1][1]]); frames.push([t, v]); });
    return k.loop(T, frames, 'linear', extra);
  };
  const at = (x, y) => `transform:translate(${r2(x)}px,${r2(y)}px)`;
  k.cursor = (label, color, T, pts, font = SANS) => {
    // Played once, the cursor drops its trip back to the start and fades out where it ends.
    const p = ONCE ? pts.slice(0, -1) : pts;
    const frames = p.map(([t, x, y]) => [t, `${at(x, y)};opacity:1`]);
    if (ONCE) { const [t, x, y] = p[p.length - 1]; frames.push([Math.min(T, t + 0.7), `${at(x, y)};opacity:0`]); }
    const cls = k.loop(T, frames, 'cubic-bezier(.45,0,.25,1)', '', ONCE);
    const w = Math.round(label.length * 7.4 + 18);
    return `<g class="${cls}"><g transform="scale(1.6) translate(-3 -2.2)"><path d="M3 2.2 16.6 9.4l-5.9 1.7-2.4 5.9z" fill="${color}" stroke="${C.bg}" stroke-width="1.4" stroke-linejoin="round" paint-order="stroke"/></g><rect x="14" y="21" width="${w}" height="21" rx="10.5" fill="${color}"/><text x="${14 + w / 2}" y="31.5" style="font-family:${font};font-weight:600;font-size:12.5px;text-anchor:middle;dominant-baseline:central" fill="${INK[color]}">${esc(label)}</text></g>`;
  };
  k.marquee = (T, x, y, w, h, color, t, dur = 0.9) => {
    const cls = k.loop(T, [[0, 'opacity:0;transform:scale(0,0)'], [t, 'opacity:1;transform:scale(0,0)'], [t + dur, 'opacity:1;transform:scale(1,1)'], [t + dur + 0.5, 'opacity:1;transform:scale(1,1)'], [t + dur + 0.9, 'opacity:0;transform:scale(1,1)']], 'cubic-bezier(.45,0,.25,1)', 'transform-box:fill-box;transform-origin:0 0;', ONCE);
    return `<rect class="${cls}" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="4" fill="${color}" fill-opacity=".09" stroke="${color}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  };
  k.click = (T, x, y, color, t, inf = false) => {
    const cls = k.loop(T, [[0, 'opacity:0;transform:scale(.2)'], [Math.max(0, t - 0.01), 'opacity:0;transform:scale(.2)'], [t, 'opacity:.9;transform:scale(.2)'], [t + 0.55, 'opacity:0;transform:scale(1.7)']], 'ease-out', 'transform-box:fill-box;transform-origin:center;', ONCE && !inf);
    return `<circle class="${cls}" cx="${r2(x)}" cy="${r2(y)}" r="14" fill="none" stroke="${color}" stroke-width="2"/>`;
  };
  // A piece returns as its cursor draws it (looping: it first fades out before the cursor comes).
  k.rebuild = (T, hide, show, from = 'scale(.6)', idle = 'scale(1)', origin = 'center') => k.loop(T, ONCE
    ? [[0, `opacity:0;transform:${from}`], [show, `opacity:0;transform:${from}`], [show + 0.4, `opacity:1;transform:${idle}`]]
    : [[0, `opacity:1;transform:${idle}`], [hide, `opacity:1;transform:${idle}`], [hide + 0.25, `opacity:0;transform:${idle}`],
      [show - 0.01, `opacity:0;transform:${idle}`], [show, `opacity:0;transform:${from}`], [show + 0.4, `opacity:1;transform:${idle}`]],
  'cubic-bezier(.2,.7,.3,1)', `transform-box:fill-box;transform-origin:${origin};`, ONCE);
  k.grow = (T, hide, t, dur) => k.loop(T, ONCE
    ? [[0, 'opacity:0;transform:scale(0,0)'], [t - 0.01, 'opacity:0;transform:scale(0,0)'], [t, 'opacity:1;transform:scale(0,0)'], [t + dur, 'opacity:1;transform:scale(1,1)']]
    : [[0, 'opacity:1;transform:scale(1,1)'], [hide, 'opacity:1;transform:scale(1,1)'], [hide + 0.25, 'opacity:0;transform:scale(1,1)'],
      [t - 0.01, 'opacity:0;transform:scale(0,0)'], [t, 'opacity:1;transform:scale(0,0)'], [t + dur, 'opacity:1;transform:scale(1,1)']],
  'cubic-bezier(.45,0,.25,1)', 'transform-box:fill-box;transform-origin:0 0;', ONCE);
  return k;
}
function panel(x, y, w, h, title, right = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${C.panel}" stroke="${C.line}"/>
<path d="M${x} ${y + 36}H${x + w}" stroke="${C.line}"/>
<circle cx="${x + 22}" cy="${y + 18}" r="4.5" fill="#3A3A40"/><circle cx="${x + 38}" cy="${y + 18}" r="4.5" fill="#3A3A40"/><circle cx="${x + 54}" cy="${y + 18}" r="4.5" fill="#3A3A40"/>
<text x="${x + 76}" y="${y + 18.5}" class="bar">${esc(title)}</text>${right ? `<text x="${x + w - 18}" y="${y + 18.5}" class="bar" text-anchor="end">${esc(right)}</text>` : ''}`;
}
const frameDefs = (id, W, H) => `<clipPath id="${id}-card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<radialGradient id="${id}-light" cx="${W * 0.3}" cy="-80" r="${W * 0.8}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1E1E22"/><stop offset="1" stop-color="${C.bg}"/></radialGradient>
<pattern id="${id}-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#FFFFFF" fill-opacity=".05"/></pattern>`;

/* ---------------- header ---------------- */
function hero(lang) {
  const t = L[lang];
  const k = kit();
  const W = 1280, H = 860, T = 24;
  const layers = { panels: [], text: [], cursors: [] };

  // Who.
  const subSize = Math.min(25, 25 * (556 / mona([[t.sub, 25, 500]])[0]));
  layers.text.push(`<text x="64" y="92" class="eyebrow">${esc(t.eyebrow)}</text>`);
  layers.text.push(`<text x="64" y="176" class="h1 ${k.rebuild(T, 0, 1.3, 'translate(0px,14px)', 'translate(0px,0px)')}">Herbert Cotta.</text>`);
  layers.text.push(`<text x="64" y="222" class="h2 ${k.rebuild(T, 0, 1.8, 'translate(-14px,0px)', 'translate(0px,0px)')}" style="font-size:${r2(subSize)}px">${esc(t.sub)}</text>`);
  let cx = 64;
  const chipPos = [];
  const chipAt = (i) => 2.0 + i * 0.28;
  t.chips.forEach((c, i) => {
    const w = monoW(c, 14) + 28;
    layers.text.push(`<g class="${k.rebuild(T, 3.0, chipAt(i))}"><rect x="${r2(cx)}" y="248" width="${r2(w)}" height="34" rx="17" fill="${C.raised}" stroke="${C.line}"/><text x="${r2(cx + w / 2)}" y="265.5" class="chip">${esc(c)}</text></g>`);
    chipPos.push([r2(cx + w / 2), 265]);
    cx += w + 8;
  });

  // Terminal agent.
  const TX = 64, TY = 316, TW = 596, TH = 296, TT = 32;
  layers.panels.push(panel(TX, TY, TW, TH, 'howlks-agent', 'live'));
  const ctxBar = k.loop(6, [[0, 'transform:scaleX(.25)'], [3, 'transform:scaleX(.7)'], [6, 'transform:scaleX(.25)']], 'ease-in-out', 'transform-box:fill-box;transform-origin:0 50%;');
  layers.panels.push(`<rect x="${TX + TW - 150}" y="${TY + 14}" width="80" height="9" rx="4.5" fill="${C.raised}"/><rect class="${ctxBar}" x="${TX + TW - 150}" y="${TY + 14}" width="80" height="9" rx="4.5" fill="${C.copper}"/>`);
  const S = 15, CW = S * 0.6, B1 = TY + 72, LH = 32;
  t.blocks.forEach(([cmd, rows], bi) => {
    const t0 = bi * 8;
    const vis = k.loop(TT, [[0, 'opacity:0'], [t0, 'opacity:0'], [t0 + 0.01, 'opacity:1'], [t0 + 7.6, 'opacity:1'], [t0 + 7.9, 'opacity:0']]);
    const typeEnd = t0 + 0.4 + cmd.length * 0.05;
    const cmdW = monoW(cmd, S) + 4;
    const cover = k.loop(TT, [[0, 'transform:scaleX(1)'], [t0 + 0.4, 'transform:scaleX(1)'], [typeEnd, 'transform:scaleX(0)'], [t0 + 7.95, 'transform:scaleX(0)'], [t0 + 7.96, 'transform:scaleX(1)']], `steps(${cmd.length})`, 'transform-box:fill-box;transform-origin:100% 50%;');
    const rowsSvg = rows.map(([label, value], i) => {
      const lt = typeEnd + 0.35 + i * 0.45;
      const cls = k.loop(TT, [[0, 'opacity:0'], [lt, 'opacity:0'], [lt + 0.25, 'opacity:1'], [t0 + 7.6, 'opacity:1'], [t0 + 7.9, 'opacity:0']]);
      return `<text y="${B1 + 44 + i * LH}" class="term ${cls}"><tspan x="${TX + 40}" fill="${C.subtle}">${esc(label)}</tspan><tspan x="${TX + 40 + 20 * CW}">${esc(value)}</tspan></text>`;
    });
    layers.panels.push(`<g class="${vis}"><text x="${TX + 24}" y="${B1}" class="term"><tspan fill="${C.copper}">›</tspan><tspan x="${TX + 24 + 2 * CW}">${esc(cmd)}</tspan></text>
<rect class="${cover}" x="${TX + 24 + 2 * CW}" y="${B1 - 16}" width="${r2(cmdW)}" height="22" fill="${C.panel}"/>
${rowsSvg.join('\n')}</g>`);
  });
  const caret = k.steps(1.1, [[0, 'opacity:1'], [0.55, 'opacity:0']]);
  layers.panels.push(`<rect class="${caret}" x="${TX + 24}" y="${TY + TH - 34}" width="9" height="17" fill="${C.copper}" fill-opacity=".85"/>`);

  // README.
  const EX = 700, EY = 56, EW = 516, EH = 332;
  layers.panels.push(panel(EX, EY, EW, EH, 'README.md', 'HerbertJulio'));
  const X0 = 760, ES = 15, ECH = ES * 0.6, EB = EY + 82, ELH = 46;
  const base = (i) => EB + i * ELH;
  const endX = (i) => X0 + t.readme[i].length * ECH;
  const lineAt = (i) => 0.9 + (i - 1) * 0.36;
  t.readme.forEach((ln, i) => {
    const marks = (t.keys[i] || []).map((key) => {
      const x = X0 + ln.indexOf(key) * ECH - 3;
      const r = [r2(x), base(i) - 16, r2(key.length * ECH + 6), 22];
      return `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="22" rx="5" fill="${C.copper}" fill-opacity=".1"/>`;
    }).join('');
    const body = i === 0
      ? `<text x="${X0}" y="${base(i)}" class="code"><tspan fill="${C.copper}">#</tspan> <tspan class="title">Herbert Cotta</tspan></text>`
      : `<text x="${X0}" y="${base(i)}" class="code">${esc(ln)}</text>`;
    const cls = i === 0 ? '' : k.rebuild(T, 0, lineAt(i), 'translate(-10px,0px)', 'translate(0px,0px)', '0 50%');
    layers.panels.push(`<text x="${X0 - 18}" y="${base(i)}" class="ln">${i + 1}</text><g class="${cls}">${marks}${body}</g>`);
  });

  // Project cards.
  const cardX = [700, 964], cardT = [2.6, 3.0];
  t.cards.forEach(([kind, name, desc, v], ci) => {
    const x = cardX[ci], tt = cardT[ci];
    const parts = [
      `<text x="${x + 20}" y="444" class="kind">${esc(kind)}</text>`,
      `<text x="${x + 20}" y="478" class="cardname">${esc(name)}</text>`,
      desc.map((d, i) => `<text x="${x + 20}" y="${508 + i * 20}" class="desc">${esc(d)}</text>`).join(''),
      `<circle cx="${x + 24}" cy="590" r="3.5" fill="${C.copper}"/><text x="${x + 34}" y="594" class="ver">${v ? `v${v} ${t.onNpm}` : t.onNpm}</text>`,
    ];
    layers.panels.push(`<rect class="${k.grow(T, 0, tt, 0.7)}" x="${x}" y="412" width="252" height="200" rx="14" fill="${C.panel}" stroke="${C.line}"/>
${parts.map((p, i) => `<g class="${k.rebuild(T, 0, tt + 0.8 + i * 0.14, 'translate(0px,8px)', 'translate(0px,0px)')}">${p}</g>`).join('\n')}`);
  });

  // Activity.
  const BY = 640, BH = 180;
  layers.panels.push(panel(TX, BY, TW, BH, 'activity.log', t.actRight));
  const heat = { NONE: '#1C1C1F', FIRST_QUARTILE: '#3A2416', SECOND_QUARTILE: '#6B3D1F', THIRD_QUARTILE: '#B0622F', FOURTH_QUARTILE: '#E8894A' };
  const step = r2((TW - 48) / cal.weeks.length);
  const cell = r2(step - 2);
  const HX = TX + 24, HY = BY + 54;
  const PAINT = 2.2, PAINT_D = 1.8, CHUNK = 4;
  for (let w0 = 0; w0 < cal.weeks.length; w0 += CHUNK) {
    // Cells grouped by weekday, so each row can blink on its own once the log is painted.
    const rows = Array.from({ length: 7 }, () => []);
    cal.weeks.slice(w0, w0 + CHUNK).forEach((w, j) => w.contributionDays.forEach((d) => {
      const wd = new Date(d.date + 'T00:00:00Z').getUTCDay();
      rows[wd].push(`<rect x="${r2(HX + (w0 + j) * step)}" y="${r2(HY + wd * step)}" width="${cell}" height="${cell}" rx="1.6" fill="${heat[d.contributionLevel]}"/>`);
    }));
    const cells = rows.map((r, wd) => `<g class="hr${wd}">${r.join('')}</g>`).join('');
    layers.panels.push(`<g class="${k.rebuild(T, 0, PAINT + ((w0 + CHUNK / 2) / cal.weeks.length) * PAINT_D, 'scale(.4)')}">${cells}</g>`);
  }
  // The log stays live: after the paint, the rows light up one after another, top to bottom,
  // like a log refreshing.
  const BLINK = 3.2, B0 = r2((PAINT + PAINT_D + 0.8) * PACE);
  k.css += `${Array.from({ length: 7 }, (_, wd) => `.hr${wd}{animation:hrow ${BLINK}s ease-in-out ${r2(B0 + wd * 0.16)}s infinite both}`).join('\n')}
@keyframes hrow{0%{opacity:1}14%{opacity:1}34%{opacity:.42}86%{opacity:.42}100%{opacity:1}}
`;
  const LEGEND = 4.4;
  const lg = t.legend;
  layers.panels.push(`<text x="${HX}" y="${BY + BH - 20}" class="desc ${k.rebuild(T, 0, LEGEND, 'translate(-12px,0px)', 'translate(0px,0px)', '0 50%')}"><tspan fill="${C.fg}">${esc(lg[0])}</tspan>${esc(lg[1])}<tspan fill="${C.fg}">${esc(lg[2])}</tspan>${esc(lg[3])}<tspan fill="${C.fg}">${esc(lg[4])}</tspan>${esc(lg[5])}</text>`);

  // The last 30 days.
  layers.panels.push(panel(EX, BY, EW, BH, t.decTitle, t.decRight));
  const numAt = (i) => 3.4 + i * 0.32;
  const numPos = [];
  t.dec.forEach(([v, l], i) => {
    const x = EX + 24 + i * 164;
    numPos.push([x + 44, BY + 72]);
    layers.panels.push(`<g class="${k.rebuild(T, 0, numAt(i), 'scale(.5)')}"><text x="${x}" y="${BY + 84}" class="big">${esc(v)}</text><text x="${x}" y="${BY + 104}" class="ver">${esc(l)}</text></g>`);
  });
  const reposDec = recent.weeks.map((w) => [t.week(w.from), w.total]);
  const weekMax = Math.max(1, ...reposDec.map(([, v]) => v));
  const BARS = 4.6;
  reposDec.forEach(([name, v], i) => {
    const y = BY + 130 + i * 17;
    const w = Math.max(3, (v / weekMax) * 220);
    layers.panels.push(`<text x="${EX + 24}" y="${y + 4}" class="mini">${name}</text><rect x="${EX + 214}" y="${y - 4}" width="220" height="6" rx="3" fill="${C.raised}"/><rect class="${k.rebuild(T, 0, BARS + i * 0.15, 'scale(0,1)', 'scale(1,1)', '0 50%')}" x="${EX + 214}" y="${y - 4}" width="${r2(w)}" height="6" rx="3" fill="${C.copper}"/><text x="${EX + EW - 24}" y="${y + 4}" class="mini" text-anchor="end">${v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')}</text>`);
  });

  // The team builds at the same time, each cursor named for its job: design sets the title,
  // ui the chips, docs the README, front-end and ai one project card each, data paints the
  // activity, metrics fills the last 30 days and tests checks the finished values.
  layers.cursors.push(k.marquee(T, 54, 112, 568, 82, C.copper, 0.3, 0.8));
  layers.cursors.push(k.marquee(T, HX - 8, HY - 10, 564, 94, C.amber, PAINT, PAINT_D));
  layers.cursors.push(k.marquee(T, 700, 412, 252, 200, C.copper, cardT[0], 0.7));
  layers.cursors.push(k.marquee(T, 964, 412, 252, 200, C.red, cardT[1], 0.7));
  layers.cursors.push(k.marquee(T, EX + 206, BY + 118, 236, 52, C.copper, BARS, 0.8));
  chipPos.forEach(([x, y], i) => layers.cursors.push(k.click(T, x, y, C.red, chipAt(i))));
  numPos.forEach(([x, y], i) => layers.cursors.push(k.click(T, x, y, C.copper, numAt(i))));
  for (let i = 1; i < t.readme.length; i++) layers.cursors.push(k.click(T, endX(i) + 6, base(i) - 6, C.amber, lineAt(i)));
  layers.cursors.push(k.cursor('design', C.copper, T, [[0, 300, 40], [0.3, 54, 112], [1.1, 622, 194], [1.5, 60, 206], [1.9, 600, 228], [2.6, 520, 300], [3, 520, 300]]));
  layers.cursors.push(k.cursor('ui', C.red, T, [[0, 120, 330], [1.6, chipPos[0][0] - 40, 300], ...chipPos.map(([x, y], i) => [chipAt(i) - 0.05, x, y]), [4.0, 640, 300], [4.4, 640, 300]]));
  layers.cursors.push(k.cursor('docs', C.amber, T, [[0, 1240, 30], [0.6, 1100, 110], ...t.readme.slice(1).map((_, i) => [lineAt(i + 1) - 0.05, endX(i + 1) + 6, base(i + 1) - 6]), [3.0, 1240, 200], [3.4, 1240, 200]]));
  layers.cursors.push(k.cursor('front-end', C.copper, T, [[0, 680, 640], [2.1, 690, 400], [cardT[0], 700, 412], [cardT[0] + 0.7, 952, 612], [cardT[0] + 1.6, 820, 660], [4.6, 820, 660]]));
  layers.cursors.push(k.cursor('ai', C.red, T, [[0, 1280, 640], [2.5, 1140, 420], [cardT[1], 964, 412], [cardT[1] + 0.7, 1216, 612], [cardT[1] + 1.6, 1280, 700], [5, 1280, 700]]));
  layers.cursors.push(k.cursor('data', C.amber, T, [[0, 120, 860], [1.7, HX - 8, HY - 10], [PAINT, HX - 8, HY - 10], [PAINT + PAINT_D, HX + 556, HY + 84], [LEGEND - 0.15, HX - 4, BY + BH - 30], [LEGEND + 0.9, HX + 440, BY + BH - 14], [6.0, 380, 860], [6.4, 380, 860]]));
  layers.cursors.push(k.cursor('metrics', C.copper, T, [[0, 1240, 860], [2.8, 1100, 650], ...numPos.map(([x, y], i) => [numAt(i) - 0.05, x, y]), [BARS, EX + 206, BY + 118], [BARS + 0.8, EX + 442, BY + 170], [6.2, 1140, 860], [6.6, 1140, 860]]));
  // tests: checks the agent's context bar, the two version lines and the legend, then leaves.
  const checks = [[TX + TW - 110, TY + 18, 1.4], [722, 590, 4.3], [986, 590, 4.75], [HX + 300, BY + BH - 26, 5.6]];
  checks.forEach(([x, y, t]) => layers.cursors.push(k.click(T, x, y, C.fg, t)));
  layers.cursors.push(k.cursor('tests', C.fg, T, [[0, 1300, 520], [0.8, 640, 330], ...checks.map(([x, y, t]) => [t - 0.05, x, y]), [6.6, 420, 860], [7, 420, 860]]));

  k.css += `
.eyebrow{font-family:${MONO};font-size:13px;letter-spacing:2px;fill:${C.subtle}}
.h1{font-family:${SANS};font-weight:640;font-size:84px;letter-spacing:-3.4px;fill:${C.fg}}
.h2{font-family:${SANS};font-weight:500;font-size:25px;letter-spacing:-.4px;fill:${C.muted}}
.chip{font-family:${MONO};font-size:14px;fill:${C.fg};text-anchor:middle;dominant-baseline:central}
.bar{font-family:${MONO};font-size:12.5px;fill:${C.subtle};dominant-baseline:central}
.term{font-family:${MONO};font-size:${S}px;fill:#D4D4D8}
.ln{font-family:${MONO};font-size:13px;fill:#4A4A52;text-anchor:end}
.code{font-family:${MONO};font-size:${ES}px;fill:#D4D4D8}
.title{font-family:${SANS};font-weight:640;font-size:24px;letter-spacing:-.6px;fill:${C.fg}}
.kind{font-family:${MONO};font-weight:500;font-size:11px;letter-spacing:2px;fill:${C.copper}}
.cardname{font-family:${SANS};font-weight:620;font-size:23px;letter-spacing:-.5px;fill:${C.fg}}
.desc{font-family:${MONO};font-size:12.5px;fill:${C.muted}}
.ver{font-family:${MONO};font-size:12.5px;fill:${C.subtle}}
.big{font-family:${SANS};font-weight:640;font-size:38px;letter-spacing:-1.4px;fill:${C.fg}}
.mini{font-family:${MONO};font-size:12px;fill:${C.muted}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}`;

  const assemble = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(t.aria)}">
<style>${FONTS}
${k.css}</style>
<defs>${frameDefs('hk', W, H)}</defs>
<g clip-path="url(#hk-card)"><rect width="${W}" height="${H}" fill="url(#hk-light)"/>
<rect width="${W}" height="${H}" fill="url(#hk-dots)"/>
${layers.panels.join('\n')}
${layers.text.join('\n')}
${layers.cursors.join('\n')}
</g>
</svg>
`;
  return { name: 'hero', assemble };
}

/* ---------------- about card ---------------- */
function about(lang) {
  const a = L[lang].about;
  const k = kit();
  const AW = 1280, AH = 560, T = 24;
  // info writes the first facts and tech the rest, side by side.
  const rowAt = (i) => (i < 5 ? 0.8 + i * 0.3 : 0.9 + (i - 5) * 0.3);
  const rows = a.facts.map(([key, v], i) => {
    const y = 142 + i * 39;
    return `<g class="${k.rebuild(T, 0, rowAt(i), 'translate(-10px,0px)', 'translate(0px,0px)', '0 50%')}"><text x="716" y="${y}" class="ak">${esc(key)}</text><text x="852" y="${y}" class="av">${esc(v)}</text></g>${i < a.facts.length - 1 ? `<path d="M716 ${y + 17}H1192" stroke="${C.line}" stroke-dasharray="2 4"/>` : ''}`;
  }).join('\n');
  const parts = [
    `<text x="88" y="132" class="eyebrow">${esc(a.eyebrow)}</text>`,
    `<g class="${k.rebuild(T, 0, 1.2, 'translate(0px,12px)', 'translate(0px,0px)')}"><text x="88" y="196" class="st">${esc(a.st[0])}</text></g>`,
    `<g class="${k.rebuild(T, 0, 1.4, 'translate(0px,12px)', 'translate(0px,0px)')}"><text x="88" y="246" class="st">${esc(a.st[1])}</text></g>`,
    `<g class="${k.rebuild(T, 0, 1.8, 'translate(0px,12px)', 'translate(0px,0px)')}"><text x="88" y="310" class="st2">${esc(a.st2[0])}</text></g>`,
    `<g class="${k.rebuild(T, 0, 2.0, 'translate(0px,12px)', 'translate(0px,0px)')}"><text x="88" y="360" class="st2">${esc(a.st2[1])}</text></g>`,
    `<g class="${k.rebuild(T, 0, 2.4)}"><rect x="88" y="392" width="92" height="30" rx="15" fill="${C.copper}"/><text x="134" y="407" class="pill">Howlks</text></g><text x="194" y="412" class="note">github.com/Howlks</text>`,
    `<g class="${k.rebuild(T, 0, 2.8, 'translate(-10px,0px)', 'translate(0px,0px)', '0 50%')}"><path d="M95 455l3.2 6.5 7.1 1-5.2 5 1.3 7.1-6.4-3.4-6.4 3.4 1.3-7.1-5.2-5 7.1-1z" fill="${C.amber}"/><text x="116" y="469" class="note"><tspan fill="${C.fg}">${esc(a.award[0])}</tspan>${esc(a.award[1])}</text></g>`,
  ];
  const factAt = (i) => [852, 137 + i * 39];
  const info = a.facts.slice(0, 5).map((_, i) => i), tech = a.facts.slice(5).map((_, i) => i + 5);
  const cursors = [
    k.marquee(T, 80, 160, 560, 214, C.copper, 0.3, 0.8),
    k.cursor('design', C.copper, T, [[0, 520, 60], [0.3, 80, 160], [1.1, 640, 374], [2.0, 600, 330], [2.4, 600, 330]]),
    ...a.facts.map((_, i) => k.click(T, ...factAt(i), i < 5 ? C.amber : C.fg, rowAt(i))),
    k.cursor('info', C.amber, T, [[0, 1220, 40], [0.5, 1210, 120], ...info.map((i) => [rowAt(i) - 0.05, ...factAt(i)]), [2.6, 1180, 40], [3, 1180, 40]]),
    k.cursor('tech', C.fg, T, [[0, 1220, 520], [0.6, 1100, 380], ...tech.map((i) => [rowAt(i) - 0.05, ...factAt(i)]), [2.5, 1220, 540], [2.9, 1220, 540]]),
    k.click(T, 134, 407, C.red, 2.4),
    k.cursor('brand', C.red, T, [[0, 300, 560], [1.8, 200, 460], [2.35, 134, 407], [2.75, 100, 462], [3.6, 300, 540], [4, 300, 540]]),
  ];
  k.css += `
.eyebrow{font-family:${MONO};font-size:13px;letter-spacing:2px;fill:${C.copper}}
.st{font-family:${SANS};font-weight:640;font-size:38px;letter-spacing:-1.3px;fill:${C.fg}}
.st2{font-family:${SANS};font-weight:560;font-size:38px;letter-spacing:-1.3px;fill:${C.subtle}}
.bar{font-family:${MONO};font-size:12.5px;fill:${C.subtle};dominant-baseline:central}
.ak{font-family:${MONO};font-size:14px;fill:${C.subtle}}
.av{font-family:${MONO};font-size:14px;fill:#E4E4E7}
.pill{font-family:${SANS};font-weight:600;font-size:14px;fill:#1C1008;text-anchor:middle;dominant-baseline:central}
.note{font-family:${MONO};font-size:13px;fill:${C.muted}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}`;
  const assemble = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${AW} ${AH}" width="${AW}" height="${AH}" role="img" aria-label="${esc(a.aria)}">
<style>${FONTS}
${k.css}</style>
<defs>${frameDefs('ab', AW, AH)}</defs>
<g clip-path="url(#ab-card)"><rect width="${AW}" height="${AH}" fill="url(#ab-light)"/><rect width="${AW}" height="${AH}" fill="url(#ab-dots)"/>
${panel(40, 40, AW - 80, AH - 80, a.title, 'HerbertJulio')}
<path d="M664 100V496" stroke="${C.line}"/>
${parts.join('\n')}
${rows}
${cursors.join('\n')}
</g>
</svg>
`;
  return { name: 'about', assemble };
}

/* ---------------- the other pictures in Portuguese ---------------- */
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PT_TEXT = {
  'card-specialist-agent.svg': [
    ["Your AI's package manager: install, update and", 'O gerenciador de pacotes da sua IA: instala,'],
    ['switch off the skills, plugins, mods and MCP', 'atualiza e desliga skills, plugins, mods e'],
    ['connectors of Claude Code from one window.', 'conectores MCP do Claude Code numa janela.'],
    [' on npm ', ' no npm '],
  ],
  'card-specialist-context.svg': [
    ['LIBRARY · CLI · MCP', 'BIBLIOTECA · CLI · MCP'],
    ["Takes what the task does not use out of your AI's", 'Tira do contexto da sua IA o que a tarefa não'],
    ['context: measures the token cost, applies profiles', 'usa: mede o custo em tokens, aplica perfis e'],
    ['and loads skills on demand.', 'carrega skills sob demanda.'],
    [' on npm ', ' no npm '],
  ],
  'sky.svg': [
    ['>CONTRIBUTIONS<', '>CONTRIBUIÇÕES<'], ['The last twelve months', 'Os últimos doze meses'],
    ['Each point is a day of work on GitHub.', 'Cada ponto é um dia de trabalho no GitHub.'],
    ['Rings are weekdays, Sunday inside.', 'Anéis são os dias da semana, domingo no centro.'],
    ['Brighter means busier.', 'Mais claro, mais trabalho.'], ['LONGEST STREAK', 'MAIOR SEQUÊNCIA'], ['CURRENT STREAK', 'SEQUÊNCIA ATUAL'],
    ['and counting', 'e contando'], ['BUSIEST DAY', 'DIA MAIS FORTE'], ['ACTIVE DAYS', 'DIAS ATIVOS'], ['most on Saturdays', 'mais aos sábados'],
    ['most on Sundays', 'mais aos domingos'], ['most on Mondays', 'mais às segundas'], ['most on Tuesdays', 'mais às terças'], ['most on Wednesdays', 'mais às quartas'], ['most on Thursdays', 'mais às quintas'], ['most on Fridays', 'mais às sextas'],
    ['UPDATED', 'ATUALIZADO EM'],
  ],
};
function translateSky(s) {
  s = s.replace(/>(\d),(\d{3})/g, '>$1.$2').replace(' contributions in the last twelve months', ' contribuições nos últimos doze meses');
  s = s.replace(/>(\d+) days</g, '>$1 dias<').replace(/>(\d+) of (\d+)</g, '>$1 de $2<');
  s = s.replace(/>(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)</g, (_, m) => `>${MONTH_PT[MON_EN.findIndex((x) => x.toUpperCase() === m)].toUpperCase()}<`);
  s = s.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})(?:, (\d{4}))?/g, (_, m, d, y) => `${d} ${MONTH_PT[MON_EN.indexOf(m)]}${y ? ` ${y}` : ''}`);
  s = s.replace(/(ATUALIZADO EM|UPDATED) (JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) (\d{1,2}), (\d{4})/g, (_, w, m, d, y) => `ATUALIZADO EM ${d} ${MONTH_PT[MON_EN.findIndex((x) => x.toUpperCase() === m)].toUpperCase()} ${y}`);
  return s;
}
/* ---------------- the other pictures: translated, dotted, rebuilt once by cursors ---------------- */
const T24 = 24;
const CUR_FONT = SANS;
// Add a class to the first element whose class attribute is still exactly `cls0`; called in
// document order, the n-th call reaches the n-th such element.
function addClass(s, cls0, n, cls) {
  const i = s.indexOf(`class="${cls0}"`);
  if (i < 0) return s;
  return s.slice(0, i) + `class="${cls0} ${cls}"` + s.slice(i + `class="${cls0}"`.length);
}
const texts = (s, cls0) => [...s.matchAll(new RegExp(`<text x="([\\d.]+)" y="([\\d.]+)" class="${cls0}"[^>]*>([^<]*)</text>`, 'g'))].map((m) => ({ x: +m[1], y: +m[2], text: m[3] }));
function prepare(file, lang, src) {
  let s = src ?? INPUT[file];
  if (lang === 'pt') {
    for (const [a, b] of PT_TEXT[file] || []) s = s.split(a).join(b);
    if (file === 'sky.svg') s = translateSky(s);
  }
  const [, W, H] = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  // The dotted grid of the header, on every card.
  s = s.replace(/(<g clip-path="url\(#card\)"><rect width="[\d.]+" height="[\d.]+" fill="[^"]+"\/>)/, `$1<rect width="${W}" height="${H}" fill="url(#dk-dots)"/>`);
  s = s.replace('</style>', `</style>\n<defs><pattern id="dk-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#FFFFFF" fill-opacity=".06"/></pattern></defs>`);
  return { s, W, H };
}
function finish(name, s, k, overlay) {
  const assemble = () => {
    const at = s.lastIndexOf('</g>');
    return s.slice(0, at) + `${overlay.join('\n')}\n` + s.slice(at).replace('</svg>', `<style>${k.css}@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>\n</svg>`);
  };
  return { name, assemble };
}
function projectCard(file, lang, o, label, color) {
  let { s } = prepare(file, lang);
  const W = 640, H = 300;
  const k = kit();
  const T = T24;
  const per = 2 * (W - 24 + H - 24);
  const frame = k.loop(T, [[0, `stroke-dashoffset:${per}`], [o + 0.2, `stroke-dashoffset:${per}`], [o + 1.0, 'stroke-dashoffset:0']], 'cubic-bezier(.6,.1,.3,1)', `stroke-dasharray:${per};`, true);
  s = s.replace('class="frame"', `class="frame ${frame}"`);
  k.css += '.frame{animation:none}\n';
  const up = ['translate(0px,10px)', 'translate(0px,0px)'], left = ['translate(-12px,0px)', 'translate(0px,0px)'];
  s = addClass(s, 'kind', 0, k.rebuild(T, 0, o + 0.7, 'scale(0,1)', 'scale(1,1)', '0 50%'));
  s = addClass(s, 'name', 0, k.rebuild(T, 0, o + 1.3, ...up));
  [1.7, 1.95, 2.2].forEach((t, i) => { s = addClass(s, 'text', i, k.rebuild(T, 0, o + t, ...left, '0 50%')); });
  s = addClass(s, 'meta', 0, k.rebuild(T, 0, o + 2.8, ...left, '0 50%'));
  s = addClass(s, 'link', 0, k.rebuild(T, 0, o + 3.2, 'scale(.6)', 'scale(1)'));
  const overlay = [
    k.marquee(T, 34, 82, 572, 52, color, o + 0.85, 0.6),
    k.click(T, 48, 250, C.fg, o + 2.8), k.click(T, 548, 250, C.fg, o + 3.2),
    k.cursor(label, color, T, [[0, 700, 120], [o + 0.65, 44, 52], [o + 0.85, 34, 82], [o + 1.45, 606, 134], [o + 1.7, 430, 160], [o + 1.95, 430, 187], [o + 2.2, 430, 214], [o + 2.9, 700, 140], [o + 3.3, 700, 140]], CUR_FONT),
    k.cursor('tests', C.fg, T, [[0, 700, 320], [o + 1.9, 300, 300], [o + 2.75, 48, 250], [o + 3.15, 548, 250], [o + 3.8, 700, 320], [o + 4.2, 700, 320]], CUR_FONT),
  ];
  return finish(file, s, k, overlay);
}

function skyCard(lang) {
  let { s } = prepare('sky.svg', lang);
  const k = kit();
  const T = T24, o = 0.4;
  const C0 = 2 * Math.PI * 243;
  s = s.replace('<circle cx="304" cy="280" r="243"', `<circle class="${k.loop(T, [[0, `stroke-dashoffset:${r2(C0)}`], [o + 0.2, `stroke-dashoffset:${r2(C0)}`], [o + 1.2, 'stroke-dashoffset:0']], 'cubic-bezier(.5,0,.3,1)', `stroke-dasharray:${r2(C0)};`, true)}" transform="rotate(-90 304 280)" cx="304" cy="280" r="243"`);
  const SPIN = 6, S0 = r2((o + 1.2) * PACE);
  const sector = (a0, a1, r0, r1) => {
    const pt = (r, a) => `${r2(304 + r * Math.sin((a * Math.PI) / 180))} ${r2(280 - r * Math.cos((a * Math.PI) / 180))}`;
    return `M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z`;
  };
  // Each day: shown as the ring draws, then a flash each time the beam reaches its angle.
  s = s.replace(/class="p" style="animation-delay:([\d.]+)s"/g, (_, d) => {
    const f = Math.min(1, Math.max(0, (Number(d) - 0.3) / 5));
    return `class="p" style="animation-delay:${r2((o + 0.2 + f * 1.0) * PACE)}s,${r2(S0 + f * SPIN)}s"`;
  });
  const fade = k.loop(T, [[0, 'opacity:0'], [o + 1.2, 'opacity:0'], [o + 1.5, 'opacity:1']], 'linear', '', true);
  const trail = Array.from({ length: 8 }, (_, i) => `<path d="${sector(-(i + 1) * 5, -i * 5 + 0.4, 88, 243)}" fill="${C.copper}" fill-opacity="${r2(0.13 * (1 - i / 8))}"/>`).join('');
  const hand = `<g class="${fade}"><g class="hand">${trail}<path d="M304 192V37" stroke="${C.copper}" stroke-opacity=".85" stroke-width="1.4" stroke-linecap="round"/></g></g>`;
  s = s.replace(/<path d="[^"]+" fill="[^"]+" class="today"\/>/, (m) => `${hand}\n${m}`);
  k.css += `.p{transform-box:fill-box;transform-origin:center;animation:wave 1.1s ease-out both,flash ${SPIN}s ease-out infinite}
.hand{transform-origin:304px 280px;animation:spin ${SPIN}s linear ${S0}s infinite}
.today{animation:blink 1.6s ease-in-out ${S0}s infinite}
@keyframes flash{0%{opacity:1;transform:scale(2.2)}5%{opacity:1;transform:scale(1.5)}45%{opacity:.16;transform:scale(1)}100%{opacity:.16;transform:scale(1)}}
@keyframes spin{to{transform:rotate(360deg)}}
`;
  const pop = ['scale(.5)', 'scale(1)'], up = ['translate(0px,12px)', 'translate(0px,0px)'], left = ['translate(-12px,0px)', 'translate(0px,0px)'];
  s = addClass(s, 'total', 0, k.rebuild(T, 0, o + 1.3, ...pop));
  s = addClass(s, 'cap', 0, k.rebuild(T, 0, o + 1.45, ...up));
  s = addClass(s, 'title', 0, k.rebuild(T, 0, o + 0.9, ...up));
  [1.2, 1.4, 1.6].forEach((t, i) => { s = addClass(s, 'note', i, k.rebuild(T, 0, o + t, ...left, '0 50%')); });
  const cellAt = (i) => o + 1.7 + i * 0.35;
  for (let i = 0; i < 4; i++) {
    s = addClass(s, 'label', i, k.rebuild(T, 0, cellAt(i), ...left, '0 50%'));
    s = addClass(s, 'value', i, k.rebuild(T, 0, cellAt(i) + 0.1, ...pop, '0 50%'));
    s = addClass(s, 'sub', i, k.rebuild(T, 0, cellAt(i) + 0.25, ...left, '0 50%'));
  }
  s = addClass(s, 'stamp', 0, k.rebuild(T, 0, o + 3.4, ...left, '0 50%'));
  const cells = [[640, 246], [940, 246], [640, 374], [940, 374]];
  const ring = Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + (i / 7) * Math.PI * 2; return [r2(o + 0.2 + (i / 7) * 1.0), r2(304 + Math.cos(a) * 243), r2(280 + Math.sin(a) * 243)]; });
  const overlay = [
    k.marquee(T, 628, 60, 540, 58, C.copper, o + 0.2, 0.6),
    k.click(T, 304, 268, C.amber, o + 1.3),
    ...cells.map(([x, y], i) => k.click(T, x + 40, y + 36, C.red, cellAt(i) + 0.1)),
    k.click(T, 650, 506, C.fg, o + 3.4),
    // design writes the title and notes, data draws the ring and the total, metrics fills the
    // four readings, tests checks the date stamp.
    k.cursor('design', C.copper, T, [[0, 1300, 40], [o + 0.2, 628, 60], [o + 0.8, 1168, 118], [o + 1.2, 640, 150], [o + 1.6, 900, 196], [o + 2.2, 1300, 120], [o + 2.6, 1300, 120]], CUR_FONT),
    k.cursor('data', C.amber, T, [[0, 304, -60], ...ring, [o + 1.25, 304, 268], [o + 2.0, 304, 620], [o + 2.4, 304, 620]], CUR_FONT),
    k.cursor('metrics', C.red, T, [[0, 1300, 420], [o + 1.2, 1000, 300], ...cells.map(([x, y], i) => [cellAt(i) + 0.05, x + 40, y + 36]), [o + 3.2, 1300, 460], [o + 3.6, 1300, 460]], CUR_FONT),
    k.cursor('tests', C.fg, T, [[0, 1300, 600], [o + 2.4, 900, 560], [o + 3.35, 650, 506], [o + 4.0, 1300, 600], [o + 4.4, 1300, 600]], CUR_FONT),
  ];
  return finish('sky.svg', s, k, overlay);
}

function toolbox(lang) {
  let { s, H } = prepare('stack.svg', 'en', INPUT[lang === 'pt' ? 'stack-pt.svg' : 'stack.svg']);
  const k = kit();
  const T = T24, o = 0.3;
  s = addClass(s, 'title', 0, k.rebuild(T, 0, o + 0.6, 'translate(0px,12px)', 'translate(0px,0px)'));
  const labels = texts(s, 'label');
  const items = texts(s, 'nm');
  const rowOf = (y) => labels.reduce((best, l, i) => (l.y < y ? i : best), 0);
  // Rows in the order build.mjs draws them: languages, frameworks, AI models, AI tooling, build,
  // backend, databases, testing, DevOps, observability.
  const CREW = [['front-end', C.amber], ['ai', C.copper], ['back-end', C.red], ['ops', C.fg]];
  const GROUP = labels.length === 10 ? [0, 0, 1, 1, 0, 2, 2, 3, 3, 3] : labels.map((_, r) => r % 4);
  const rowAt = (r) => o + 0.9 + GROUP.slice(0, r).filter((g) => g === GROUP[r]).length * 0.8 + GROUP[r] * 0.12;
  labels.forEach((l, r) => { s = addClass(s, 'label', r, k.rebuild(T, 0, rowAt(r), 'translate(-12px,0px)', 'translate(0px,0px)', '0 50%')); });
  // Each tool pops in as its cursor passes it.
  const showAt = items.map((it) => { const r = rowOf(it.y); const inRow = items.filter((j) => rowOf(j.y) === r); return rowAt(r) + 0.12 + inRow.indexOf(it) * 0.07; });
  let idx = s.length;
  for (let i = items.length - 1; i >= 0; i--) {
    const at = s.lastIndexOf(`class="nm">${items[i].text}<`, idx);
    const g = s.lastIndexOf('<g>', at);
    s = s.slice(0, g) + `<g class="${k.rebuild(T, 0, showAt[i], 'scale(.4)', 'scale(1)')}">` + s.slice(g + 3);
    idx = g;
  }
  const paths = CREW.map((_, g) => [[0, 1320, 60 + g * (H / 4)]]);
  paths[0].push([o, 48, 30], [o + 0.6, 300, 86]);
  labels.forEach((l, r) => {
    const row = items.filter((j) => rowOf(j.y) === r);
    const path = paths[GROUP[r]];
    path.push([rowAt(r) - 0.05, l.x, l.y - 4]);
    if (row.length) path.push([showAt[items.indexOf(row[row.length - 1])], row[row.length - 1].x + 20, row[0].y]);
  });
  paths.forEach((path, g) => { const t = path[path.length - 1][0]; path.push([t + 0.7, 1320, 60 + g * (H / 4)], [t + 1.1, 1320, 60 + g * (H / 4)]); });
  const overlay = [k.marquee(T, 46, 28, 300, 60, C.amber, o, 0.6), ...CREW.map(([name, color], g) => k.cursor(name, color, T, paths[g], CUR_FONT))];
  return finish('stack.svg', s, k, overlay);
}

/* ---------------- one page ---------------- */
function page(lang) {
  const p = { hero: hero(lang), about: about(lang), cardA: projectCard('card-specialist-agent.svg', lang, 0.3, 'front-end', C.copper), cardB: projectCard('card-specialist-context.svg', lang, 0.7, 'ai', C.red), sky: skyCard(lang), tool: toolbox(lang) };
  const svgs = Object.fromEntries(Object.entries(p).map(([key, pic]) => [key, pic.assemble()]));
  return { svgs, report: Object.entries(svgs).map(([key, v]) => `${key} ${Math.round(v.length / 1024)}K`).join(' · ') };
}

/* ---------------- the toolbar above the page (on GitHub, links) ---------------- */
// Both toolbar pieces are 20 px tall, so they sit small above the header.
// Replay: an icon button; on GitHub a link to the page itself, so every picture plays again.
function replayPill(lang) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20" role="img" aria-label="${lang === 'pt' ? 'Rever as animações' : 'Replay the animations'}">
<rect x=".5" y=".5" width="19" height="19" rx="9.5" fill="${C.raised}" stroke="${C.line}"/>
<g transform="translate(10 10) scale(.7)" fill="none" stroke="${C.copper}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 -2.6A5.2 5.2 0 1 0 5.2 1.2"/><path d="M5.3 -5.9V-2.1H1.5"/></g>
</svg>
`;
}

// Profile views: a small chip in the page colors, with the count komarev.com had at the last redraw.
// Without a count it shows the label alone.
function viewsPill(count) {
  const LABEL = 'PROFILE VIEWS';
  const LS = 8.5;
  const NS = 10.5;
  const TRACK = 0.8;
  const PAD = 9;
  const n = count ? count.toLocaleString('en-US') : '';
  const labelW = monoW(LABEL, LS) + (LABEL.length - 1) * TRACK;
  const numX = PAD + labelW + 6;
  const W = Math.ceil(n ? numX + monoW(n, NS) + PAD : PAD + labelW + PAD);
  const mono = `@font-face{font-family:'HK Mono';font-weight:100 900;src:url(data:font/woff2;base64,${b64('./fonts/geist-mono.woff2')}) format('woff2')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 20" width="${W}" height="20" role="img" aria-label="${n ? `Profile views: ${n}` : 'Profile views'}">
<style>${mono}
text{font-family:${MONO};dominant-baseline:central}
.l{font-size:${LS}px;font-weight:500;letter-spacing:${TRACK}px;fill:${C.muted}}
.n{font-size:${NS}px;font-weight:600;fill:${C.copper}}</style>
<rect x=".5" y=".5" width="${W - 1}" height="19" rx="9.5" fill="${C.raised}" stroke="${C.line}"/>
<text x="${PAD}" y="10.5" class="l">${LABEL}</text>${n ? `\n<text x="${r2(numX)}" y="10.5" class="n">${n}</text>` : ''}
</svg>
`;
}

const FILES = { hero: 'hero', about: 'about', cardA: 'card-specialist-agent', cardB: 'card-specialist-context', sky: 'sky', tool: 'toolbox' };

// data: { calendar: { totalContributions, weeks }, versions: { agent, context },
//         inputs: { 'card-specialist-agent.svg', 'card-specialist-context.svg', 'sky.svg', 'stack.svg', 'stack-pt.svg' },
//         views: profile views or null }
// Writes <picture>-en.svg and <picture>-pt.svg, plus the toolbar buttons, to outDir.
export function drawPage(data, outDir) {
  cal = data.calendar;
  days = cal.weeks.flatMap((w) => w.contributionDays);
  longest = 0;
  let run = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  busiest = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a));
  bdate = new Date(busiest.date + 'T00:00:00Z');
  vAgent = data.versions.agent;
  vContext = data.versions.context;
  recent = lastDays();
  L = words();
  INPUT = data.inputs;
  mkdirSync(outDir, { recursive: true });
  const report = [];
  for (const lang of ['en']) {
    const { svgs } = page(lang);
    for (const [key, svg] of Object.entries(svgs)) writeFileSync(resolve(outDir, `${FILES[key]}-${lang}.svg`), svg);
    report.push(`${lang}: ${Object.entries(svgs).map(([key, v]) => `${key} ${Math.round(v.length / 1024)}K`).join(' · ')}`);
  }
  writeFileSync(resolve(outDir, 'replay.svg'), replayPill('en'));
  writeFileSync(resolve(outDir, 'views.svg'), viewsPill(data.views));
  return report;
}
