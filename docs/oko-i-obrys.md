# Stonowany obrys statku, oko przy zoomie i kompas po schowaniu interfejsu (2026-12-12)

Na prośbę użytkownika: „obrys statku zmień kolor na lekko stonowany, nie czerwony, bo to jest zarezerwowane na kolizje” oraz „ustaw ikonkę z oczkiem włączającą/wyłączającą większość interfejsu obok ikonek plus i minus z zoomem, także w trybie, gdy widać większość interfejsów”. Trzy zmiany (trzecia dopisana tego samego dnia po obejrzeniu pierwszych dwóch), wszystkie w `ui-prototype/template.html`.

## 1. Obrys statku gracza: stalowoniebieski zamiast czerwonego

Czerwona obwódka z poprzedniej zmiany ([wyglad-z-landingu.md](wyglad-z-landingu.md)) kolidowała z czerwienią kolizji i lewej burty. Teraz obwódka jest stonowana, stalowoniebieska, a lampy burtowe zostają jedynymi czerwonymi i zielonymi plamkami na kadłubie.

| Motyw | Kolor obwódki | Stała |
|---|---|---|
| Ciemny (morze `#0b1a22`) | `#8aa3af`, jaśniejsza od kadłuba `#16303d` | `LOOK.edge` |
| Jasny (morze `#d2e6ee`) | `#647f8c`, ciemniejsza od morza, jaśniejsza od kadłuba `#22333b` | `LOOK.edgeLight` |

Kolor wybiera `drawShipBody` po `isDarkSea()`. Grubość bez zmian (`0,016·L` w pikselach, od 1,6 do 3,4 px). Kontur kontaktu (zielony lub czerwony) i kontury prognozy (złote, przerywane) zostały: czerwień pozostaje ostrzeżeniem o kolizji. Gdyby kolor był za blady, wystarczy zmienić dwie liczby w `LOOK`.

| | Ciemny motyw | Jasny motyw |
|---|---|---|
| Przed (czerwień) | ![](oko-i-obrys/obrys-przed-dark.webp) | ![](oko-i-obrys/obrys-przed-light.webp) |
| Po (stonowana) | ![](oko-i-obrys/obrys-po-dark.webp) | ![](oko-i-obrys/obrys-po-light.webp) |

## 2. Oko stoi zawsze obok + i −

Przycisk oka (`#btnAll`, klawisz `I`, „sama mapa”) istniał, ale leżał jako pierwszy w kolumnie przycisków mapy, daleko od zoomu, więc łatwo go było nie zauważyć. Teraz jest w grupie zoomu (`#zoomctl`): trzy przyciski w rzędzie, **oko, +, −**, w prawym górnym rogu mapy. Stoi tam w pełnym interfejsie i w trybie samej mapy, więc jedno miejsce służy do schowania i do przywrócenia interfejsu. Gdy interfejs jest schowany, oko jest wciśnięte (kolor akcentu) i przekreślone (`.eyeoff`).

Co chowa tryb „sama mapa”: pasek u góry, przyrządy, predykcję, kartę dobijania, minimapę i panel sterowania (od punktu 3 nie chowa już kompasu). Zostają: kompas, zoom, oko, kamera za statkiem, sterowanie dotykiem, cały port, skala, a podczas ataku piratów zwarty przycisk armatek wodnych pod kompasem ([armatki-sama-mapa.md](armatki-sama-mapa.md)).

| Komputer, pełny interfejs | Komputer, sama mapa |
|---|---|
| ![](oko-i-obrys/oko-komputer-pelny.webp) | ![](oko-i-obrys/oko-komputer-sama-mapa.webp) |

### Skutki w układzie (naprawione)

- Grupa zoomu jest szersza (3 przyciski zamiast 2: 114 px, na niskim ekranie 98 px), a przycisków mapy ubyło jeden (9 zamiast 10).
- Rezerwa na kolumnę przy prawej krawędzi (`--ctl-w`, liczona w `layoutTiles`) bierze teraz pod uwagę tylko kompas i przyciski mapy, bez zoomu: zoom to wąski pas u samej góry, a szersza rezerwa przesuwałaby statek o 20 px w lewo bez potrzeby.
- Telefon 360 px w pionie: przyrządy w pełnym panelu zachodziły o 2 px na oko, więc w `@media (max-width:400px)` mają mniejszy odstęp kolumn (`gap:2px 6px`). Bez przyrządów przyciski mapy stoją w tym samym rzędzie co zoom, więc przy pełnym panelu mają cztery kolumny zamiast pięciu (`[data-hud="off"]`).

