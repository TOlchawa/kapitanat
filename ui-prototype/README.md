# Prototyp UI mostka (kapitanat)

Jedna strona HTML, tylko 2D: port z lotu ptaka, schematyczny statek, kontury przewidywanej pozycji za 30/60/90 s,
sterowanie zgodne z modelem (telegraf, ster, ster dziobowy, holowniki dziób/rufa, wiatr). Gra startuje na **mapie świata**:
wybierasz port, statek i zadanie, potem przechodzisz na mostek.

- `template.html`: interfejs (Phaser 4.2.1 z jsDelivr rysuje mapę portu, panele sterowania to HTML nad canvasem, mapa świata to osobny canvas 2D)
- `build.mjs`: wkleja do szablonu `../ship-sim-prototype/sim.mjs` (bez zmian, tylko bez słowa `export`), `calib_all.json`, `world/world-land.json`, `world/ports.json`, `../ship-sim-prototype/ship-indicators.json`, `world/difficulty.json` i `prestige.mjs` (zamknięty w funkcji, dostępny jako `M`)
- `prestige.mjs`: model prestiżu i rankingu (czyste funkcje, bez przeglądarki); testy: `node prestige.test.mjs`
- `mostek.html`: wynik, ten plik jest opublikowany jako artefakt
- `world/`: dane świata i portów (patrz niżej)
- `tests-e2e/`: testy przeglądarkowe (patrz `tests-e2e/README.md`)

Przebudowa: `node build.mjs` (w tym folderze). Samodzielna strona do wdrożenia na serwer WWW: `node make-site.mjs` zapisuje `site/index.html` (jeden plik, ignorowany przez git). Do testów lokalnych Phaser trzeba podać z `node_modules` (CDN bywa zablokowany).

Zamrożona migawka pierwszej wersji jako baza trybu szkoleniowego: `../tryb-szkoleniowy-poc/`. Ten sam basen jest w grze jako „Port ćwiczebny”
(scenariusze: wejście, obrót w basenie, dobijanie, wyjście z portu).

Panel sterowania można zwinąć (przycisk na mapie albo klawisz `P`) do wąskiego paska bez opisów; to te same elementy, więc ta sama funkcjonalność. Stan zapamiętywany w `localStorage`.
Klawisz `W` albo przycisk „Mapa świata” wraca do wyboru portu, `Esc` zamyka mapę.

## Prestiż, kariera i ranking

