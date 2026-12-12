// Giant creatures that walk over the header with foot-locking legs (two-bone IK), baked
// offline into CSS keyframes so they run inside an <img> SVG with no script.
// The walk follows the reference: feet stay planted, a leg steps when the body has moved
// too far from it, the two leg groups alternate, and the body only pushes while feet hold.

const r2 = (n) => Math.round(n * 100) / 100;
const r1 = (n) => Math.round(n * 10) / 10;
const FPS = 60;
let SNAP = 95;
export const setSnap = (v) => { SNAP = v; };

// hipX, hipY, restX, restY, l1, l2, bend, group  (units before scale; +x is forward)
export const KINDS = {
  spider: {
    speed: 3.1, trig: 68, lead: 62, swing: 0.14, lift: 22,
    legs: [
      [18, -13, 96, -68, 60, 70, -1, 0], [18, 13, 96, 68, 60, 70, 1, 1],
      [8, -16, 44, -115, 58, 68, -1, 1], [8, 16, 44, 115, 58, 68, 1, 0],
      [-2, -16, -28, -118, 58, 68, 1, 0], [-2, 16, -28, 118, 58, 68, -1, 1],
      [-12, -13, -98, -82, 66, 78, 1, 1], [-12, 13, -98, 82, 66, 78, -1, 0],
    ],
  },
  scorpion: {
    speed: 2.7, trig: 56, lead: 50, swing: 0.13, lift: 16,
    legs: [
      [16, -14, 48, -66, 40, 46, -1, 0], [16, 14, 48, 66, 40, 46, 1, 1],
      [4, -16, 12, -78, 42, 48, -1, 1], [4, 16, 12, 78, 42, 48, 1, 0],
      [-8, -16, -24, -80, 44, 50, 1, 0], [-8, 16, -24, 80, 44, 50, -1, 1],
      [-20, -14, -62, -72, 48, 54, 1, 1], [-20, 14, -62, 72, 48, 54, -1, 0],
    ],
  },
  lizard: {
    speed: 3.6, trig: 64, lead: 58, swing: 0.15, lift: 14,
    legs: [
      [16, -12, 48, -54, 30, 32, -1, 0], [16, 12, 48, 54, 30, 32, 1, 1],
      [-22, -11, -26, -58, 32, 34, 1, 1], [-22, 11, -26, 58, 32, 34, -1, 0],
    ],
  },
};

function ik(hx, hy, fx, fy, l1, l2, bend) {
  const dx = fx - hx, dy = fy - hy, dist = Math.hypot(dx, dy);
  const maxR = (l1 + l2) * 0.985, minR = Math.abs(l1 - l2) + 2;
  const cd = Math.max(minR, Math.min(maxR, dist));
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + cd * cd - l2 * l2) / (2 * l1 * cd)));
  const ka = base + bend * Math.acos(cosA);
  const kx = hx + Math.cos(ka) * l1, ky = hy + Math.sin(ka) * l1;
  return { kx, ky };
}

