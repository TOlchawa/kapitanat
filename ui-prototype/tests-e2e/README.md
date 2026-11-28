# Testy przeglądarkowe prototypu (Playwright, headless Chromium)

Skrypty, którymi sprawdzano prototyp. To testy robocze, nie zestaw CI: odwołują się do `window.__kap` (uchwyt diagnostyczny w stronie).

- `wrap.mjs`: z `mostek.html` robi `wrapped.html` z doctype (artefakt jest fragmentem bez `<html>`).
- `shot.mjs`: wspólny start (`open()`): Chromium z SwiftShader, Phaser serwowany lokalnie przez przechwycenie żądania do jsDelivr (ścieżka `PH` na górze pliku, trzeba ją ustawić na `phaser.min.js` z `npm i phaser@4.2.1`).
- `scen.mjs`, `multi.mjs`, `evalt.mjs`: scenariusze i cztery klasy statków, zgodność predyktora z symulacją.
- `contact.mjs`, `berth.mjs`: kontakt z nabrzeżem i ocena dobicia.
- `astern.mjs`: wyświetlanie ruchu wstecz.
- `compact.mjs`, `zero.mjs`: tryb kompaktowy panelu i zerowanie z ikon.
- `exit.mjs`: wykonalność scenariusza „Wyjście z portu” (skryptowy pilot, cztery statki).

Uruchamianie: `node wrap.mjs mostek.html wrapped.html && node exit.mjs` (z katalogiem roboczym w folderze z `wrapped.html`).
