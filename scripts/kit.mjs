// Shared pieces for every SVG on the profile: palette, fonts, small helpers.
import { readFileSync } from 'node:fs';

// Ravenclaw palette: night navy and bronze, with silver text.
export const C = {
  night: '#0A1628',
  deep: '#0F2240',
  ink: '#132A4D',
  faint: '#1D3A63',
  blue: '#2B5EA7',
  sky: '#4A7FCF',
  bronze: '#CD7F32',
  brass: '#E8B27A',
  umber: '#8A5523',
  silver: '#C0C7D6',
  mist: '#8D99B3',
};

const fontFile = (name) => readFileSync(new URL(`./fonts/${name}`, import.meta.url)).toString('base64');

const FACES = {
  serif: ['HC Caslon', 400, 'caslon-display-400.woff2'],
  mono: ['HC Mono', 400, 'plex-mono-400.woff2'],
  mono500: ['HC Mono', 500, 'plex-mono-500.woff2'],
};
export const ALL_FONTS = Object.keys(FACES);

// Fonts are embedded as data URIs: an SVG shown through <img> cannot load anything else.
export function fontFaces(keys = ALL_FONTS) {
  return keys
    .map((key) => {
      const [family, weight, file] = FACES[key];
      return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${fontFile(file)}) format('woff2');}`;
    })
    .join('');
}

export const SERIF = `'HC Caslon','Libre Caslon Display',Georgia,serif`;
export const MONO = `'HC Mono','IBM Plex Mono',ui-monospace,Menlo,Consolas,monospace`;

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Round to 2 decimals so the files stay small and diffs stay quiet.
export const r2 = (n) => Math.round(n * 100) / 100;

export const rad = (deg) => (deg * Math.PI) / 180;

// Point at `deg` degrees (0 = up, clockwise) and radius `r` around (cx, cy).
export function polar(cx, cy, r, deg) {
  const a = rad(deg - 90);
  return [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))];
}

// Small deterministic random generator, so a rebuild gives the same file.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Approximate advance width of IBM Plex Mono: every glyph is 0.6 em.
export const monoWidth = (text, size, tracking = 0) => text.length * size * 0.6 + Math.max(0, text.length - 1) * tracking;

export function svgDocument({ width, height, title, desc, css = '', body, fonts = ALL_FONTS }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>${fontFaces(fonts)}${css}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>
${body}
</svg>
`;
}
