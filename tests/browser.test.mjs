// Bedienung und Darstellung im echten Chromium:  node --test tests/browser.test.mjs   (braucht das Paket "playwright")
import test, {after, before} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT} from '../tools/csp.mjs';

let chromium; try { ({chromium} = createRequire(import.meta.url)('playwright')); } catch { /* unten gemeldet */ }
if (!chromium && process.env.CI) throw Error('playwright fehlt');
const opt = chromium ? {} : {skip: 'playwright nicht installiert'};
const URL_ = pathToFileURL(join(ROOT, process.env.LAB_FILE || 'NIGIN_VegetationLab_R18_4_1.html')).href;
let browser;
before(async () => { if (chromium) browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); });
after(() => browser?.close());

async function open(options = {}) {
  const context = await browser.newContext({viewport: {width: 1000, height: 640}, ...options}), page = await context.newPage(), problems = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push('Netz: ' + r.url()); });
  await page.addInitScript(() => { window.__NIGIN_VEGETATION_QA__ = 'LOCAL_TEST_ONLY'; });
  await page.goto(URL_); await page.waitForFunction(() => window.__NIGIN_VEG_TEST);
  return {page, problems, close: () => context.close()};
}
const press = (page, selector) => page.evaluate(s => document.querySelector(s).click(), selector);
const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40)))));

test('alle 18 Szenen laufen ohne Fehler, ohne Netz und ohne CSP-Verstoss', opt, async () => {
  const {page, problems, close} = await open({viewport: {width: 640, height: 480}});
  await page.evaluate(() => { window.__NIGIN_VEG_TEST.state.paused = true; });
  for (const view of ['photo', 'cpu', 'live']) { await press(page, `[data-view=${view}]`);
    for (const biome of ['wheat', 'meadow']) for (const n of [1, 24, 216]) {
      await press(page, `[data-biome=${biome}]`); await press(page, `[data-count="${n}"]`); await settle(page);
      assert.equal(await page.evaluate(() => window.__NIGIN_VEG_TEST.state.view), view);
    } }
  assert.deepEqual(problems, []); await close();
});

test('2.5D zeichnet von hinten nach vorn', opt, async () => {
  const {page, close} = await open(); await press(page, '[data-view=cpu]'); await settle(page);
  for (const yaw of [.76, 2.4, -1.3]) {
    const wrong = await page.evaluate(yaw => { const T = window.__NIGIN_VEG_TEST; T.state.yaw = yaw; T.drawCPU();
      const s = Math.sin(yaw), c = Math.cos(yaw), d = T.cpuEngine.sorted.map(p => p.x * s + p.z * c); return d.filter((v, i) => i && v < d[i - 1]).length; }, yaw);
    assert.equal(wrong, 0);
  }
  await close();
});

test('WebGL und 2.5D biegen denselben Halm gleich; Halme werden im Wind nicht laenger', opt, async () => {
  const {page, close} = await open();
  const r = await page.evaluate(() => {
    const T = window.__NIGIN_VEG_TEST, gl = document.createElement('canvas').getContext('webgl2'), p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, T.plantVS], [gl.FRAGMENT_SHADER, T.plantFS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.transformFeedbackVaryings(p, ['wpos'], gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const out = gl.createBuffer(); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, out); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 72 * 12, gl.DYNAMIC_READ); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
    const u = n => gl.getUniformLocation(p, n);
    const points = (d, wheat) => { const f = T.windFrame(); gl.useProgram(p); gl.uniform1f(u('wheat'), wheat); gl.uniform1f(u('uWind'), f.w); gl.uniform2fv(u('uWindDir'), f.dir); gl.uniform4fv(u('uPhase'), f.phase); gl.uniform3fv(u('uLag'), f.lag);
      gl.vertexAttrib4f(0, d[0], d[1], d[2], d[3]); gl.vertexAttrib4f(1, d[4], d[5], d[6], d[7]);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out); gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, 72); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, out); const a = new Float32Array(216); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, a); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      return i => [a[3 * i], a[3 * i + 1], a[3 * i + 2]]; };
    const mid = (g, i, j) => g(i).map((v, k) => (v + g(j)[k]) / 2), dist = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
    let parity = 0, stretch = 0, bad = 0;
    for (const wind of [.5, 4.2, 12]) for (const angle of [0, 27, 200]) {
      Object.assign(T.state, {wind, windAngle: angle}); T.windReset(); T.windAdvance(37.5);
      const plants = T.makePlants(T.makeCells(24), 'wheat', 4), grass = T.makePlants(T.makeCells(24), 'meadow', 4);
      for (let i = 0; i < plants.length; i += 8) {
        const d = plants.subarray(i, i + 8), g = points(d, 1), neck = mid(g, 10, 11);
        const b = T.windBend(d[0], d[1], d[4], 'wheat', T.windFrame()), k = b.angle / T.WIND.turn.wheat, x = b.x * k + .013 * Math.cos(d[5]), z = b.z * k + .013 * Math.sin(d[5]), m = Math.hypot(x, z), [s, y] = T.arcChord(.79 * d[2], 0, m * T.WIND.turn.wheat);
        parity = Math.max(parity, dist(neck, [d[0] + x / m * s, y, d[1] + z / m * s]));
        const e = grass.subarray(i, i + 8), line = () => { const q = points(e, 0); for (let v = 0; v < 72; v++) if (!q(v).every(Number.isFinite)) bad++; const c = [mid(q, 0, 1), mid(q, 4, 5), mid(q, 10, 11), mid(q, 16, 17), mid(q, 22, 23)]; return c.slice(1).reduce((L, v, n) => L + dist(v, c[n]), 0); };
        const windy = line(), w = T.state.wind; T.state.wind = 0; const calm = line(); T.state.wind = w; stretch = Math.max(stretch, Math.abs(windy / calm - 1));
      }
    }
    return {parity, stretch, bad};
  });
  assert.equal(r.bad, 0); /* GLSL-sin darf bis 2^-11 abweichen */ assert.ok(r.parity < 1e-3, `Abstand ${r.parity} m`); assert.ok(r.stretch < .01, `Dehnung ${r.stretch}`); await close();
});

