# Prototyp UI mostka (kapitanat)

Jedna strona HTML, tylko 2D: port z lotu ptaka, schematyczny statek, kontury przewidywanej pozycji za 30/60/90 s,
sterowanie zgodne z modelem (telegraf, ster, ster dziobowy, holowniki dziób/rufa, wiatr). Gra startuje na **mapie świata**:
wybierasz port, statek i zadanie, potem przechodzisz na mostek.

- `template.html`: interfejs (Phaser 4.2.1 z jsDelivr rysuje mapę portu, panele sterowania to HTML nad canvasem, mapa świata to osobny canvas 2D)
- `build.mjs`: wkleja do szablonu `../ship-sim-prototype/sim.mjs` (bez zmian, tylko bez słowa `export`), `calib_all.json`, `world/world-land.json` i `world/ports.json`
- `mostek.html`: wynik, ten plik jest opublikowany jako artefakt
- `world/`: dane świata i portów (patrz niżej)
- `tests-e2e/`: testy przeglądarkowe (patrz `tests-e2e/README.md`)

Przebudowa: `node build.mjs` (w tym folderze). Samodzielna strona do wdrożenia na serwer WWW: `node make-site.mjs` zapisuje `site/index.html` (jeden plik, ignorowany przez git). Do testów lokalnych Phaser trzeba podać z `node_modules` (CDN bywa zablokowany).

Zamrożona migawka pierwszej wersji jako baza trybu szkoleniowego: `../tryb-szkoleniowy-poc/`. Ten sam basen jest w grze jako „Port ćwiczebny”
(scenariusze: wejście, obrót w basenie, dobijanie, wyjście z portu).

Panel sterowania można zwinąć (przycisk na mapie albo klawisz `P`) do wąskiego paska bez opisów; to te same elementy, więc ta sama funkcjonalność. Stan zapamiętywany w `localStorage`.
Klawisz `W` albo przycisk „Mapa świata” wraca do wyboru portu, `Esc` zamyka mapę.

## Mapa świata i porty

**Uwaga o danych: porty to szkice, nie mapy z OpenStreetMap.** Chciano generować porty z prawdziwych map (Overpass API), ale `overpass-api.de` nie był osiągalny
z tego środowiska (host dodany do dozwolonych, a połączenie TLS dalej było zrywane). Dlatego:

- położenie (szerokość i długość geograficzna), nazwy, rodzaj portu i rząd wielkości wymiarów pochodzą z ogólnej wiedzy o prawdziwych portach,
- kształt jest składany z prostych figur (falochrony, basen, pirsy, tor z zakrętem, doki), a kursy podejścia i wymiary są przybliżone,
- każdy port ma w `ports.json` pole `fidelity: "szkic"`, a karta portu w grze mówi o tym wprost.

Format `ports.json` jest przygotowany pod prawdziwe kontury: gdy będzie dostęp do OSM, wystarczy podmienić wielokąty `water` i `land`, reszta (nabrzeża, scenariusze, silnik kontaktu) się nie zmienia.

Pliki w `world/`:

- `build-world.mjs`: upraszcza (Douglas–Peucker) Natural Earth 50m `ne_50m_land` do `world-land.json` (~110 KB). Dane Natural Earth są w domenie publicznej. Surowy plik trzeba pobrać z `raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson`; użycie: `node build-world.mjs ne_50m_land.geojson world-land.json 0.08`.
- `genports.mjs`: generator map portów (`node world/genports.mjs` zapisuje `ports.json` i sprawdza poprawność: nabrzeża, scenariusze, bramki). Trzy generatory: port z falochronami i basenem, nabrzeże na otwartym wybrzeżu, tor wodny z dokami (kanał, ujście rzeki).
- `ports.json`: 18 portów + basen ćwiczebny (~52 KB). Współrzędne lokalne w metrach (x = północ, y = wschód), wielokąty wody (ląd to dopełnienie), lądy nałożone (główki, pirsy), nabrzeża z normalną w stronę wody, światła, oś podejścia, scenariusze.