const wrapDeg = (a) => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
function unwrap(arr) {
  for (let i = 1; i < arr.length; i++) { while (arr[i] - arr[i - 1] > 180) arr[i] -= 360; while (arr[i] - arr[i - 1] < -180) arr[i] += 360; }
  return arr;
}
// Ramer-Douglas-Peucker on a sampled signal: keep the indices needed to stay within tol.
function simplify(v, tol) {
  const keep = new Uint8Array(v.length);
  keep[0] = keep[v.length - 1] = 1;
  const stack = [[0, v.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const lin = v[a] + ((v[b] - v[a]) * (i - a)) / (b - a);
      const d = Math.abs(v[i] - lin);
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return keep;
}

// Walk from `start` through each target (a foot must land on it) and out to `exit`.
export function simulate(kind, S, start, targets, exit) {
  const K = KINDS[kind];
  const sim = { x: start[0], y: start[1], angle: Math.atan2(targets[0].y - start[1], targets[0].x - start[0]) };
  const toW = (lx, ly, x = sim.x, y = sim.y, a = sim.angle) => ({ x: x + lx * Math.cos(a) - ly * Math.sin(a), y: y + lx * Math.sin(a) + ly * Math.cos(a) });
  const legs = K.legs.map(([hx, hy, rx, ry, l1, l2, bend, group]) => {
    const f = toW(rx * S, ry * S);
    return { hx: hx * S, hy: hy * S, rx: rx * S, ry: ry * S, l1: l1 * S, l2: l2 * S, bend, group, fx: f.x, fy: f.y, sx: 0, sy: 0, tx: 0, ty: 0, step: false, t: 0, lift: 0, snap: -1 };
  });
  const speed = K.speed * S * 0.62;
  const rec = { x: [], y: [], a: [], legs: legs.map(() => ({ f: [], t: [] })) };
  const taps = [];
  let ti = 0, minDist = Infinity, since = 0;
  for (let f = 0; f < FPS * 60; f++) {
    const wp = ti < targets.length ? targets[ti] : { x: exit[0], y: exit[1] };
    const dx = wp.x - sim.x, dy = wp.y - sim.y, dist = Math.hypot(dx, dy);
    if (ti >= targets.length && dist < 40 * S) break;
    if (ti < targets.length) {
      // Missed it (passed by, or circling it, with no foot on it): move on to the next target.
      if (dist > minDist + 120 * S || since > FPS * 7) { ti++; minDist = Infinity; since = 0; continue; }
      minDist = Math.min(minDist, dist);
      since++;
    }
    let diff = wrapDeg(((Math.atan2(dy, dx) - sim.angle) * 180) / Math.PI) * (Math.PI / 180);
    // Turn harder when close, so a near target is not orbited.
    sim.angle += diff * 0.05;
    const planted = legs.filter((l) => !l.step).length / legs.length;
    const thrust = speed * (0.45 + planted * 0.75);
    sim.x += Math.cos(sim.angle) * thrust;
    sim.y += Math.sin(sim.angle) * thrust;

    let g0 = legs.some((l) => l.step && l.group === 0), g1 = legs.some((l) => l.step && l.group === 1);
    let balance = 0;
    for (const l of legs) {
      const ideal = toW(l.rx, l.ry);
      const err = Math.hypot(ideal.x - l.fx, ideal.y - l.fy);
      if (!l.step) {
        balance += Math.sign(l.hy) * 0.008;
        const busy = l.group === 0 ? g1 : g0;
        if ((err > K.trig * S && !busy) || err > K.trig * S * 1.45) {
          l.step = true; l.t = 0; l.sx = l.fx; l.sy = l.fy;
          l.tx = ideal.x + Math.cos(sim.angle) * K.lead * S;
          l.ty = ideal.y + Math.sin(sim.angle) * K.lead * S;
          if (ti < targets.length) {
            const T = targets[ti];
            const hip = toW(l.hx, l.hy);
            if (Math.hypot(l.tx - T.x, l.ty - T.y) < SNAP * S && Math.hypot(hip.x - T.x, hip.y - T.y) < (l.l1 + l.l2) * 0.9) {
              l.tx = T.x; l.ty = T.y; l.snap = ti;
            }
          }
          if (l.group === 0) g0 = true; else g1 = true;
        }
      } else {
        l.t += K.swing;
        if (l.t >= 1) {
          l.step = false; l.fx = l.tx; l.fy = l.ty; l.lift = 0;
          if (l.snap >= 0 && l.snap === ti) { taps.push({ t: f / FPS, i: ti, x: l.fx, y: l.fy }); ti++; minDist = Infinity; since = 0; }
          l.snap = -1;
        } else {
          const e = l.t * l.t * (3 - 2 * l.t);
          l.fx = l.sx + (l.tx - l.sx) * e; l.fy = l.sy + (l.ty - l.sy) * e;
          l.lift = Math.sin(l.t * Math.PI) * K.lift * S;
        }
      }
    }
    const pulse = g0 ? 1 : g1 ? -1 : 0;
    const sway = pulse * 0.03 + balance;
    const bx = -Math.sin(sim.angle) * pulse * 2 * S, by = Math.cos(sim.angle) * pulse * 2 * S;
    const ang = sim.angle + sway;
    rec.x.push(sim.x + bx); rec.y.push(sim.y + by); rec.a.push((ang * 180) / Math.PI);
    legs.forEach((l, i) => {
      const hip = toW(l.hx, l.hy, sim.x + bx, sim.y + by, ang);
      // A lifted foot is drawn a little up-screen, like the reference, to read as height.
      const fx = l.fx, fy = l.fy - l.lift;
      const { kx, ky } = ik(hip.x, hip.y, fx, fy, l.l1, l.l2, l.bend);
      const a1 = Math.atan2(ky - hip.y, kx - hip.x);
      const a2 = Math.atan2(fy - ky, fx - kx);
      rec.legs[i].f.push(wrapDeg(((a1 - ang) * 180) / Math.PI));
      rec.legs[i].t.push(wrapDeg(((a2 - a1) * 180) / Math.PI));
    });
  }
  unwrap(rec.a);
  rec.legs.forEach((c) => { unwrap(c.f); unwrap(c.t); });
  return { kind, S, legs, rec, taps, dur: rec.x.length / FPS };
}

// Paint that a shadow copy can override with one variable.
const P = (fill, stroke = 'none', sw = 0, extra = '') => `style="fill:${fill === 'none' ? 'none' : `var(--k,${fill})`};stroke:${stroke === 'none' ? 'none' : `var(--k,${stroke})`}"${sw ? ` stroke-width="${sw}"` : ''}${extra ? ` ${extra}` : ''}`;

function bodyShapes(kind, ctx) {
  const { loop } = ctx;
  if (kind === 'spider') {
    // A Brazilian salmon-pink tarantula seen from above: hairy dark brown body and legs,
    // pink hair bands on the legs, a big furred abdomen, a small eye mound, chelicerae, palps.
    const abd = loop(2.6, [[0, 'transform:rotate(-2.5deg)'], [1.3, 'transform:rotate(2.5deg)'], [2.6, 'transform:rotate(-2.5deg)']], 'ease-in-out', 'transform-origin:-14px 0px;');
    const palp = (s) => loop(1.4, [[0, `transform:rotate(${-4 * s}deg)`], [0.7, `transform:rotate(${5 * s}deg)`], [1.4, `transform:rotate(${-4 * s}deg)`]], 'ease-in-out', `transform-origin:30px ${9 * s}px;`);
    const rearHairs = Array.from({ length: 15 }, (_, i) => {
      const a = Math.PI * (0.62 + (i / 14) * 0.76);
      const x1 = -46 + Math.cos(a) * 36, y1 = Math.sin(a) * 28, x2 = -46 + Math.cos(a) * 47, y2 = Math.sin(a) * 37;
      return `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`;
    }).join('');
    const striae = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      return `M${r2(6 + Math.cos(a) * 4)} ${r2(Math.sin(a) * 3.5)}L${r2(8 + Math.cos(a) * 19)} ${r2(Math.sin(a) * 16)}`;
    }).join('');
    const palpSvg = (s) => `<g class="${palp(s)}"><path d="M 30 ${9 * s} Q 44 ${16 * s} 56 ${22 * s}" ${P('none', '#5A4436', 9, 'stroke-dasharray=".7 2.1"')}/><path d="M 30 ${9 * s} Q 44 ${16 * s} 56 ${22 * s}" ${P('none', '#2A211B', 5.5, 'stroke-linecap="round"')}/><path d="M 47 ${17.5 * s} L 52 ${20 * s}" ${P('none', '#D9907A', 6, 'stroke-opacity=".85"')}/><ellipse cx="57" cy="${22.5 * s}" rx="3.6" ry="3" ${P('#1A1411')}/></g>`;
    return `${palpSvg(-1)}${palpSvg(1)}
<g class="${abd}"><path d="${rearHairs}" ${P('none', '#C98872', 1.1, 'stroke-opacity=".55" stroke-linecap="round"')}/>
<ellipse cx="-46" cy="0" rx="41" ry="33" ${P('none', '#5A4436', 6, 'stroke-dasharray=".7 2.2"')}/>
<ellipse cx="-46" cy="0" rx="38" ry="30" ${P('url(#cr-tar-abd)', '#3A2D25', 1.4)}/>
<path d="M -76 0 Q -60 -5 -40 -3 Q -26 -2 -14 0 Q -26 2 -40 3 Q -60 5 -76 0 Z" ${P('#120E0B', 'none', 0, 'fill-opacity=".55"')}/>
<path d="M -70 -11 L -62 -6 L -54 -11 M -70 11 L -62 6 L -54 11 M -58 -15 L -50 -9 L -42 -15 M -58 15 L -50 9 L -42 15" ${P('none', '#140F0C', 1.6, 'stroke-opacity=".7" stroke-linejoin="round"')}/>
<ellipse cx="-34" cy="-9" rx="14" ry="6" ${P('#8C6A58', 'none', 0, 'fill-opacity=".14"')}/></g>
<ellipse cx="-14" cy="0" rx="6" ry="5" ${P('#1A1411')}/>
<ellipse cx="9" cy="0" rx="27.5" ry="24" ${P('none', '#6B5444', 4.5, 'stroke-dasharray=".7 2"')}/>
<ellipse class="c-core" cx="9" cy="0" rx="25" ry="21.5" ${P('url(#cr-tar-car)', '#3A2D25', 1.4)}/>
<path d="${striae}" ${P('none', '#140F0C', 1.5, 'stroke-opacity=".75" stroke-linecap="round"')}/>
<ellipse cx="6" cy="0" rx="3.4" ry="2.2" ${P('#0E0B09')}/>
<ellipse cx="38" cy="-6" rx="9" ry="6.2" ${P('#1C1612', '#3A2D25', 1)}/><ellipse cx="38" cy="6" rx="9" ry="6.2" ${P('#1C1612', '#3A2D25', 1)}/>
<path d="M 44 -9 Q 48 -6 47 -2 M 44 9 Q 48 6 47 2" ${P('none', '#D9907A', 2.2, 'stroke-opacity=".8" stroke-linecap="round"')}/>
<ellipse cx="27" cy="0" rx="4.6" ry="4" ${P('#1A1411')}/>
<circle cx="28.5" cy="-1.5" r="1.3" ${P('#050403')}/><circle cx="28.5" cy="1.5" r="1.3" ${P('#050403')}/><circle cx="28.2" cy="-1.9" r=".45" ${P('#F4E9E1')}/><circle cx="28.2" cy="1.1" r=".45" ${P('#F4E9E1')}/>
<circle cx="25.5" cy="-3.4" r=".8" ${P('#050403')}/><circle cx="25.5" cy="3.4" r=".8" ${P('#050403')}/>`;
  }  if (kind === 'scorpion') {
    const claw = (s) => ctx.loop(1.6, [[0, `transform:rotate(${3.5 * s}deg)`], [0.8, `transform:rotate(${-3.5 * s}deg)`], [1.6, `transform:rotate(${3.5 * s}deg)`]], 'ease-in-out', `transform-origin:24px ${12 * s}px;`);
    const plates = [[18, 18, 17], [6, 16, 18.5], [-6, 15, 18], [-18, 14, 16.5], [-29, 12, 14]];
    const tail = [0, 1, 2, 3, 4].map((i) => {
      const amp = 9 * 1.4 * ((i + 1) / 5);
      const cls = ctx.loop(1.3, [[0, `transform:translateY(${-amp}px)`], [0.65, `transform:translateY(${amp}px)`], [1.3, `transform:translateY(${-amp}px)`]], 'ease-in-out', `animation-delay:${-i * 0.06}s;`);
      return `<ellipse class="${cls}" cx="${-36 - i * 13}" cy="0" rx="${12 - i}" ry="${r2(9 - i * 0.8)}" ${P('#1e293b', '#F5B526', 1.6)}/>`;
    }).join('');
    const sting = ctx.loop(1.3, [[0, 'transform:translate(-101px,-13.5px) rotate(-20deg)'], [0.65, 'transform:translate(-101px,13.5px) rotate(-20deg)'], [1.3, 'transform:translate(-101px,-13.5px) rotate(-20deg)']], 'ease-in-out', 'animation-delay:-.3s;');
    return `<g class="${claw(-1)}"><path d="M 24 -12 Q 44 -34 62 -22" ${P('none', '#33435C', 9, 'stroke-linecap="round"')}/><path d="M 60 -22 Q 86 -34 98 -16 Q 78 -14 60 -19 Z" ${P('url(#cr-sc-claw)', '#F5B526', 1.6)}/><path d="M 62 -19 Q 84 -8 96 -14 Q 78 -14 62 -19 Z" ${P('#1e293b', '#fbbf24', 1.4)}/></g>
<g class="${claw(1)}"><path d="M 24 12 Q 44 34 62 22" ${P('none', '#33435C', 9, 'stroke-linecap="round"')}/><path d="M 60 22 Q 86 34 98 16 Q 78 14 60 19 Z" ${P('url(#cr-sc-claw)', '#F5B526', 1.6)}/><path d="M 62 19 Q 84 8 96 14 Q 78 14 62 19 Z" ${P('#1e293b', '#fbbf24', 1.4)}/></g>
${tail}
<g class="${sting}"><ellipse cx="0" cy="0" rx="10" ry="7" ${P('#1e293b', '#fbbf24', 1.6)}/><path d="M 8 -3 Q 24 -6 28 4 Q 16 2 8 3 Z" ${P('#fef08a', '#F5B526', 1.2)}/></g>
${plates.map(([cx, rx, ry], i) => `<ellipse ${i === 0 ? 'class="c-core" ' : ''}cx="${cx}" cy="0" rx="${rx}" ry="${ry}" ${P('url(#cr-sc-chitin)', '#d97706', 1.6)}/>`).join('')}
<circle cx="24" cy="-4" r="2.2" ${P('#fef08a')}/><circle cx="24" cy="4" r="2.2" ${P('#fef08a')}/>`;
  }
  // lizard
  const tail = Array.from({ length: 14 }, (_, i) => {
    const t = i / 13;
    const r = Math.max(1.8, 11 * (1 - t * 0.85));
    const amp = 2 + t * 14;
    const cls = ctx.loop(1.1, [[0, `transform:translateY(${-amp}px)`], [0.55, `transform:translateY(${amp}px)`], [1.1, `transform:translateY(${-amp}px)`]], 'ease-in-out', `animation-delay:${r2(-i * 0.07)}s;`);
    return `<circle class="${cls}" cx="${r2(-36 - i * 8.5)}" cy="0" r="${r2(r)}" ${P('url(#cr-liz)', i % 2 ? '#14532d' : '#4d7c0f', 0.8)}/>`;
  }).reverse().join('');
  const trunk = Array.from({ length: 6 }, (_, i) => `<circle cx="${18 - i * 9}" cy="0" r="${r2(10 + Math.sin(((i + 1) / 7) * Math.PI) * 7)}" ${P('url(#cr-liz)', i % 2 ? '#14532d' : '#4d7c0f', 1.1)}/>`).join('');
  const head = ctx.loop(2.2, [[0, 'transform:rotate(-6deg)'], [1.1, 'transform:rotate(6deg)'], [2.2, 'transform:rotate(-6deg)']], 'ease-in-out', 'transform-origin:24px 0px;');
  return `${tail}${trunk}<circle class="c-core" cx="0" cy="0" r="1" ${P('none')}/>
<path d="M -30 -3 L 20 -3 M -30 3 L 20 3" ${P('none', '#65a30d', 1, 'stroke-dasharray="2 4" stroke-opacity=".6"')}/>
<g class="${head}"><g transform="translate(24 0)"><path d="M -8 -14 Q 16 -16 36 0 Q 16 16 -8 14 Q -14 0 -8 -14 Z" ${P('#1a2e05', '#4d7c0f', 1.8)}/>
<path d="M 4 -9 Q 18 -6 28 0 Q 18 6 4 9" ${P('none', '#3f6212', 2)}/>
<circle cx="14" cy="-10" r="4.5" ${P('#F5B526', '#052e16', 1.2)}/><ellipse cx="14.5" cy="-10" rx="1.4" ry="3.2" ${P('#020617')}/>
<circle cx="14" cy="10" r="4.5" ${P('#F5B526', '#052e16', 1.2)}/><ellipse cx="14.5" cy="10" rx="1.4" ry="3.2" ${P('#020617')}/></g></g>`;
}

