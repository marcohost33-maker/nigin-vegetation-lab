// Rechenkern und Lieferumfang, ohne Browser:  node --test tests/windkern.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, currentPolicy, expectedPolicy, gameFiles, sums} from '../tools/csp.mjs';

const html = readFileSync(join(ROOT, 'NIGIN_VegetationLab_R18_4_2.html'), 'utf8');
const cut = (from, to) => { const i = html.indexOf(from); assert.ok(i >= 0, from); return html.slice(i, html.indexOf(to, i)); };
const lab = new Function(`
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),state={wind:4.2,windAngle:27,biome:'wheat'};
${cut('const R=Math.sqrt', '\n')}
${cut('function makeCells', 'const frameCache')}
${cut('const frameCache', 'const PLANT_TOP')}
${cut('const TAU=', 'const COMMON=')}
${cut('function windDirection', '\n')}
return {state,TAU,WIND,windPhase,windRates,windAdvance,windReset,windFrame,windGust,windBend,arcChord,makeCells,point,fieldFrame,R};`)();

let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const span = (a, b) => a + (b - a) * rnd();
const frame = (w, angle, seconds) => { lab.state.wind = w; lab.state.windAngle = angle; lab.windReset(); lab.windAdvance(seconds); return lab.windFrame(); };

test('CSP-Hashes und Pruefsummen passen zu den Dateien', () => {
  for (const f of [...gameFiles(), 'index.html']) { const h = readFileSync(join(ROOT, f), 'utf8'); assert.equal(currentPolicy(h), expectedPolicy(h), f); }
  assert.equal(readFileSync(join(ROOT, 'SHA256SUMS.txt'), 'utf8'), sums());
});

test('Wind ist drehinvariant: Feld und Windrichtung gemeinsam gedreht ergibt dieselbe Biegung', () => {
  for (let i = 0; i < 4000; i++) {
    const x = span(-9, 9), z = span(-9, 9), w = span(.1, 12), s = rnd(), deg = span(0, 360), a = deg * Math.PI / 180, biome = i % 2 ? 'wheat' : 'meadow';
    const p = lab.windBend(x, z, s, biome, frame(w, 0, 12.5));
    const q = lab.windBend(x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a), s, biome, frame(w, deg, 12.5));
    assert.ok(Math.abs(p.angle - q.angle) < 1e-9);
    if (p.angle > 1e-3) assert.ok(Math.hypot(p.x * Math.cos(a) - p.z * Math.sin(a) - q.x, p.x * Math.sin(a) + p.z * Math.cos(a) - q.z) < 1e-9);
  }
});

test('Windregler springt auch nach langer Laufzeit nicht', () => {
  for (const seconds of [10, 600, 1800, 86400]) {
    frame(4.2, 27, seconds); const a = lab.windFrame(); lab.state.wind = 4.3; const b = lab.windFrame();
    for (let i = 0; i < 2000; i++) { const x = span(-9, 9), z = span(-9, 9);
      assert.ok(Math.abs(lab.windGust(x, z, a.phase, a.w, a.dir) - lab.windGust(x, z, b.phase, b.w, b.dir)) <= .0143); }
  }
});

test('Aufsummierte Phasen bleiben klein und treffen nach 30 Minuten den direkten Wert', () => {
  lab.state.wind = 7; lab.windReset(); const n = 30 * 60 * 60; for (let i = 0; i < n; i++) lab.windAdvance(1 / 60);
  lab.windRates(7).forEach((r, i) => { const p = lab.windPhase[i]; assert.ok(p >= 0 && p < lab.TAU);
    const d = Math.abs(p - (1800 * r) % lab.TAU); assert.ok(Math.min(d, lab.TAU - d) < 1e-6); });
});

test('Halmbogen behaelt seine Laenge und hat keine Singularitaet', () => {
  for (const turn of [0, 1e-300, 1e-12, 9.99e-4, 1.001e-3, .3, 1.2, 2.5, -1]) {
    let length = 0, p = [0, 0]; const n = 2000;
    for (let i = 1; i <= n; i++) { const q = lab.arcChord(i / n, 0, turn * i / n); assert.ok(q.every(Number.isFinite)); length += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    assert.ok(Math.abs(length - 1) < 1e-6, `turn ${turn}: ${length}`);
  }
  // Aehre schliesst ohne Knick an: Anfangsrichtung = Endrichtung des Halms.
  const [x, y] = lab.arcChord(1e-6, .7, .3 * 1e-6); assert.ok(Math.abs(Math.atan2(x, y) - .7) < 1e-6);
});

test('Biegung ist begrenzt, ohne Wind null und friert in Boeenspitzen nicht ein', () => {
  for (const biome of ['wheat', 'meadow']) {
    assert.equal(lab.windBend(1, 2, .4, biome, frame(0, 27, 5)).angle, 0);
    const f = frame(12, 27, 0), seen = new Set(); let top = 0;
    for (let i = 0; i < 3000; i++) { const a = lab.windBend(span(-9, 9), span(-9, 9), rnd(), biome, f).angle; top = Math.max(top, a); seen.add(a.toFixed(9)); }
    assert.ok(top < Math.PI / 2 && top < lab.WIND.limit * lab.WIND.turn[biome]); assert.ok(seen.size > 2900);
  }
});

test('Felder haben 1, 24 und 216 zusammenhaengende Zellen; der Bildrahmen umschliesst sie mittig', () => {
  for (const n of [1, 24, 216]) {
    const cells = lab.makeCells(n), ids = new Set(cells.map(String)); assert.equal(ids.size, n);
    const open = [cells[0]], seen = new Set([String(cells[0])]);
    while (open.length) { const [q, r] = open.pop(); for (const [a, b] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) { const k = [q + a, r + b]; if (ids.has(String(k)) && !seen.has(String(k))) { seen.add(String(k)); open.push(k); } } }
    assert.equal(seen.size, n);
    const f = lab.fieldFrame(n); for (const [q, r] of cells) { const [x, z] = lab.point(q, r); assert.ok(Math.hypot(x - f.x, z - f.z) <= f.radius); }
  }
  assert.ok(Math.abs(lab.fieldFrame(24).x + .5373) < 1e-4); // Feldmitte liegt nicht im Ursprung
});

test('Weizenhalme schwingen im belegten Bereich von 0,5 bis 2 Hz', () => {
  const hz = lab.windRates(4.2, 'wheat')[3] / lab.TAU; assert.ok(hz >= .5 && hz <= 2, `${hz} Hz`);
  assert.equal(lab.windRates(1, 'wheat')[3], lab.windRates(12, 'wheat')[3]); // Eigenfrequenz haengt nicht vom Wind ab
});
