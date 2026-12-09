// Wyciąga teksty strony startowej do tłumaczenia → landing/i18n-keys.json (potem: node ../i18n/extract.mjs --write, node ../i18n/tr.mjs list).
// Trzy źródła: (1) drzewo DOM zbudowanej strony (to samo przejście, które tłumaczy: kapStatic w trybie zbierania),
// (2) teksty z danych (nazwy statków, kanałów, portów, rang; build.mjs zapisuje je przy LANDING_KEYS_OUT), (3) wywołania __('…') w szablonie.
// Użycie (z folderu landing):  node keys.mjs
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-keys-'));
execFileSync('node', [path.join(here, 'build.mjs')], { cwd: here, stdio: 'pipe', env: { ...process.env, OUT_DIR: path.join(tmp, 'out'), LANDING_KEYS_OUT: path.join(tmp, 'data.json'), GAME_URL: 'gra/' } });
const keys = new Set(JSON.parse(fs.readFileSync(path.join(tmp, 'data.json'), 'utf8')));

const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: 'pl-PL', viewport: { width: 1440, height: 900 } })).newPage();
await page.addInitScript(() => { globalThis.__kapCollect = new Set(); });
await page.route('**/*', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
await page.goto('file://' + path.join(tmp, 'out', 'index.html'));
await page.waitForTimeout(800);
for (const k of await page.evaluate(() => [...globalThis.__kapCollect])) keys.add(k);
await browser.close();

const tpl = fs.readFileSync(path.join(here, 'index.template.html'), 'utf8');
for (const m of tpl.matchAll(/__\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g)) keys.add(new Function('return ' + m[1])());

const out = [...keys].filter((k) => /\p{L}/u.test(k)).sort((a, b) => a.localeCompare(b, 'pl'));
fs.writeFileSync(path.join(here, 'i18n-keys.json'), JSON.stringify(out, null, 1) + '\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('zapisano landing/i18n-keys.json:', out.length, 'kluczy');
