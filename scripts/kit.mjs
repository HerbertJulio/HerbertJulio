// Shared pieces for every SVG on the profile: palette, fonts, small helpers.
import { readFileSync } from 'node:fs';

// Howlks palette: near-black surfaces, copper accent, zinc text.
export const C = {
  night: '#0B0B0C',
  deep: '#141416',
  ink: '#1C1C1F',
  faint: '#2A2A2F',
  blue: '#3A3A40',
  sky: '#8A8A92',
  bronze: '#E8894A',
  brass: '#F4F4F5',
  umber: '#9C5528',
  silver: '#E4E4E7',
  mist: '#A1A1A8',
};

const fontFile = (name) => readFileSync(new URL(`./fonts/${name}`, import.meta.url)).toString('base64');

// Two variable fonts cover every weight: Mona Sans for display text, Geist Mono for the rest.
const FACES = {
  serif: ['HK Sans', '200 900', 'mona-sans.woff2'],
  mono: ['HK Mono', '100 900', 'geist-mono.woff2'],
};
FACES.mono500 = FACES.mono;
export const ALL_FONTS = ['serif', 'mono'];

// Fonts are embedded as data URIs: an SVG shown through <img> cannot load anything else.
export function fontFaces(keys = ALL_FONTS) {
  const files = [...new Set(keys.map((key) => FACES[key]))];
  return files
    .map(([family, weight, file]) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${fontFile(file)}) format('woff2');}`)
    .join('');
}

// SERIF keeps its name for the display face, which is now a sans.
export const SERIF = `'HK Sans','Mona Sans',system-ui,sans-serif`;
export const MONO = `'HK Mono','Geist Mono',ui-monospace,Menlo,Consolas,monospace`;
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

// Advance width of Geist Mono: every glyph is 0.6 em.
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