const LEG_PAINT = {
  scorpion: { femur: ['#3B4A63', 6.5], tibia: ['#2B3A52', 4.5], tarsus: ['#475569', 3.2], knee: ['#1e293b', '#F5B526'], tip: '#F5B526', kneeR: 3.4 },
  lizard: { femur: ['#1a2e05', 9], tibia: ['#365314', 6.5], tarsus: ['#365314', 5], knee: ['#1a2e05', '#4d7c0f'], tip: null, kneeR: 4.6 },
};

// One leg drawn along +x from the hip: femur, then (inside the knee group) tibia and foot.
function legShapes(kind, l, S, tN) {
  const hx = r2(l.hx), hy = r2(l.hy), kx = r2(l.hx + l.l1);
  const mid = r2(kx + l.l2 * 0.6), end = r2(kx + l.l2);
  const seg = (x1, x2, color, w) => `<line x1="${x1}" y1="${hy}" x2="${x2}" y2="${hy}" ${P('none', color, r2(w * S), 'stroke-linecap="round"')}/>`;
  if (kind === 'spider') {
    // Hairy segments: a wide dotted line under each one reads as bristles on both edges.
    const hairy = (x1, x2, w) => `<line x1="${x1}" y1="${hy}" x2="${x2}" y2="${hy}" ${P('none', '#5A4436', r2((w + 5) * S), `stroke-dasharray="${r2(0.8 * S)} ${r2(2.3 * S)}"`)}/>${seg(x1, x2, '#2A211B', w)}${seg(x1, x2, '#3E3129', w * 0.32)}`;
    const band = (x, w) => `<line x1="${r2(x)}" y1="${hy}" x2="${r2(x + 6 * S)}" y2="${hy}" ${P('none', '#D9907A', r2(w * S), 'stroke-opacity=".9"')}/>`;
    return `${hairy(hx, kx, 9.5)}
<g class="${tN}">${hairy(kx, mid, 7.5)}${band(kx + 1.5 * S, 8.6)}${hairy(mid, end, 5)}${band(mid - 3 * S, 6)}<ellipse cx="${end}" cy="${hy}" rx="${r2(4.2 * S)}" ry="${r2(3.2 * S)}" ${P('#1A1411')}/></g>
<circle cx="${kx}" cy="${hy}" r="${r2(5.4 * S)}" ${P('#2A211B')}/>`;
  }
  const LP = LEG_PAINT[kind];
  const toes = kind === 'lizard'
    ? [-2, -1, 0, 1, 2].map((tt) => { const a = tt * 0.36; return `<line x1="${end}" y1="${hy}" x2="${r2(end + Math.cos(a) * 11 * S)}" y2="${r2(hy + Math.sin(a) * 11 * S)}" ${P('none', '#84cc16', 2.2 * S, 'stroke-linecap="round"')}/>`; }).join('')
    : `<circle cx="${end}" cy="${hy}" r="${r2(2.6 * S)}" ${P(LP.tip)}/>`;
  const tars = r2(kx + l.l2 * 0.72);
  return `${seg(hx, kx, LP.femur[0], LP.femur[1])}
<g class="${tN}">${seg(kx, tars, LP.tibia[0], LP.tibia[1])}${seg(tars, end, LP.tarsus[0], LP.tarsus[1])}${toes}</g>
<circle cx="${kx}" cy="${hy}" r="${r2(LP.kneeR * S)}" ${P(LP.knee[0], LP.knee[1], r2(1.2 * S))}/>`;
}

