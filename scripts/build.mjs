// Builds the static pictures of the profile: the toolbox (English and Portuguese) and the
// contact buttons. Run with `npm run build`. Everything else comes from refresh.mjs.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as icons from 'simple-icons';
import { C, SERIF, MONO, esc, r2, monoWidth, svgDocument } from './kit.mjs';

const out = new URL('../assets/', import.meta.url);
mkdirSync(out, { recursive: true });

/* ------------------------------------------------------------------ */
/* Toolbox: the stack, grouped, in one quiet colour.                   */
/* ------------------------------------------------------------------ */

// The Portuguese toolbox shares the layout; only the group labels and the title change.
let PT = false;
const PT_LABELS = { 'Languages & styling': 'Linguagens e estilo', 'Frameworks & libraries': 'Frameworks e bibliotecas', 'AI models & assistants': 'Modelos e assistentes de IA', 'AI engineering': 'Engenharia de IA', 'Build & federation': 'Build e federação', 'Backend': 'Back-end', 'Databases': 'Bancos de dados', 'Testing': 'Testes', 'DevOps & cloud': 'DevOps e nuvem', 'Observability': 'Observabilidade' };
const GROUPS = [
  ['Languages & styling', [['HTML5', 'html5'], ['CSS', 'css'], ['JavaScript', 'javascript'], ['TypeScript', 'typescript'], ['Sass', 'sass'], ['Tailwind CSS', 'tailwindcss']]],
  ['Frameworks & libraries', [['React', 'react'], ['React Native', 'react'], ['Next.js', 'nextdotjs'], ['Vue.js', 'vuedotjs'], ['Angular', 'angular'], ['TanStack Query', 'reactquery'], ['Storybook', 'storybook'], ['GraphQL', 'graphql']]],
  ['AI models & assistants', [['Claude', 'claude'], ['Gemini', 'googlegemini'], ['Mistral', 'mistralai'], ['Hugging Face', 'huggingface'], ['Ollama', 'ollama'], ['Copilot', 'githubcopilot']]],
  ['AI engineering', [['LangChain', 'langchain'], ['LangGraph', 'langgraph'], ['MCP', 'modelcontextprotocol'], ['RAG', 'RAG'], ['Qdrant', 'qdrant'], ['pgvector', 'pg'], ['Evals', 'EV']]],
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
  const groups = GROUPS.map(([label0, items]) => {
    const label = PT ? (PT_LABELS[label0] || label0) : label0;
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
  parts.push(`<text x="${PAD}" y="${y}" class="title">${PT ? 'Ferramentas' : 'Toolbox'}</text>`);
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
.title{font-family:${SERIF};font-weight:620;letter-spacing:-.02em;font-size:40px;fill:${C.brass}}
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
<polygon points="10,31.9 32,44.6 32,48.8 10,36.1" fill="#FFFFFF" stroke="none"/><polygon points="32,44.6 54,31.9 54,36.1 32,48.8" fill="#D9D9DE" stroke="none"/>
<polygon points="10,39.3 32,52 32,56.2 10,43.5" fill="#FFFFFF" stroke="none"/><polygon points="32,52 54,39.3 54,43.5 32,56.2" fill="#D9D9DE" stroke="none"/></g>`,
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

writeFileSync(new URL('stack.svg', out), stack());
PT = true;
writeFileSync(new URL('stack-pt.svg', out), stack());
LINKS.forEach((link, i) => writeFileSync(new URL(link.file, out), contact(link, i)));
console.log(`assets/stack.svg, assets/stack-pt.svg and ${LINKS.length} contact buttons written`);