test('Tastatur: Kamera in 2.5D und 3D, Fokusansicht, abschaltbare Einzeltasten', opt, async () => {
  const {page, close} = await open(); const state = () => page.evaluate(() => { const {yaw, zoom, paused} = window.__NIGIN_VEG_TEST.state; return {yaw, zoom, paused, focus: document.querySelector('#app').classList.contains('r9FocusMode')}; });
  for (const [view, id] of [['cpu', '#cpu'], ['live', '#gl']]) {
    await press(page, `[data-view=${view}]`); await page.focus(id); const a = await state();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('+'); const b = await state(); assert.ok(b.yaw > a.yaw && b.zoom < a.zoom, view);
    await page.keyboard.press('f'); assert.equal((await state()).focus, true); await page.keyboard.press('Escape'); assert.equal((await state()).focus, false);
    await page.keyboard.press('0');
  }
  await page.evaluate(() => { document.querySelector('#keyShortcuts').checked = false; document.activeElement.blur(); });
  const before_ = await state(); await page.keyboard.press('f'); await page.keyboard.press(' '); assert.deepEqual(await state(), before_); await close();
});

test('Bedienelemente sind nirgends verdeckt und mindestens 24 px gross', opt, async () => {
  for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 568], [844, 390]]) {
    const {page, close} = await open({viewport: {width, height}}); await press(page, '[data-view=cpu]'); await settle(page);
    const bad = await page.evaluate(() => [...document.querySelectorAll('button,input,select,summary')].filter(e => e.checkVisibility() && !e.closest('#nx-dialog,.r8Inside')).flatMap(e => {
      const r = e.getBoundingClientRect(), name = e.id || e.textContent.trim(), x = r.x + r.width / 2, y = r.y + r.height / 2, out = [];
      if (r.width < 23.9 || r.height < 23.9) out.push(`${name} klein ${r.width}x${r.height}`);
      if (x > 0 && y > 0 && x < innerWidth && y < innerHeight) { const hit = document.elementFromPoint(x, y); if (hit !== e && !e.contains(hit)) out.push(`${name} verdeckt von ${hit?.id || hit?.className || hit?.tagName}`); }
      return out; }));
    assert.deepEqual(bad, [], `${width}x${height}`); await close();
  }
});

test('Haupt-Renderer uebersteht Kontextverlust; reduzierte Bewegung startet angehalten', opt, async () => {
  const {page, close} = await open({reducedMotion: 'reduce'});
  assert.equal(await page.evaluate(() => window.__NIGIN_VEG_TEST.state.paused), true);
  const status = await page.evaluate(async () => { const T = window.__NIGIN_VEG_R11_TEST; await T.r11RunMain(); return [T.r11Main.last.status, T.r11Main.last.errors, T.engine.gl.getContextAttributes().premultipliedAlpha]; });
  assert.deepEqual(status, ['LOCAL_MAIN_RENDERER_PASS', [], true]); await close();
});
