# Kapitanat

Gra przeglądarkowa o prowadzeniu dużych statków: manewry portowe, rejsy, kariera i ranking. Działa na komputerze i telefonie, bez instalowania aplikacji.

**[Zagraj w Kapitanat](https://memoritta.com/gry/kapitanat/)**

![Widok mostka w grze Kapitanat](ui-prototype/landing/assets/most.webp)

## Co zawiera projekt

- mapę świata, wybór portu, statku i zadania;
- model manewrowania z maszyną, sterem, sterem dziobowym i holownikami;
- 17 statków, misje, rejsy, odblokowania i karierę;
- mapę 2D, powtórki oraz widok 3D z mostka;
- interfejs w językach polskim, angielskim, francuskim i niemieckim;
- testy modelu i testy przeglądarkowe Playwright.

**Status:** aktywnie rozwijany prototyp. Szczegółowe decyzje projektowe i znane ograniczenia są opisane w [dokumentacji technicznej](docs/README.md).

## Uruchomienie lokalne

Wymagany jest aktualny Node.js. Główny build nie wymaga instalowania pakietów npm.

```bash
git clone https://github.com/TOlchawa/kapitanat.git
cd kapitanat/ui-prototype
node build.mjs
node make-site.mjs
python3 -m http.server 8000 --directory site
```

Otwórz `http://localhost:8000`. Wynik to samodzielny `ui-prototype/site/index.html`, który można wdrożyć na serwer WWW. Podczas lokalnego testu przeglądarka musi mieć dostęp do CDN jsDelivr, z którego ładowany jest Phaser.

Aby zbudować również stronę startową:

```bash
node landing/build.mjs
```

Wynik znajdziesz w `ui-prototype/site/start/`.

## Testy

Przykładowe testy modelu uruchamiane bez przeglądarki:

```bash
cd ui-prototype
node prestige.test.mjs
node missions.test.mjs
node voyages.test.mjs
node replay.test.mjs
```

Konfiguracja i polecenia testów przeglądarkowych: [tests-e2e/README.md](ui-prototype/tests-e2e/README.md).

## Struktura

| Katalog | Zawartość |
|---|---|
| `ship-sim-prototype/` | model fizyki statków |
| `ui-prototype/` | właściwa gra, build i testy |
| `ui-prototype/landing/` | strona startowa, zrzuty ekranu i film |
| `prestiz-model/` | dokumentacja modelu prestiżu |
| `tryb-szkoleniowy-poc/` | zamrożona migawka pierwszej wersji szkoleniowej |
| `docs/` | dziennik decyzji, analizy i opisy ograniczeń |
