// Haelt die Content-Security-Policy und SHA256SUMS.txt zur Spieldatei passend. Ohne Abhaengigkeiten.
//   node tools/csp.mjs pruefen     meldet Abweichungen (Exit 1)
//   node tools/csp.mjs schreiben   rechnet Skript-/Stil-Hashes und Pruefsummen neu
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const b64 = text => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
const META = /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(")/;

export function inlineHashes(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => b64(m[1]));
}
export function expectedPolicy(html) {
  const policy = html.match(META)?.[2];
  if (!policy) throw Error('Keine Content-Security-Policy gefunden');
  return policy.split(';').map(part => {
    const name = part.trim().split(/\s+/)[0];
    const tag = {'script-src': 'script', 'style-src': 'style'}[name];
    return tag ? ` ${name} ${inlineHashes(html, tag).join(' ')}` : part;
  }).join(';').trim();
}
export const currentPolicy = html => html.match(META)?.[2];
export const gameFiles = () => readdirSync(ROOT).filter(f => /^NIGIN_VegetationLab_R[\d_]+\.html$/.test(f)).sort();
export const sums = () => gameFiles().map(f => `${createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex')}  ${f}\n`).join('');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const write = process.argv[2] === 'schreiben';
  let bad = 0;
  for (const f of [...gameFiles(), 'index.html']) {
    const path = join(ROOT, f), html = readFileSync(path, 'utf8'), want = expectedPolicy(html);
    if (want === currentPolicy(html)) { console.log(`ok       ${f}`); continue; }
    if (write) { writeFileSync(path, html.replace(META, (_, a, __, c) => a + want + c)); console.log(`erneuert ${f}`); }
    else { console.error(`FEHLER   ${f}: CSP passt nicht zum Inhalt`); bad++; }
  }
  const path = join(ROOT, 'SHA256SUMS.txt');
  if (write) writeFileSync(path, sums());
  else if (readFileSync(path, 'utf8') !== sums()) { console.error('FEHLER   SHA256SUMS.txt'); bad++; }
  process.exitCode = bad ? 1 : 0;
}