Opis i uzasadnienie modelu: dokument projektowy „Prestiż i ranking – projekt modelu” (https://claude.ai/artifact/G1jGBrX5bHLNmpfrpEz1Sg). Tu tylko to, co jest w kodzie.

- **Skala.** Trudność mierzymy w „stopniach podwojenia”: +1 to dwa razy trudniej. Trudność manewru `m = s + p + δ`: `s` statku (z masy, drogi hamowania i czasu reakcji, względem kutra w balaście), `p` portu dla tego statku, `δ` rodzaju manewru (dokowanie 0, przejście toru −0,25, wyjście −0,5, czyli wyjście daje 10 razy mniej punktów niż dokowanie).
- **Punkty.** `R = 10 · 100^m · f(C)`, `f(C) = 0,25 + 0,75·C`: stopień trudniejszy daje 100 razy więcej punktów. Prestiż to suma punktów ze wszystkich zaliczeń. Poziom `μ = log100(prestiż / 20)`, ranga to `⌊μ⌋` (Kadet, Marynarz, Sternik, …, Admirał floty).
- **Trudność portu** `p = ciasnota toru + zakręty + rozmiar + wiatr + poprawka`: ciasnota to `log2` zapasu szerokości toru do szerokości statku, zakręty `log2(1 + suma zmian kursu/360°)`, rozmiar `log2(1 + długość toru/10 km)` (im większy port i im więcej skrętów, tym więcej punktów), wiatr `2·log2(V/5 m/s)`. Miary geometryczne liczy `world/make-difficulty.py` z `ports.json` do `world/difficulty.json`.
- **Odblokowanie.** Manewr jest dostępny, gdy prestiż ≥ `2 · 10 · 100^m` (tyle, ile dałyby dwa czyste zaliczenia). Manewry o `m ≤ 1` są otwarte od startu, więc początkujący ma kutra, wyjścia i dokowanie w najłatwiejszych portach. Statek jest dostępny, gdy otwarty jest choć jeden jego manewr. W interfejsie zablokowane statki, załadowania i scenariusze są wyszarzone (mostek i mapa świata), a podpowiedź mówi, od jakiego poziomu będą dostępne.
- **Czystość C (0–1)** = `c_czas^0,3 · c_interakcje^0,4 · c_końcówka^0,3`. Czas: wzorzec/czas (czas symulacji, pauza się nie liczy). Interakcje: ważone zmiany nastaw z dziennika (maszyna, ster, ster dziobowy po 1, holowniki po 2); zmiany tego samego urządzenia w odstępach do 3 s to jedna interakcja, a jedna interakcja trwa najwyżej 10 s. Końcówka: przy dokowaniu prędkość i kąt względem limitów, przy wyjściu i przejściu odstęp od brzegu (≥ pół szerokości statku daje pełną ocenę).
- **Trening.** Cofnięcie czasu albo zmiana wiatru w trakcie próby zamienia ją w trening bez punktów. Scenariusze ćwiczebne (basen) i próby po kolizji też nie dają punktów.
- **Ranking.** Najpierw liga (`⌊μ⌋`), w lidze wskaźnik czystości `WC` (suma `C` pięciu najlepszych zaliczeń o trudności w przedziale `μ ± 1`, podzielona przez 5), a osobno rekordy torów (najczystsze zaliczenie jednego manewru: `C`, potem czas).
- **Kariera i „serwer” lokalnie.** `Career` zapisuje postęp w `localStorage` (`kap.career.v1`). `KapServer` udaje serwer rankingu (`kap.server.v1`) z asynchronicznym interfejsem `submitRun` / `leaderboard` / `track` / `rename` / `reset`. `submitRun` dostaje **dziennik nastaw i końcówkę**, nie gotowy wynik, i sam przelicza trudność, interakcje i czystość: prawdziwy serwer powtórzy przejście (fizyka jest deterministyczna, krok 1/60 s) i zrobi to samo. Podmiana na serwer to zmiana tego jednego obiektu w `template.html`. Wzorce czasu i interakcji (`refsFor`) są prowizoryczne, do czasu nagrania prawdziwych przebiegów.
- **Statki** (od najłatwiejszego): ponton 6,5 m, mały kuter rybacki 12 m, holownik portowy 28 m, kuter dalekomorski 25 m (zero skali), barka rzeczna 85 m, kabotażowiec, feeder, PCTC, lotniskowiec, Panamax, ULCV, VLCC, ULCC. Skala `s` bierze masę, drogę hamowania i czas reakcji, a nie nawiewność ani gabaryt, więc lotniskowiec (długi, szybki, ale lekki i zwrotny) ląduje w środku drabiny, a ULCC na szczycie. Ponton, mały kuter i holownik to samouczki: ich manewry mają trudność poniżej zera skali (ok. −2,6, −1,4 i 0,2), więc punkty są małe (rzędu 10⁻⁴ dla pontonu, 0,1 dla małego kutra), ale od razu da się nimi grać; holownik stoi powyżej małego kutra, a poniżej kutra dalekomorskiego (decyzja użytkownika 2026-11-29: prestiż kutra zależy od jego wielkości); barka rzeczna (s 0,9/1,5) odblokowuje się po ok. 4 500 pkt. Żaden ze statków szkoleniowych nie ma holowników; ponton, mały kuter i barka nie mają też steru dziobowego (holownik ma silny ster dziobowy zastępujący pędnik azymutalny); szybkość steru bierze się z `rudderRateDeg` w specyfikacji statku.
- Uchwyt do testów: `window.__kap.Career.cheat = true` odblokowuje wszystko i wyłącza zapis.

## Mapa świata i porty

**Dane: porty mają prawdziwe kontury.** Woda, linia brzegu, falochrony, pirsy i nabrzeża wszystkich 18 portów pochodzą z **Overture Maps** (warstwy `base`: `water`
i `infrastructure`, wydanie 2026-11-18.0; dane z **OpenStreetMap**, © autorzy OpenStreetMap, licencja ODbL). Bezpośredni dostęp do OSM i Overpass z tego środowiska jest
zablokowany, ale Overture trzyma te same dane jako pliki Parquet na publicznym S3, a format pozwala pobrać tylko wycinek wokół portu (kilka–kilkadziesiąt MB zamiast setek GB).
Skrypty pobierania i przetwarzania są w `world/real-src/` (patrz tamtejszy README); wynik to `world/real/<id>.json`, a `genports.mjs` składa z niego `ports.json`.

- Współrzędne w `real/*.json` są w układzie gry (x = północ, y = wschód, metry od punktu odniesienia portu), **bez obrotu**: kierunki, szerokości torów i odległości są prawdziwe z dokładnością kilku metrów.
- Z danych wynika: kontur wody (uproszczony do ~1,4 m, nabrzeża „wyprostowane” do 2 m), wyspy i półwyspy (`land` rodzaju `shore`), falochrony i groble (odjęte od wody), nabrzeża (proste odcinki ≥ 80 m, bez cienkich falochronów), nazwy basenów i kanałów z OSM.
- Wyznaczone przez algorytm, nie z danych: **tor podejścia** (najkrótsza ścieżka po „odległości od brzegu”, czyli środek akwenu), **nabrzeże docelowe** (najdłuższy czysty odcinek przy kotwicy z `specs.py`, ≥ 500 m, żeby zmieścił się ULCV), punkty startu i bramki.
  Nazwy nabrzeży to nazwa akwenu + numer, a nie oficjalne nazwy terminali.
- Pole `fidelity: "osm"` w `ports.json`; karta portu w grze podaje źródło i licencję. Port bez pliku `real/<id>.json` dostałby stary szkic (generatory w `genports.mjs` zostały jako zapas).
- Brak: głębokości (tor jest tam, gdzie jest woda na powierzchni), prądów, pływów, ruchu innych statków, śluz i mostów (Panama: śluzy poza oknem gry).

Pliki w `world/`:

- `build-world.mjs`: upraszcza (Douglas–Peucker) Natural Earth 50m `ne_50m_land` do `world-land.json` (~110 KB). Dane Natural Earth są w domenie publicznej. Surowy plik trzeba pobrać z `raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson`; użycie: `node build-world.mjs ne_50m_land.geojson world-land.json 0.08`.
- `genports.mjs`: składa `ports.json` z `real/*.json` (prawdziwe kontury) i opisów portów, dla basenu ćwiczebnego i ewentualnych portów bez danych używa prostych generatorów (`node world/genports.mjs` zapisuje `ports.json` i sprawdza poprawność: nabrzeża, scenariusze, bramki).
- `real/`: gotowe kontury portów (po jednym pliku na port, ~440 KB razem). `real-src/`: skrypty Pythona, które je tworzą z Overture Maps.
- `ports.json`: 18 portów + basen ćwiczebny (~440 KB). Współrzędne lokalne w metrach (x = północ, y = wschód), wielokąty wody (ląd to dopełnienie), lądy nałożone (główki, pirsy), nabrzeża z normalną w stronę wody, światła, oś podejścia, scenariusze.

| id | Port | Rodzaj | Trudność |
|---|---|---|---|
| cw | Port ćwiczebny | basen | 1 |
| gdn, sin, sha, jea | Gdańsk, Singapur, Szanghaj, Jebel Ali | falochrony / nabrzeże | 2 |
| gdy, alg, pir, lax, cpt, syd | Gdynia, Algeciras, Pireus, Los Angeles, Kapsztad, Sydney | falochrony / zatoka | 3 |
| psd, suz, bal | Port Said, Sueskie, Balboa | kanał | 3 |
| rtm, ham, nyc, cri, sts | Rotterdam, Hamburg, Nowy Jork, Cristóbal, Santos | rzeka / tor wodny / kanał | 4 |

Scenariusze każdego portu: **wejście** (cel: dobić do wskazanego nabrzeża), **wyjście** (cel: wypłynąć przez bramkę na morzu), a w kanałach i rzekach także **przejście toru** (cel: przepłynąć do bramki na końcu toru, 330 m przed końcem wody, żeby dziób największego statku jeszcze był na wodzie).
Pole `fit` w `ports.json` (jeśli jest) wymienia statki, które przeszły tor pilotem skryptowym (wszystkie trzynaście; `world/make-fit.mjs`); dla pozostałych karta portu ostrzega (patrz „Co jest sprawdzone”). To pilot skryptowy, nie człowiek. ULCC nie przechodzi pilotem prawie nigdzie (24 z 26 prób kończy kolizją), więc w praktyce ostrzeżenie dotyczy go w większości portów.

### Silnik kontaktu z lądem (w `template.html`)

Siatka 12 m (komórki wody, lądu, główki, pirsu i mieszane z dokładnym testem punkt-w-wielokącie), kontakt liczony dla punktów kadłuba, normalna z najbliższej krawędzi.
Kontakt z nabrzeżem jest „dobiciem” (ok), gdy prędkość prostopadła ≤ 0,15 m/s i kąt ≤ 6°. Predyktor sprawdza kontakt co sekundę.
Efekt brzegu (przyssanie i odpychanie dziobu przy ścianie) jest włączony z `kBank = 0,01` (wartość z eksperymentów `exp3.mjs`); domyślne 0,15 z rdzenia jest zbyt mocne dla wąskich torów.

Wielokąty wody sąsiadujące ze sobą **muszą na siebie zachodzić** (generator daje 2 m zakładki): po obrocie i zaokrągleniu do 0,1 m współliniowe krawędzie
rozjeżdżają się i zostawiają włosowatą szczelinę „lądu” w poprzek toru (tak powstawały fałszywe kolizje w Rotterdamie). `tests-e2e/axis-seams.mjs` to wykrywa.

## Co jest sprawdzone, a co nie

- Wszystkie kombinacje port × scenariusz × statek × załadowanie (864) startują bez kontaktu; predykcja ≤ 25 ms, przygotowanie portu ≤ 20 ms.
- Przejście toru pilotem testowym (pure pursuit, `tests-e2e/transit.mjs`): 28 z 32 kombinacji statek × tor. Nie przechodzą VLCC i ULCV w Nowym Jorku i Santos (zakręt za ciasny).
  To pilot skryptowy, nie człowiek: duże statki w Hamburgu i Balboa przechodzą dopiero z dłuższym punktem wyprzedzenia.
- Wyjście z portu ćwiczebnego skryptowym pilotem (`tests-e2e/exit.mjs`): 4 z 5 statków. VLCC załadowany nie kończy fazy obrotu; identycznie w zamrożonej wersji PoC, więc to nie regresja.
- Kliknięcia w interfejsie mapy świata (lista, znacznik na mapie, karta, wybór statku, start scenariusza, `W`, `Esc`), motyw ciemny i telefon 390 px: `tests-e2e/world-ui.mjs`.
- Prestiż i ranking: wzory mają testy (`node prestige.test.mjs`), interfejs `tests-e2e/prestige-ui.mjs` (blokady, ocena próby, trening, trwałość, ranking) i `tests-e2e/prestige-pilot.mjs` (prawdziwy przebieg pilotem). Wszystkie 864 starty (9 statków × 2 załadowania × porty i scenariusze) są bez kontaktu.
- Nie ma jeszcze: prawdziwego serwera rankingu, trasy między portami, głębokości i prądów, punktacji ćwiczeń w basenie, benchmarków wzorców czasu i interakcji (są prowizoryczne), pilota dla scenariuszy wyjścia (skryptowy pilot nie wyprowadza kutra spod nabrzeża).

Predykcja = ten sam `step` na kopii stanu, 90 s przy zamrożonych nastawach (test: różnica względem zwykłej symulacji 0 m).
Znane ograniczenia rdzenia: głębokość nieograniczona (bez płytkiej wody, squatu, prądu), ciąg wsteczny w modelu nie spada z prędkością.