// Keyframes for one baked walk placed at `t0` inside a loop of CL seconds.
// `view` places it in one picture of a taller page: the page point (x, y) is the picture's
// top-left, `u` is picture units per page unit, and `rect` is the picture in page units.
// Only the stretch of the walk that can be seen in that picture gets keyframes.
export function render(walk, t0, CL, ctx, idx, view = null) {
  const { css, pct } = ctx;
  const { kind, S, legs, rec } = walk;
  const N = rec.x.length;
  let i0 = 0, i1 = N - 1;
  if (view) {
    const M = Math.max(...legs.map((l) => Math.hypot(l.hx, l.hy) + l.l1 + l.l2)) + 40 * S;
    const [rx, ry, rw, rh] = view.rect;
    let first = -1, last = -1;
    for (let i = 0; i < N; i++) {
      if (rec.x[i] > rx - M && rec.x[i] < rx + rw + M && rec.y[i] > ry - M && rec.y[i] < ry + rh + M) { if (first < 0) first = i; last = i; }
    }
    if (first < 0) return '';
    i0 = Math.max(0, first - 1); i1 = Math.min(N - 1, last + 1);
  }
  const time = (i) => t0 + i / FPS;
  const kf = (name, keep, val) => {
    const parts = [`0%{${val(i0)}}`];
    for (let i = i0; i <= i1; i++) if (keep[i] || i === i0 || i === i1) parts.push(`${pct(time(i), CL)}{${val(i)}}`);
    parts.push(`100%{${val(i1)}}`);
    css(`@keyframes ${name}{${parts.join('')}}`);
  };
  const kx = simplify(rec.x, 1.0), ky = simplify(rec.y, 1.0), ka = simplify(rec.a, 0.8);
  const kb = kx.map((v, i) => v | ky[i] | ka[i]);
  const bodyName = `cb${idx}`;
  kf(bodyName, kb, (i) => `translate:${r1(rec.x[i])}px ${r1(rec.y[i])}px;rotate:${r1(rec.a[i])}deg`);
  css(`.${bodyName}{animation:${bodyName} ${CL}s linear infinite}`);
  const legSvg = legs.map((l, li) => {
    const fN = `cf${idx}_${li}`, tN = `ct${idx}_${li}`;
    kf(fN, simplify(rec.legs[li].f, 1.6), (i) => `rotate:${r1(rec.legs[li].f[i])}deg`);
    kf(tN, simplify(rec.legs[li].t, 1.6), (i) => `rotate:${r1(rec.legs[li].t[i])}deg`);
    css(`.${fN}{transform-origin:${r2(l.hx)}px ${r2(l.hy)}px;animation:${fN} ${CL}s linear infinite}.${tN}{transform-origin:${r2(l.hx + l.l1)}px ${r2(l.hy)}px;animation:${tN} ${CL}s linear infinite}`);
    return `<g class="${fN}">${legShapes(kind, l, S, tN)}</g>`;
  }).join('\n');
  const frameId = `cr-frame-${idx}`;
  const inner = `<g class="flee-wrap"><g transform="translate(${r2(9 * S)} ${r2(14 * S)})" opacity=".42"><g class="${bodyName}"><use href="#${frameId}" style="--k:#000"/></g></g>
<g class="${bodyName}"><g id="${frameId}">${legSvg}<g transform="scale(${S})">${bodyShapes(kind, ctx)}</g></g></g></g>`;
  return view ? `<g transform="scale(${r2(view.u)}) translate(${r2(-view.x)} ${r2(-view.y)})">${inner}</g>` : inner;
}
export const CREATURE_DEFS = `<radialGradient id="cr-tar-abd" cx="40%" cy="38%" r="65%"><stop offset="0%" stop-color="#4E3D32"/><stop offset="50%" stop-color="#2A211B"/><stop offset="88%" stop-color="#17120F"/><stop offset="100%" stop-color="#0D0A08"/></radialGradient>
<radialGradient id="cr-tar-car" cx="45%" cy="42%" r="62%"><stop offset="0%" stop-color="#5E4B3E"/><stop offset="60%" stop-color="#2E241D"/><stop offset="100%" stop-color="#15110E"/></radialGradient>
<radialGradient id="cr-sc-chitin" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#2b3a52"/><stop offset="45%" stop-color="#0f172a"/><stop offset="85%" stop-color="#020617"/><stop offset="100%" stop-color="#000"/></radialGradient>
<linearGradient id="cr-sc-claw" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#3b4a63"/><stop offset="50%" stop-color="#0f172a"/><stop offset="100%" stop-color="#020617"/></linearGradient>
<radialGradient id="cr-liz" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#4d7c0f"/><stop offset="55%" stop-color="#1a2e05"/><stop offset="100%" stop-color="#091302"/></radialGradient>`;
