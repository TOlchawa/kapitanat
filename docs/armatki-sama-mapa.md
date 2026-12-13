# Armatki wodne w trybie „sama mapa” (2026-12-12)

Na prośbę użytkownika: „armatki wodne w trybie z ukrywaniem elementów mają być widoczne, mają być też widoczne w sposób kompaktowy”.

## Problem

Podczas ataku piratów ([rejsy](../ui-prototype/README.md), `pirates-ui.mjs`) armatki wodne (przytrzymanie przycisku albo klawisz `G`) żyły w kafelku zdarzenia `#pirBox`, a ten stoi **wewnątrz karty dobijania** `#berth`. Tryb „sama mapa” (oko obok `+` i `−`, klawisz `I`, `data-ui="min"`) chowa kartę dobijania, więc znikały razem z nią: przycisk armatek, pasek wody i pasek abordażu. Klawisz `G` nadal działał, ale na ślepo, bez informacji, ile wody zostało i jak blisko jest abordaż.

## Rozwiązanie: zwarty przycisk pod kompasem

W trybie samej mapy, **tylko gdy trwa atak piratów**, pod kompasem w lewym górnym rogu stoi mały przycisk `#pirMini` (54 × 52 px, większy od minimalnego celu dotyku 44 px):

| Element | Znaczenie |
|---|---|
| Ikona armatki ze strumieniami | przytrzymanie (mysz, palec) albo klawisz `G` = strumienie wody, jak w pełnym kafelku |
| Czerwona plakietka z liczbą | ile łodzi jeszcze atakuje (`Łodzie: {live} z {n}` z kafelka) |
| Górny pasek, czerwonawy | postęp abordażu najgroźniejszej łodzi (0–100 %) |
| Dolny pasek, niebieskawy | zapas wody w armatkach (0–100 % z 150 s) |
| Ramka | ta sama ocena co w kafelku: zwykła (spokój), pomarańczowa/złota (łódź przy burcie), czerwona z poświatą (abordaż powyżej 50 %) |
| Niebieskie tło | armatki strzelają (stan wciśnięty); paski zmieniają kolory, żeby woda nie zlała się z tłem |

![Cztery stany: spokój, łódź przy burcie, abordaż, armatki strzelają (jasny motyw)](armatki-sama-mapa/stany-light.webp)

![Te same stany w ciemnym motywie](armatki-sama-mapa/stany-dark.webp)

Tytuł (podpowiedź myszy) i etykieta dla czytnika ekranu podają to samo słowami: „Armatki wodne (G) · Łodzie: 2 z 2 · Woda w armatkach 94 % · Abordaż 12 %”; tytuł zaczyna się od instrukcji przytrzymania i zasięgu 80 m. Wszystkie teksty to istniejące klucze słownika plus cztery nowe (`Armatki wodne (G)`, `Woda w armatkach`, `Abordaż`, `Przytrzymaj: strumienie wody…`) z tłumaczeniem en/fr/de (terminologia jak w kafelku: Water cannons, Lances à eau, Wasserwerfer).

### Przed i po

| | Przed (armatek nie widać) | Po |
|---|---|---|
| Komputer 1440×900 | ![](armatki-sama-mapa/przed-komputer-light.webp) | ![](armatki-sama-mapa/po-komputer-light.webp) |
| Telefon 360×654 | ![](armatki-sama-mapa/przed-telefon-360-light.webp) | ![](armatki-sama-mapa/po-telefon-360-light.webp) |
| Telefon poziomo 704×285 | ![](armatki-sama-mapa/przed-telefon-poziom-light.webp) | ![](armatki-sama-mapa/po-telefon-poziom-light.webp) |

Przy statku stojącym i łodziach przy burcie, ciemny motyw (komputer, telefon poziomo):

![](armatki-sama-mapa/po-komputer-dark-abordaz.webp)

![](armatki-sama-mapa/po-telefon-poziom-dark-abordaz.webp)

## Dlaczego pod kompasem (a nie w kolumnie przycisków mapy)

Kompas jest wzorem: po schowaniu interfejsu zostaje w lewym górnym rogu ([oko-i-obrys.md](oko-i-obrys.md), punkt 3), więc armatki dostały to samo miejsce, tuż pod nim. Kolumna przycisków mapy po prawej na telefonie poziomo 704×285 schodzi na rzędy pomocy bocznej (ster dziobowy, holowniki nad przyciskami maszyny), więc przycisk wchodziłby na nie; lewa kolumna jest wolna na każdym z trzech układów, a kciuk lewej ręki sięga tam łatwo. Położenie liczy `layoutTiles`: zmienna CSS `--cmp-b` to dolna krawędź kompasu w trybie samej mapy, przycisk stoi 6 px niżej (zależnie od układu kompas ma 64–76 px i napis z wiatrem albo bez).

## Jak to działa w kodzie (`ui-prototype/template.html`)

- Przycisk `#pirMini` jest w HTML stale, `hidden` dopóki nie ma zdarzenia piratów; CSS pokazuje go tylko przy `data-ui="min"`. W pełnym interfejsie jest `display:none` (tam jest kafelek).
- `pirTile()` (wołane co klatkę z `updateHud`) przełącza `hidden` razem z kafelkiem i **tylko w trybie samej mapy** uaktualnia liczbę, paski, ramkę (`data-tone` z oceny kafelka `#pirV`), tytuł i etykietę (tytuł i etykieta tylko gdy zmieni się któraś wartość).
- `pirHold(b)` to wspólna obsługa przytrzymania (pointer capture, `pointerup/cancel`, utrata przechwytu, blokada menu kontekstowego przy długim dotknięciu); używają jej `#pirCannon` i `#pirMini`. `pirCannon(on)` ustawia `aria-pressed` na obu przyciskach, więc klawisz `G` też pokazuje stan na zwartym przycisku. Po końcu zdarzenia przycisk znika i traci stan wciśnięty.
- Układ kamery w trybie samej mapy nie zmienia się (kamera i tak ma cały ekran), więc przycisk nie przesuwa statku.

## Testy

`tests-e2e/pirates-ui.mjs`, sekcja 10 (komputer 1440×900, telefon 360×654, poziomo 704×285): w pełnym interfejsie przycisk jest schowany, a kafelek widoczny; w trybie samej mapy karta jest ukryta, a przycisk widoczny, zwarty (44–64 px), pod kompasem, na ekranie, bez nakładania się na zoom, przyciski mapy, skalę, przyciski dotykowe i rzędy pomocy bocznej, statek nie jest pod nim; liczba łodzi i opis; przytrzymanie myszą włącza armatki, woda ubywa, a pasek zgadza się ze stanem gry; puszczenie wyłącza; klawisz `G` działa i jest widoczny na przycisku; abordaż rośnie (pasek zgodny, ocena „groźnie”); klawisz `I` przełącza kafelek i przycisk; po zdarzeniu przycisk znika; brak błędów w konsoli; osobno niemiecki opis. Na starej wersji gry te sprawdzenia padają. Reszta zestawu (tiles, touch, assist, minimap, hdr, theme, voyages, unberth, headup, defaults, look, mark, sound, compact, ended, skan i18n en/fr/de) bez zmian.