| id | Port | Rodzaj | Trudność |
|---|---|---|---|
| cw | Port ćwiczebny | basen | 1 |
| gdn, sin, sha, jea | Gdańsk, Singapur, Szanghaj, Jebel Ali | falochrony / nabrzeże | 2 |
| gdy, alg, pir, lax, cpt, syd | Gdynia, Algeciras, Pireus, Los Angeles, Kapsztad, Sydney | falochrony / zatoka | 3 |
| psd, suz, bal | Port Said, Sueskie, Balboa | kanał | 3 |
| rtm, ham, nyc, cri, sts | Rotterdam, Hamburg, Nowy Jork, Cristóbal, Santos | rzeka / tor wodny / kanał | 4 |

Scenariusze każdego portu: **wejście** (cel: dobić do wskazanego nabrzeża), **wyjście** (cel: wypłynąć przez bramkę na morzu), a w kanałach i rzekach także **przejście toru** (cel: przepłynąć do bramki na końcu toru, 330 m przed końcem wody, żeby dziób największego statku jeszcze był na wodzie).
Nowy Jork i Santos mają ostry zakręt: dla VLCC i ULCV karta portu ostrzega (pole `fit` w `ports.json`), bo w próbach kadłub zawsze uderzał w brzeg.

### Silnik kontaktu z lądem (w `template.html`)

Siatka 12 m (komórki wody, lądu, główki, pirsu i mieszane z dokładnym testem punkt-w-wielokącie), kontakt liczony dla punktów kadłuba, normalna z najbliższej krawędzi.
Kontakt z nabrzeżem jest „dobiciem” (ok), gdy prędkość prostopadła ≤ 0,15 m/s i kąt ≤ 6°. Predyktor sprawdza kontakt co sekundę.
Efekt brzegu (przyssanie i odpychanie dziobu przy ścianie) jest włączony z `kBank = 0,01` (wartość z eksperymentów `exp3.mjs`); domyślne 0,15 z rdzenia jest zbyt mocne dla wąskich torów.

Wielokąty wody sąsiadujące ze sobą **muszą na siebie zachodzić** (generator daje 2 m zakładki): po obrocie i zaokrągleniu do 0,1 m współliniowe krawędzie
rozjeżdżają się i zostawiają włosowatą szczelinę „lądu” w poprzek toru (tak powstawały fałszywe kolizje w Rotterdamie). `tests-e2e/axis-seams.mjs` to wykrywa.

## Co jest sprawdzone, a co nie

- Wszystkie 192 kombinacje port × scenariusz × statek startują bez kontaktu; predykcja ≤ 25 ms, przygotowanie portu ≤ 20 ms.
- Przejście toru pilotem testowym (pure pursuit, `tests-e2e/transit.mjs`): 28 z 32 kombinacji statek × tor. Nie przechodzą VLCC i ULCV w Nowym Jorku i Santos (zakręt za ciasny).
  To pilot skryptowy, nie człowiek: duże statki w Hamburgu i Balboa przechodzą dopiero z dłuższym punktem wyprzedzenia.
- Wyjście z portu ćwiczebnego skryptowym pilotem (`tests-e2e/exit.mjs`): 4 z 5 statków. VLCC załadowany nie kończy fazy obrotu; identycznie w zamrożonej wersji PoC, więc to nie regresja.
- Kliknięcia w interfejsie mapy świata (lista, znacznik na mapie, karta, wybór statku, start scenariusza, `W`, `Esc`), motyw ciemny i telefon 390 px: `tests-e2e/world-ui.mjs`.
- Nie ma jeszcze: reputacji i odblokowywania statków, trasy między portami, głębokości i prądów, punktacji ćwiczeń.

Predykcja = ten sam `step` na kopii stanu, 90 s przy zamrożonych nastawach (test: różnica względem zwykłej symulacji 0 m).
Znane ograniczenia rdzenia: głębokość nieograniczona (bez płytkiej wody, squatu, prądu), ciąg wsteczny w modelu nie spada z prędkością.
