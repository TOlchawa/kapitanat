# Strona startowa gry (landing)

Osobna strona z opisem gry, animowaną prezentacją możliwości, filmem z manewru i dużym przyciskiem **START** (2026-12-09, na prośbę użytkowniczki).
Zwykły HTML, CSS i JavaScript bez bibliotek i bez budowania po stronie przeglądarki (jedyne zasoby z sieci to czcionki Google, te same co w grze).

## Pliki

- `index.template.html`: cała strona (style i skrypty w środku); znaczniki `{{…}}` podstawia `build.mjs`.
- `build.mjs`: składa stronę; dane bierze z modułów gry, więc strona pokazuje to samo co gra: sylwetki 17 statków z `art.mjs` (w skali długości z `sim.mjs`), lądy z `world/world-land.json` (uproszczone Douglasem–Peuckerem do ok. 50 KB), szlaki Gdynia → Singapur i Nowy Jork → Los Angeles z `lanePath` (`voyages.mjs`), porty z `ports.json`, rangi z `prestige.mjs`.
- `assets/`: `film.mp4` (Pireus, Panamax, ×30; 480×832, 13,8 s, H.264 yuv420p z faststart, 336 KB po przekodowaniu z 1,3 MB), `poster.jpg`, zrzuty gry w WebP (`swiat`, `most`, `telefon`, `gratulacje`, `holownik-2d`, `holownik-3d`, `powtorka`, `eksport`; od 2026-12-13 `mostek-3d` 1280×800 i `lornetka` 420×420, kadr okrągłej wstawki, z gry: PCTC w Hamburgu na wyjściu z portu, Playwright na SwiftShader) oraz `realizm.webp` (przykładowy realistyczny kadr dostarczony przez użytkowniczkę, 560×974, 73 KB; pokazany w ramce „Na marginesie” pod filmem).
- `keys.mjs`: wyciąga teksty strony do tłumaczenia (`i18n-keys.json`).
- `landing.test.mjs`: test przeglądarkowy (Playwright), ok. 150 sprawdzeń (strona po polsku, a język, liczby, START, przełącznik i pasek nawigacji także po angielsku, francusku i niemiecku).

## Budowanie i test

```
node ../build.mjs && node ../make-site.mjs      # gra → ../site/index.html (opcjonalnie)
node build.mjs                                   # strona → ../site/start/ (site/ jest w .gitignore); jeśli gra jest zbudowana, jej kopia trafia do start/gra/index.html
GAME_URL=https://memoritta.com/gry/kapitanat/ node build.mjs   # START prowadzi pod podany adres (np. do podglądu jako artefakt)
node landing.test.mjs                            # wymaga /opt/node-tools/node_modules/playwright; film sprawdza w /usr/bin/google-chrome (kodek H.264)
```

Folder `../site/start/` jest gotowym drzewem do wdrożenia: strona startowa w `index.html`, zasoby w `assets/`, gra w `gra/index.html`
(bajt w bajt ta sama strona co dotąd pod `/gry/kapitanat/`: `localStorage` jest przypisany do domeny, nie do ścieżki, więc zapisy kariery i ustawienia zostają).

## Co jest na stronie

Hero z miniaturą symulatora (model Nomoto: bezwładność, ster z ograniczeniem prędkości, kontury predykcji 30/60/90 s, tempo ×30; statek skręca w stronę kursora lub dotyku), przycisk START,
cztery kroki gry, „Czy wiesz?” (droga hamowania VLCC ≈ 5 km wg modelu), pokaz ośmiu możliwości (zakładki, samoczynnie co 9 s, strzałki i Home/End), 17 statków w skali długości
(przeciąganie), 12 rang, animowana mapa rejsów (kadr przybliża się do trasy, kanał, strefy piratów), film z kroków eksportu powtórki z niezobowiązującą ramką „Film zawsze można ulepszyć do bardziej realistycznego” (kadr z gry obok przykładu realistycznego), uczciwe ograniczenia, drugi START.
Respektuje `prefers-reduced-motion` (hero to nieruchomy kadr, brak pulsowania, trasa od razu cała); film ładuje się dopiero po zbliżeniu i gra tylko w widoku.

## Wersje językowe

Strona jest po polsku, angielsku, francusku i niemiecku (przełącznik w pasku nawigacji, `?lang=`, zapamiętany wybór wspólny z grą, język przeglądarki). Statyczny HTML tłumaczy przejście po DOM (`kapStatic`), teksty z danych
(nazwy statków, kanałów, portów, rang) i dynamiczne napisy (mapa rejsów, rangi) przechodzą przez `__()`. Przycisk START dostaje `?lang=`. Klucze: `node keys.mjs` → `i18n-keys.json`, potem `node ../i18n/extract.mjs --write`
i `node ../i18n/tr.mjs list`/`apply`/`check` (opis w `../../docs/wersje-jezykowe.md`). Zrzuty ekranu i film pokazują polski interfejs (w innych językach strona mówi o tym wprost).

## Dopisywanie

Nowa możliwość: kolejna para `<button class="tab">` + `<div class="panel">` w `#show` (indeksy `t0…`, `p0…` muszą być kolejne), zrzut do `assets/`. Nowy statek: wpis w `SHIPS` w `build.mjs` (klucz z `art.mjs`, nazwa, długość z `sim.mjs`).
Inny przykład realistyczny: podmień `assets/realizm.webp` (ok. 560 px szerokości, stosunek jak w filmie 480×832; `Image.resize` + zapis WebP q72). Nowy film: podmień `assets/film.mp4` i `poster.jpg` (`ffmpeg -vf "scale=in_range=full:out_range=limited,format=yuv420p" -c:v libx264 -crf 24 -preset veryslow -movflags +faststart -an`).
