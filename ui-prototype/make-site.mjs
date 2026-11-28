// Składa samodzielną stronę do wdrożenia na zwykły serwer WWW: site/index.html (jeden plik).
// Artefakt (mostek.html) jest fragmentem bez <html>, więc owijamy go dokumentem z doctype, tytułem i viewportem.
// Phaser ładuje się z jsDelivr (przypięta wersja 4.2.1), więc strona wymaga dostępu do internetu.
// Użycie: node build.mjs && node make-site.mjs
import fs from 'fs';
const dir = new URL('.', import.meta.url);
const body = fs.readFileSync(new URL('./mostek.html', dir), 'utf8');
const head = '<!doctype html><html lang="pl"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<meta name="description" content="Kapitanat: prowadź statek do portu, z portu i przez kanały. Symulator manewrów portowych w przeglądarce.">' +
  '<title>Kapitanat</title>' +
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';
fs.mkdirSync(new URL('./site/', dir), { recursive: true });
fs.writeFileSync(new URL('./site/index.html', dir), head + body + '</body></html>');
console.log('zapisano site/index.html', ((head.length + body.length) / 1024).toFixed(1) + ' KB');