| Telefon 360×654, pełny panel | bez przyrządów | sama mapa |
|---|---|---|
| ![](oko-i-obrys/oko-telefon-360-pelny.webp) | ![](oko-i-obrys/oko-telefon-360-bez-przyrzadow.webp) | ![](oko-i-obrys/oko-telefon-360-sama-mapa.webp) |

Telefon poziomo 704×285, pełny panel:

![](oko-i-obrys/oko-telefon-poziom-704.webp)

## 3. Kompas (północ i wiatr) zostaje w lewym górnym rogu po schowaniu interfejsu

Na prośbę użytkownika („wskaźnik północy i kierunek wiatru zostaw widoczny w lewym górnym rogu, nawet gdy większość elementów sterujących jest ukryta okiem”). W trybie samej mapy (`data-ui="min"`) kompas nie jest już chowany, tylko przesuwany w lewy górny róg (`top:var(--oy); left:max(8px, safe-area)`), czyli tam, gdzie w pełnym interfejsie stoją przyrządy. Dalej jest przyciskiem widoku z mostka (klawisz V), więc po kliknięciu przełącza obrót mapy. Po powrocie z trybu samej mapy kompas wraca na swoje zwykłe miejsce (po prawej pod zoomem na komputerze, po lewej pod przyrządami na telefonie w pionie).

| Komputer | Telefon 360×654 |
|---|---|
| ![](oko-i-obrys/kompas-sama-mapa-komputer.webp) | ![](oko-i-obrys/kompas-sama-mapa-telefon-360.webp) |

Telefon poziomo 704×285:

![](oko-i-obrys/kompas-sama-mapa-telefon-poziom.webp)

Zmiana to dwie linie CSS (kompas wyjęty z listy elementów chowanych w trybie samej mapy plus reguła położenia). Statek nie omija tego rogu przy centrowaniu kamery, bo kompas jest mały (64–76 px), a w trybie samej mapy kamera i tak ustawia statek na środku ekranu.

## Testy

- `tests-e2e/look-ui.mjs` (28 sprawdzeń): obwódka ma kolor stalowoniebieski, nie jest czerwona (stała), jest na obu burtach w obu motywach i na tankowcu; `setLook(false)` ją usuwa (ciasna tolerancja koloru, bo piksele pośrednie morze–kadłub bywają podobne).
- `tests-e2e/tiles-ui.mjs`: kompas w trybie samej mapy (lewy górny róg, bez nakładania na zoom i przyciski mapy, nadal przełącza widok z mostka; komputer i telefony 390 i 360), a przed tym nowe sprawdzenia oka (komputer: w grupie zoomu, w jednym rzędzie z + i −, w oknie, nie wśród przycisków mapy, w trybie samej mapy wciśnięte i przekreślone; telefony 390×844 i 360×654: ≥ 28 × 28 px, w oknie, także w trybie samej mapy). Zaliczone też: mark-ui, minimap-ui, touch-ui, assist-ui, defaults-ui, headup-ui, pirates-ui, vessels-ui, hdr-ui, npc-ui, replay-ui, tug-pull, i18n-scan, sound-ui, world-ui i testy jednostkowe.

## Słabości

- Nowy kolor obwódki dobrano na oko (dwa motywy, kilka statków); czerwone kontenery na pokładzie zostały, bo prośba dotyczyła obrysu.
- Grupa „Zoom mapy” (`role="group"`) zawiera teraz też oko, które ma własną etykietę; czytnik ekranu odczyta „oko” w grupie zoomu. Nazwy grupy nie zmieniano, żeby nie ruszać słownika wersji językowych.
- Na bardzo wąskim ekranie (< 360 px) trzy przyciski zoomu mogą zachodzić na przyrządy; nie testowano.
