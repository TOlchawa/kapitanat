# Widok 3D z mostka: plan kamery pierwszoosobowej na statek i okolicę (tempo ×1)

Data: 2026-12-13. **Status: etapy 0 i 1 ZROBIONE (2026-12-13, po „cpd”), reszta to nadal plan (wersja 2.1, po odpowiedziach użytkownika z 2026-12-13 10:59 i 11:14 UTC).** Plan wszedł na `main` jako 484c6b0; etapy 0 i 1 w osobnym commicie, poprawka pokładu lotniskowców w kolejnym. Stan kodu, z którego liczono plan: `main` b517c82. Wdrożenie na memoritta.com czeka na zgodę.

**Przełącznik w trybie samej mapy (2026-12-13, prośba użytkownika „dodaj przełącznik na widok z mostka z uproszczonego trybu (oczko)”, wybór karty: obok oka):** w `data-ui="min"` przycisk widoku z mostka (`#btnBridgeEye`, duplikat `#btnBridge`) stoi w górnym rzędzie tuż przed okiem, a z kolumny mapy znika; poza trybem samej mapy i w widoku 3D przełącznik jest tylko w kolumnie mapy (grupa zoomu jest tam ukryta). Oba przyciski są synchronizowane w `bvSync`. Test: `bridge-ui.mjs` (8 sprawdzeń na układ).

**Co jest zbudowane (etapy 0 i 1):** `bridge.mjs` (tabela mostków `NAV_HOUSE`, `EYE_FIX`, `eyeFor`, pole widzenia, granice rozglądania, lornetka, skróty klawiszy; test `bridge.test.mjs`, 149 sprawdzeń); kamera oka i niebo w `replay3d.mjs` (`cfg.eye`, `setEye`, `eyeView`, `hideBridge`; zachowanie powtórki bez zmian); sekcja „10e. WIDOK 3D Z MOSTKA” w `template.html` (przycisk `#btnBridge` w kolumnie przycisków mapy, klawisz `U`, lornetka `#btnBino` i `Shift+U`, rozglądanie przeciąganiem, `,` `.` PageUp PageDown, Home, podwójne dotknięcie na dziób); cztery języki; test `tests-e2e/bridge-ui.mjs` (59 sprawdzeń na układ: komputer, telefon pionowo i poziomo, plus pętla de/en/fr, razem 189). Widok jest niedostępny na morzu otwartym i przy piratach (tam nie ma zapisu `app.rec`; odczyt prosto z `app.s` to etap 2). Scena Rotterdamu ma ok. 79 tys. trójkątów (statyki nie są jeszcze dzielone na kafle, to etap 2), a 30 kl./s na prawdziwym telefonie NIE jest zmierzone (testy tylko na renderze programowym).
Podgląd interaktywny (statki, rozglądanie się, szkice układu, etapy): https://claude.ai/artifact/RZpiiPMPn4nauSV8wU3wVQ

**Polecenie użytkownika (2026-12-13):** rozwiązanie, które pokaże widok na statek i okolicę z mostka, żeby urozmaicić czas przy prędkości ×1, gdy płyniemy i możemy oglądać okolicę i statek. Mostek kapitański bywa w różnych miejscach. Gra działa na komputerze i na telefonie (zwykle, ale nie zawsze, w pionie).

**Zmiany w wersji 2 (słowa użytkownika, 2026-12-13 10:59 UTC):** (1) widok z mostka jest **wymienny z aktualnym widokiem** i przełącza go przycisk (mapa ↔ widok z mostka); w wersji 1 nie ma pasa ani okienka; (2) w widoku z mostka **tylko podstawowe elementy sterujące**; (3) **jedno miejsce** widzenia (sterówka) zamiast czterech kamer; (4) **tryb lornetki** (zoom) bez żadnego sterowania poza rozglądaniem i wyjściem z trybu; (5) kierunek na później: **prawdziwe nabrzeża portów** (np. integracja z Google Maps), ale tylko jeśli okaże się niezbyt kosztowne i skomplikowane, więc nie w pierwszym kroku (część 12). Wersja 1 planu (pas u góry, okno w oknie, cztery kamery) zostaje w kopii `widok-z-mostka-v1.md` obok.

**Odpowiedzi użytkownika, 2026-12-13 11:14 UTC (wersja 2.1):** „google view nie robimy” (czytam to tak: **odpada** Google Photorealistic 3D Tiles i jego zwiad, czyli dawny etap 4b; znaczniki Street View na mapie 2D to osobny wątek i nie należą do tego planu); 1. **tak**, noc i światła nawigacyjne wchodzą do etapu 3; 2. **tak**, mgła i deszcz tylko jako kosmetyka; 3. **później**, etap 4 (budynki z Overture) dopiero po obejrzeniu etapu 3; 4. pokład lotniskowca obniżamy, **jeśli to realna wartość**: sprawdzone, patrz część 3.3 punkt 1, więc robię to w etapie 1 jako osobny commit.

Nazewnictwo: w grze „widok z mostka” oznacza już tryb head-up w 2D (kompas albo `V`, zob. `kapitanat-bridge-view`). Nowa funkcja to **„Widok 3D z mostka”** (w kodzie: `bridge`), żeby ich nie mylić.

## 0. W skrócie

- **Rekomendacja techniczna:** jedna wspólna scena 3D dla powtórki i dla widoku z mostka (Three.js, ładowany leniwie jak dziś), kamera „oko kapitana” w miejscu mostka danego statku, dane z zapisu stanów (`app.rec`), który gra i tak prowadzi cały czas. Wariant T1 w części 5.
- **Mostek to parametr statku** (część 3): oko = środek „nawigacyjnego” domu z `decorFor` + wysokość z `shipDims`, z poprawkami dla trzech statków, gdzie model daje coś niewiarygodnego (oba lotniskowce i gazowiec Moss). Kamera jest **jedna**, w tym miejscu.
- **Układ ekranu** (część 6): **przycisk przełącza dwa widoki, mapę i widok z mostka**, tak jak mapa świata przełącza się dziś z grą. Widok z mostka zajmuje obszar mapy i ma tylko podstawowe sterowanie (ster, obroty, powrót do mapy, pauza, lornetka).
- **Lornetka** (część 4): zoom 3×–12× (domyślnie 7×), w trybie nie ma żadnych przycisków poza wyjściem; można tylko patrzeć. Statek płynie dalej na ostatnich nastawach, więc tryb sam się kończy przy kontakcie albo gdy prognoza pokazuje kontakt w ciągu 20 s.
- **Rozglądanie:** przeciągnięcie (mysz, palec), podwójne dotknięcie wraca na dziób; strzałki zostają przy sterze.
- **Wydajność:** budżet 80 tys. trójkątów, bez cieni, ≤ 150 wywołań rysowania, 30 kl./s na telefonie, adaptacyjne zmniejszanie jakości; pełne wrażenie w tempie ×1 i ×2, przy ×5 i więcej widok działa jak przyspieszony film z mniejszą liczbą klatek.
- **Etapy** (część 10): 1. pierwszy widok z przełącznikiem i lornetką 4–5 dni, 2. życie wokół statku 2–3 dni, 3. port i morze z treścią 5–6 dni, 4. prawdziwe nabrzeża 6–8 dni (Overture) po obejrzeniu etapu 3 (Google 3D Tiles odpadają). Razem 1+2: 6–8 dni, z 3: 11–14 dni, z 4: 17–22 dni (±40 %).
- **Prawdziwe nabrzeża** (część 12): realna droga bez kosztu to budynki i obiekty z Overture Maps (etap 4). Google Photorealistic 3D Tiles wymagają klucza z rozliczeniami, logo Google, zakazują zapisu i wyprowadzania własnych brył z kafli, a z poziomu wody wyglądają słabo; **użytkownik zdecydował, że ich nie robimy**.
- **Pytania:** cztery pytania z wersji 2 są **rozstrzygnięte** (część 14), zostają dwa założenia do potwierdzenia.

## 1. Cel i granice

**Cel.** W ×1 manewr trwa minuty, a rejs dłużej. Mapa 2D jest do decyzji, a widok z mostka ma dawać „bycie na statku”: widać dziób przed sobą, burtę, brzeg, inne statki, holowniki, nabrzeże, które się zbliża. To rozrywka i nauka, jak patrzy się na manewr oczami kapitana (z mapy tego nie widać: np. że za stosem kontenerów jest 300 m zasłoniętej wody).

**Zasady.**

1. Widok jest **kosmetyczny**: nie zmienia fizyki, wyniku, punktów ani zapisu manewru. Wszystko, co pokazuje, wynika ze stanu, który gra już ma.
2. W widoku 3D zostaje tylko podstawowe sterowanie (ster i obroty, jak w trybie dotykowym), a w trybie lornetki żadne. Karty „Odbijanie” i „Dobijanie”, holowniki i ster dziobowy są na mapie: do dobijania wracasz do mapy.
3. Gra zostaje jednym plikiem HTML (do etapu 3 włącznie). Three.js ładuje się dopiero przy pierwszym otwarciu (jak powtórka).
4. Wszystko po polsku, angielsku, francusku i niemiecku (`__()`, zob. `docs/wersje-jezykowe.md`).

**Czego nie robimy:** VR, sterowania żyroskopem, trybu wieloosobowego, symulacji kołysania wpływającej na fizykę, mgły wpływającej na grywalność (opcja kosmetyczna może być później).

## 2. Co już mamy i można wykorzystać

| Element | Gdzie | Jak użyć w widoku z mostka |
|---|---|---|
| Zapis stanów statku (10 Hz), NPC (5 Hz), lin (0,5 s) | `replay.mjs`, `app.rec`; w `template.html` `rpTick` po każdym kroku fizyki | **źródło danych na żywo**: `poseAt(rec, t)` z `t` tuż przed końcem zapisu; interpolacja jest już przetestowana (42 testy); ślad piany: `trailOf`, `npcTrail` |
| Scena 3D: woda, ląd, nabrzeża z konturów OSM, statki stojące, holowniki, liny, ślad piany, cel zadania | `replay3d.mjs` (`createReplay3D`, `buildTerrain`, `buildShipGeo`) | ta sama scena, tylko z kamerą oka zamiast orbity |
| Wymiary pionowe statku | `shipDims` (nadwodzie F, wysokość nadbudówki, ładunku, luków) | wysokość oka i zasłanianie widoku ładunkiem |
| Położenie domów i ładunku | `decorFor` w `template.html` (ułamki L i połowy B) | położenie mostka |
| Palety (Makieta, Realistyczny, Techniczny), jasny i ciemny motyw | `paletteFor` | wygląd sceny; domyślnie Realistyczny bez cieni (część 7) |
| Wiatr z osłoną brzegu | `app.windFrom`, `app.windSpd`, `windFactor(x, y)` | stan morza, kołysanie, flagi |
| Kafelki i wolny obszar mapy | `UI`, `applyUi`, `layoutTiles`, `camCenter` | przełączany widok korzysta z tego samego obszaru i z tych samych wysokości pasków |
| Dźwięk (silnik, fale, mewy) tylko w ×1 | `audio.mjs`, `soundSnap` | widok idzie w parze z dźwiękiem, ta sama reguła tempa |
| Powtórka 3D z eksportem | `replay3d.mjs`, `export.mjs` | po etapie 4 powtórka „z mostka” (część 7) |

**Czego nie mamy** (i co etapy 2–4 dodają): nieba i horyzontu z mgiełką, fal i kołysania, pory dnia i świateł nawigacyjnych, pław i znaków, latarni, żurawi, placów kontenerowych, budynków, mew (jako obrazu). Dane portów (`ports.json`) mają wodę, ląd, nabrzeża, stanowiska, tor (`axis`); `decor` to tylko niżeglowna woda.

**Ograniczenie danych:** `app.rec` nie powstaje na morzu otwartym (`sea`) ani przy ataku piratów (`template.html`, funkcja zakładająca zapis zwraca `null`). W etapie 1 widok jest tam niedostępny z komunikatem; etap 2 dodaje bezpośredni odczyt stanu gry zamiast zapisu.

## 3. Położenie mostka jako parametr statku

### 3.1. Rodzaje układów w grze

| Układ | Statki | Co widać do przodu |
|---|---|---|
| **Rufa** | kontenerowce (Feeder, Panamax), tankowce (VLCC, ULCC), gazowce, kabotażowiec, barka | pokład i ładunek przed oczami; ładunek może zasłaniać wodę (ślepy sektor) |
| **Dziób** | PCTC, statek ciężarowy Vanguard (z prawej burty) | czyste morze przed sobą, za plecami ładunek |
| **Z boku** | oba lotniskowce (wyspa na prawej burcie, 17 i 21 m od osi) | pokład lotniczy po lewej, woda przed dziobem; wyspa wystaje poza burtę |
| **Środek** | holownik, mały kuter, kuter | prawie pełny widok dookoła, nisko nad wodą |
| **Dwa domy** | ULCV (komin z tyłu, mostek w przednim domu) | oko w przednim domu |

### 3.2. Tabela statków (z `shipDims` i `decorFor`, 2026-12-13)

Oko = górna krawędź nadbudówki + 0,11 jej wysokości (sterówka na dachu), dla statków < 40 m: nadwodzie + 0,8 wysokości kabiny. Odległość oka od śródokręcia: dodatnia ku dziobowi. „Ślepy sektor” to szacunek (część 3.4). Strzałka `→` oznacza poprawkę zalecaną w tej analizie.

| Statek | L [m] | Mostek | Oko od śródokręcia [m] | W prawo od osi [m] | Oko nad wodą [m] | Horyzont [km] | Ślepy sektor |
|---|---|---|---|---|---|---|---|
| ULCV 24 000 TEU | 400 | przedni z dwóch domów | −42 | 0 | 43 | 23,4 | 335 m |
| Supertankowiec ULCC 440 000 dwt | 380 | rufa | −144 | 0 | 39 | 22,4 | – |
| Lotniskowiec 100 000 t | 333 | wyspa, prawa burta | −17 | 16,6 | 65 → 40 | 22,6 | – |
| Lotniskowiec szerokokadłubowy | 333 | wyspa, prawa burta | −23 | 21,1 | 65 → 40 | 22,6 | – |
| VLCC 320 000 dwt | 330 | rufa | −125 | 0 | 34 | 20,9 | – |
| Gazowiec LNG Q-Flex 211 000 m³ | 315 | rufa | −121 | 0 | 39 | 22,4 | – |
| Kontenerowiec Panamax 4500 TEU | 294 | rufa | −97 | 0 | 32 | 20,1 | 369 m |
| Gazowiec LNG Moss 147 000 m³ | 290 | rufa | −107 | 0 | 38 → 58 | 27,2 | cały przód → 486 m |
| Statek ciężarowy Vanguard | 275 | dziób, prawa burta | 114 | 21,9 | 26 | 18,2 | – |
| PCTC 6 500 aut | 200 | dziób | 63 | 0 | 22 | 16,6 | – |
| Feeder 1000 TEU | 150 | rufa | −47 | 0 | 16 | 14,3 | 158 m |
| Kabotażowiec 3000 dwt | 90 | rufa | −30 | 0 | 10 | 11,1 | – |
| Barka rzeczna 85 m | 85 | rufa | −35 | 0 | 9 | 10,8 | – |
| Holownik portowy 28 m | 28 | środek | −1 | 0 | 6 | 8,7 | – |
| Duży kuter rybacki 25 m | 25 | za środkiem | −4 | 0 | 5 | 8,2 | – |
| Mały kuter rybacki 12 m | 12 | środek | 0 | 0 | 3 | 5,9 | – |
| Motorówka 8,5 m | 8,5 | przód (kabina) | 1 | 0 | 2 | 5,3 | – |

### 3.3. Poprawki, które trzeba przemyśleć przed implementacją

1. **Lotniskowce: oko 65 m to za dużo, a pokład lotniczy w modelu jest za wysoko.** W `shipDims` pokład lotniczy leży 0,09 L = 30 m nad wodą (`D = T + 0,09 L`), a wyspa dokłada jeszcze 1,5 wysokości nadbudówki. **Sprawdzone w jednym, popularnym źródle:** pokład lotniczy dużego lotniskowca ma ok. 65 stóp, czyli ok. 19,8 m nad wodą, zależnie od jednostki i zanurzenia ([SlashGear](https://www.slashgear.com/1632790/aircraft-carrier-flight-deck-height/); to nie źródło techniczne, więc w etapie 1 porównamy z rysunkiem lub zdjęciem burty). Użytkownik zgodził się obniżyć pokład, jeśli to realna wartość, więc: **`D` dla `carrier` i `carrierw` ustawiamy na ok. 20 m** (osobny commit, nie dotyka reszty statków). **ZROBIONE 2026-12-13:** `shipDims` liczy teraz `D = zanurzenie + 0,06 L` (333 m daje 20 m nad wodą); `replay.test.mjs` ma dodatkowe sprawdzenie, `replay-ui` (310 sprawdzeń) zielone. Skutki: powtórka 3D pokaże niższy pokład, więc test `replay-ui` i zrzuty trzeba obejrzeć przed commitem; pokład 20 m zmieni też zanurzenie widoczne przy nabrzeżu. **Oko:** sama formuła daje wtedy ok. 55 m (65 − 10), nadal za dużo, więc `EYE_FIX` zostaje roboczo 40 m, do kalibracji w etapie 1 (nie mam źródła na wysokość sterówki wyspy).
2. **Moss: oko 38 m jest poniżej wierzchołków kul (41,6 m)**, więc przed dziobem nie widać nic. Żeby ślepy sektor mieścił się w limicie 500 m, oko musi mieć co najmniej ok. 58 m (486 m przy 58 m). Alternatywa: obniżyć kule w modelu. Prawdziwe statki Moss mają wysoko wyniesiony mostek, więc 58 m jest prawdopodobne, ale to liczba z wyliczenia, nie ze źródła.
3. **Wysokość oka to wysokość nad wodą**, nie nad pokładem. Kamera na `Y = eye`, woda na `Y = 0` (jak w scenie: `QUAY_H = 2,2` to górna krawędź nabrzeża).
4. **Dom, w którym stoi kamera, nie jest rysowany** (inaczej oko byłoby w środku ściany). Jego bryła ma być osobną siatką, którą wyłączamy w kamerze sterówki, a włączamy na skrzydłach, dziobie i w widoku z zewnątrz. Dziś `buildShipGeo` scala wszystko w jedną siatkę, więc to jedyna zmiana w tej funkcji.

### 3.4. Ślepy sektor (dla ciekawości: czego uczy ten przepis)

Przepis SOLAS V/22 (dla statków ≥ 55 m) mówi, że widok na wodę z miejsca, z którego się nawiguje, nie może być zasłonięty przez ładunek bardziej niż o **mniejszą z dwóch wartości: dwie długości statku albo 500 m**, przy wszystkich zanurzeniach i ładunkach; osobno pojedynczy ślepy sektor przed trawersem nie może przekraczać 10° ([AMSA, komunikat 14/2022](https://www.amsa.gov.au/about/regulations-and-standards/marine-notice-14-2022-ensuring-navigation-bridge-visibility)). Pozostałe liczby przepisu (łączny kąt ślepych sektorów, pole widzenia co najmniej 225°) znam z pamięci i trzeba je potwierdzić w tekście przepisu przed użyciem w grze.

Z geometrii (oko na wysokości `h`, przeszkoda o wysokości `H` w odległości poziomej `Δx` od oka) pierwsze widoczne miejsce na wodzie jest w odległości `d = h · Δx / (h − H)` od oka. Przed dziobem zostaje `d − (odległość oka od dziobu)`. Dla statków z gry wychodzi: ULCV 335 m (limit 500), Panamax 369 m (500), Feeder 158 m (limit 300, bo 2 L), Moss 486 m przy oku 58 m. To nie wymaga osobnego kodu w widoku: **ślepy sektor wynika sam z tego, że kamera patrzy zza stosu kontenerów**. Dodajemy tylko jedną liczbę na ekranie („woda zasłonięta: 335 m”) i podpowiedź, że przy dobijaniu pomaga obserwator na dziobie. Stąd kamera „Dziób”.

Horyzont to w przybliżeniu `3,57 · √h` km (h w metrach, geometrycznie; z refrakcją ok. 8 % dalej). Z oka na 43 m widać 23 km, z motorówki 5 km, więc z mostka duży statek widzi cały port, a mały tylko najbliższe okolice.

### 3.5. Struktura danych i kamery

Nowy moduł `bridge.mjs` (czyste funkcje, bez przeglądarki, z testami jak `replay.mjs`):

```js
// eyeFor(spec, mode) -> { x, y, h }   x: od śródokręcia ku dziobowi [m], y: w prawo [m], h: nad wodą [m]
// blindSector(spec, eye) -> { aheadM, limitM, ok }
export const NAV_HOUSE = { ulcv: 1 /* indeks wpisu bridge w decor */, heavylift: 0, carrier: 0, carrierw: 0 };  // reszta: pierwszy wpis `bridge`
export const EYE_FIX = { carrier: 40, carrierw: 40, lngm: 58 };
```

Zasada: `x, y` to środek wpisu `bridge` z `decorFor` (flaga w `NAV_HOUSE`, gdy statek ma dwa), `h` z `shipDims` jak w tabeli, `EYE_FIX` nadpisuje model. Dzięki temu nowy statek dostaje mostek automatycznie z `decorFor`, a „Jak dopisać kolejny statek” (`docs/nowe-statki.md`) zyskuje jeden krok: sprawdź oko w teście.

**Kamera jest jedna: sterówka** (oko z `eyeFor`, kierunek początkowy na dziób). Skrzydła mostka, obserwator na dziobie i rufa z pierwszej wersji planu zostały odłożone (część 13); parametr położenia mostka zostaje, bo statki go mają w różnych miejscach i właśnie to różnicuje widok.

## 4. Kamera, rozglądanie i lornetka

**Jedno miejsce:** sterówka. Pozycja oka z części 3, dom, w którym stoi kamera, nie jest rysowany.

- **Pole widzenia.** Poziomy ekran: poziomo 72°, ale pionowo co najmniej 40° (na krótkim telefonie poziomym pole poziome rośnie do ok. 100°). Telefon pionowo: pionowo 75°, co przy kadrze ok. 360×430 px daje poziomo ok. 65° (pełne 72° w tak wąskim kadrze rozciągałoby obraz przy brzegach).
- **Zakresy.** ±100° od dziobu (za plecami jest ściana), w pionie −35° do +25°. Horyzont zostaje poziomy; kołysanie dodajemy w etapie 2 i tylko małe.
- **Powrót na dziób:** podwójne dotknięcie albo `Home`.

| Co | Mysz i klawiatura | Dotyk |
|---|---|---|
| Rozglądanie | przeciągnięcie, `,` i `.` (lewo, prawo), `PageUp`/`PageDown` (góra, dół); strzałki zostają przy sterze i obrotach | przeciągnięcie palcem w obszarze 3D |
| Przełączenie mapa ↔ widok z mostka | `U`, przycisk w kolumnie przycisków mapy (ten sam przycisk w widoku z mostka wraca do mapy) | ten sam przycisk |
| Lornetka | `Shift+U` i przycisk w widoku z mostka | przycisk |

### 4.1. Tryb lornetki

Cel: obejrzeć coś daleko (pławę, statek na kotwicowisku, brzeg), bez żadnych przycisków na obrazie.

- **Wygląd:** okrągła (albo dwa koła) czarna maska z miękkim brzegiem, lekkie, wolne drżenie obrazu, kreski podziałki jak w lornetce morskiej. Pole 72° → ok. 10° przy domyślnym 7× (jak lornetka 7×50, której pole to ok. 7°).
- **Zoom** to część patrzenia: kółko myszy, szczypanie albo `+`/`−`, w zakresie 3×–12×. Przeciąganie obraca lornetkę, a obrót jest wolniejszy przy większym zoomie (kąt na piksel zależy od pola).
- **Jedyne elementy:** przycisk wyjścia ✕ w rogu, `Esc` albo `Shift+U`. Nic więcej: ani ster, ani obroty, ani pauza, ani odczyt. Strzałki w tym trybie rozglądają się, a sterowanie jest wyłączone.
- **Bezpieczeństwo (założenie do potwierdzenia):** statek płynie dalej na ostatnich nastawach steru i maszyny, więc lornetka kończy się sama: przy kontakcie, zacumowaniu, końcu zadania oraz gdy istniejąca prognoza kontaktu (kontury 30/60/90 s) pokazuje kontakt w ciągu 20 s. Obraz miga wtedy ramką i wraca do widoku z mostka.
- **Koszt:** niski. To zmiana pola widzenia kamery, maska 2D na canvasie i wyłączenie obsługi klawiszy; scena ta sama.

Strzałki, `Q`/`E`, `Z`/`X`, `N`/`M` i reszta literowych skrótów zostają jak są poza lornetką. Wolne litery po sprawdzeniu `onKey`: `a`, `s`, `u`; cyfry są wolne poza modalną powtórką. Gesty działają **tylko w obszarze canvasu 3D**.

## 5. Warianty techniczne

| | **T1. Wspólna scena z powtórką, dane z zapisu (rekomendacja)** | T2. Osobny, lekki silnik 3D | T3. Panorama 2D bez WebGL | T4. Film z zewnętrznego modelu |
|---|---|---|---|---|
| Idea | kamera oka w `createReplay3D`; dane z ogona `app.rec` | nowy mały renderer zoptymalizowany pod widok z mostka | pasek „widok panoramiczny” rysowany w 2D: niebo, morze, sylwety statków i lądu po namiarach | użycie eksportu do filmu (`export.mjs`) do wygenerowania „realistycznego” klipu |
| Wygląd | jak powtórka, z rozszerzeniami z części 7 | dowolny | schematyczny, bez pokładu | najładniejszy, ale nie na żywo |
| Koszt | niski–średni: wydzielenie sceny i kamera | wysoki (duplikacja terenu, statków, testów) | niski | nie nadaje się (minuty generowania na klip) |
| Ryzyko | dwa konteksty WebGL, wydzielenie sceny bez regresji powtórki | dwa miejsca do utrzymania | słaby efekt „bycia na statku” | niewykonalne w ×1 |
| Wydajność | dobra, scena znana (55–85 tys. trójkątów) | potencjalnie lepsza | najlepsza | n/d |
| Wniosek | **wybrać** | odrzucić | **rezerwa** dla urządzeń bez WebGL (po etapie 2, ok. 1–2 dni) | odrzucić |

### 5.1. Jak działa T1

1. **Wydzielenie sceny.** Z `createReplay3D` wydzielamy to, co nie zależy od źródła czasu i kamery: budowa sceny (`build`), teren, statki stojące, holowniki, liny, ślady, NPC. API powtórki zostaje bez zmian, testy `replay-ui` (186 sprawdzeń telefon, 128 komputer) mają zostać zielone. To pierwszy commit etapu 1, osobno od widoku.
2. **Kamera oka.** Obok `updateCamera` (orbita) dochodzi `setEye({ x, y, h, yaw, pitch, fov })`, która ustawia kamerę w układzie statku (obrót o kurs ψ, pozycja z `eyeFor`). Płaszczyzna `near` 0,3–0,5 m, `far` ok. 12 km, mgła kryje granicę.
3. **Dane na żywo z zapisu.** Co klatkę: `t = koniec zapisu − 0,1 s`, `poseAt(rec, t)`, `npcAt`, `linesAt`, `trailOf`. Opóźnienie obrazu o 0,1 s względem fizyki jest niezauważalne, a nic nowego nie trzeba pisać po stronie danych. Jeśli ruch będzie widocznie skokowy (10 Hz), dodajemy ekstrapolację ruchem jednostajnym z `u`, `v`, `r` (kilka linii).
4. **Symulacja się nie zatrzymuje.** W odróżnieniu od powtórki widok nie ustawia `app.replayOpen` (który przerywa `advance`). Zamiast tego własny znacznik `app.bridgeOpen` służy tylko do wyciszenia rysowania 2D (część 8).
5. **Powtórka i widok dzielą jedną scenę.** Po zakończeniu manewru otwarcie powtórki zamyka widok na żywo (ten sam canvas i kontekst WebGL), więc w pamięci jest zawsze jedna scena.

Odrzucone w T1: czytanie wprost z `app.s` (dokładniejsze, ale wymaga adaptera dla NPC, lin, holowników i śladów, czyli duplikuje to, co zapis już robi; wracamy do tego w etapie 2 tylko dla morza otwartego i piratów).

## 6. Układ na ekranie: widok wymienny z mapą

**Zasada (od użytkownika):** widok z mostka jest **wymienny na aktualny widok**, a **przycisk przełącza** oba widoki. W jednej chwili widać tylko jeden. Przycisk stoi w kolumnie przycisków mapy (obok oka „sama mapa” i kamery); w widoku z mostka stoi w tym samym miejscu i wraca do mapy. Klawisz `U`.

Widok z mostka **zastępuje obszar mapy**: ten sam obszar, w którym jest dziś mapa (pod paskiem u góry, nad przyciskami sterowania). Rysowanie mapy 2D wstrzymujemy, kiedy jej nie widać (symulacja idzie dalej), minimapa i kompas znikają razem z mapą.

| W widoku z mostka | Zostaje (podstawowe) | Chowa się (jest na mapie) |
|---|---|---|
| sterowanie | ster (lewo, prosto, prawo) i obroty (naprzód, stop, wstecz): na telefonie sześć półprzezroczystych przycisków dotykowych jak w trybie `K`, na komputerze klawiatura i panel w trybie kompaktowym | karty „Odbijanie” i „Dobijanie”, rzędy holowników i steru dziobowego, lista misji |
| informacja | jedna linia: kurs, prędkość, do celu (odległość) | przyrządy, predykcja 30/60/90 s, skala, kompas, minimapa |
| przyciski | przełącznik widoku, pauza, lornetka, wyciszenie dźwięku | oko „sama mapa”, kamera, jakość mapy, przełączniki ruchu |
| okna | karta wyniku, baner kontaktu, okno gratulacji: pokazują się nad widokiem jak dziś | – |

Holowniki i ster dziobowy wygaszają się same przy prędkości ([kapitanat-assist-fade]), więc w widoku z mostka nie są potrzebne w czasie rejsu; przy dobijaniu wracasz do mapy, gdzie jest wszystko. To moje założenie o „podstawowych” elementach, do potwierdzenia (część 14).

**Na trzech urządzeniach** (szkice w podglądzie, każdy w trzech stanach: mapa, widok z mostka, lornetka):

| | Telefon pionowo (360×654) | Telefon poziomo (704×285) | Komputer (1440×900) |
|---|---|---|---|
| Obszar 3D | od paska u góry do przycisków u dołu, ok. 360×430 | cały ekran poza paskami przycisków | obszar mapy po lewej, ok. 1060×760 |
| Pole widzenia | pionowo 75° (poziomo ok. 65°) | poziomo 72° do 100°, pionowo ≥ 40° | poziomo 72° |
| Sterowanie | 6 przycisków dotykowych u dołu, przełącznik i lornetka w kolumnie przycisków | przyciski po bokach jak w trybie dotykowym | panel maszyny po prawej w trybie kompaktowym, klawiatura |
| Lornetka | pełny obszar 3D, tylko ✕ | pełny obszar 3D, tylko ✕ | pełny obszar 3D, tylko ✕ |

**Orientacja i zmiana rozmiaru.** `resize` sceny już istnieje (`ctl.resize`); przy obrocie telefonu przeliczamy pole widzenia (tabela wyżej), a widok zostaje włączony.

**Dostępność.** Opis zastępczy canvasu („Widok z mostka: statek … kurs …, odległość do celu …”), obsługa klawiatury, `prefers-reduced-motion` wyłącza kołysanie i falowanie.

**Co z wersją 1 planu (pas u góry, okno w oknie, pełny ekran z minimapą):** zamiast tego decyzja użytkownika o wymiennych widokach. Pas i okno zostają w części 13 jako ewentualne rozszerzenia, jeśli ktoś zechce widzieć mapę i widok jednocześnie (karta wyboru z 10:53 UTC wybrała „pas”, ale późniejsza wiadomość z 10:59 jest dokładniejsza i ma pierwszeństwo).

## 7. Co pokazać

| Element | Źródło danych | Koszt | Etap |
|---|---|---|---|
| Niebo (gradient, tarcza słońca), horyzont z mgiełką | stałe + pora dnia | niski | 1 |
| Woda: materiał z połyskiem i normalną, przesuwający się wzór (daje poczucie prędkości) | stałe; wiatr zmienia gęstość | niski | 1 prosta, 2 pełna |
| Własny statek: pokład, ładunek, dziób, burta; **bez domu, w którym jest kamera** | `buildShipGeo` | niski | 1 |
| Ląd, nabrzeża, mola z konturów OSM | jest (`buildTerrain`) | – | 1 |
| Inne statki w ruchu, statki stojące, holowniki, liny | jest | – | 1 |
| Fala dziobowa i kilwater widziane z oka | ślad z zapisu, sprite piany przy dziobie przy v > 3 kn | średni | 2 |
| Kołysanie od wiatru (tylko obraz) | wiatr lokalny; `Hs ≈ 0,0212·U²` dla w pełni rozwiniętego morza, zmniejszane przy brzegu; kołysanie ≤ 1,5° dla statków ≥ 200 m, do 6° dla kutra (heurystyka) | niski | 2 |
| Jedna linia odczytu (kurs, prędkość, odległość do celu) | stan gry | niski | 1 |
| Lornetka (zoom 3×–12×, maska, drżenie, auto-wyjście) | pole widzenia kamery | niski | 1 |
| Pławy i znaki wzdłuż toru | `axis` (tor), co 500–1000 m, para po obu stronach | średni | 3 |
| Latarnie i światła główek mola | końce odcinków brzegu wchodzących w wodę (`terr.edges`) albo ręczna lista | średni | 3 |
| Place kontenerowe, żurawie, magazyny, zbiorniki | generator z ziarnem wg `quays` i rodzaju portu, w głębi lądu 30–200 m od krawędzi | średni–wysoki | 3 |
| Mewy (sprite’y, do 12) | tylko blisko lądu, tak samo jak dźwięk mew (`sndShore`) | niski | 3 |
| Pora dnia: dzień, zmierzch, noc; **światła nawigacyjne** (burtowe: czerwone z lewej, zielone z prawej, topowe, rufowe; światła pław) | przełącznik, domyślnie z motywu jasny/ciemny (jak powtórka) | średni | 3 |
| Prawdziwe budynki (Overture Maps: `buildings` z wysokościami), punkty orientacyjne ręcznie (latarnie, mosty, kominy) | nowy potok danych | wysoki | 4 |
| Powtórka manewru oglądana z mostka | `replay3d.mjs`, tryb kamery | niski po etapie 1 | 4 |

**Zrobione celowo prosto:** brak deszczu, brak mgły wpływającej na widoczność, brak cieni (najdroższa część „Realistycznego”).

**Dla ciekawości: dlaczego pławy mają dwa kolory w zależności od portu.** Znaki lateralne mają kolory zależne od regionu IALA. W regionie A (Europa, Afryka, większość Azji, Australia) wchodząc do portu masz **czerwone po lewej, zielone po prawej**. W regionie B (Ameryki, Japonia, Korea, Filipiny) jest odwrotnie, jak w przysłowiu „red right returning”. Z 18 portów gry w regionie B są Los Angeles, Nowy Jork, Balboa, Cristóbal i Santos. To z mojej wiedzy, bez sprawdzania w źródle; przed etapem 3 do weryfikacji. Przy okazji wizualizacja pławy uczy gracza, po której stronie toru jest.

**Wygląd.** Domyślnie „Realistyczny” bez cieni (gradient nieba, mgiełka, połysk wody), bo z poziomu oczu zabawkowa makieta wygląda gorzej niż z góry. „Makieta” zostaje jako tryb oszczędny na słabych telefonach (adaptacja jakości, część 8).

## 8. Wydajność (telefon w pierwszej kolejności)

**Budżet na klatkę:** ≤ 80 tys. trójkątów w kadrze, ≤ 150 wywołań rysowania, jeden materiał z kolorami wierzchołków (jak dziś), bez cieni. Siatki scalamy zamiast używać instancji (znany problem: [WebKit 218949, wolne rysowanie instancjonowane na iPhone 12 Pro](https://bugs.webkit.org/show_bug.cgi?id=218949)), więc place kontenerowe i budynki z etapów 3–4 to scalone siatki, nie `InstancedMesh`.

**Rozdzielczość i tempo.** DPR ograniczony do 1,5 na telefonie (obszar 360×430 → 540×645 px, ok. 0,35 Mpix; pełny ekran pionowy ok. 0,7 Mpix), 30 kl./s na telefonie, 60 na komputerze. Wynik pomiaru w powtórce (render programowy SwiftShader, bez GPU): Makieta 12–15 ms, Realistyczny z cieniami 32 ms; na GPU telefonu powinno być wielokrotnie szybciej, ale **to nie jest pomiar na urządzeniu**.

**Adaptacja.** Licznik z ostatnich 60 klatek; gdy średnia > 22 ms: kolejno (1) DPR 1,5 → 1, (2) wyłączenie fal, mew i mgiełki, (3) tempo 30 → 20 kl./s, (4) wygląd „Makieta”. Powrót w górę po dwóch minutach spokoju. Przycisk „Jakość” w menu widoku pozwala zablokować wybór.

**Teren.** Dziś teren to jedna duża siatka (55–85 tys. trójkątów w typowym porcie), rysowana w całości. Z poziomu oka większość jest poza polem widzenia, więc w etapie 2 dzielimy go na kafle ok. 1 km, żeby odcinanie widocznością działało. Etap 1 może zostać bez podziału, jeśli pomiar na telefonie pokaże zapas.

**Dwa konteksty WebGL.** Phaser ma własny kontekst, Three drugi. Przeglądarki mobilne ograniczają liczbę kontekstów i pamięć, a kontekst potrafi zginąć w tle. Obsługa `webglcontextlost` i odtworzenie sceny z `app.rec` (powtórka robi to przy każdym otwarciu: `rpFreshCanvas`). Gdy widok 3D zastępuje mapę (zawsze, bo widoki są wymienne), **pomijamy rysowanie 2D** (symulacja idzie dalej: `advance` zostaje w pętli Phasera, więc nie można jej uśpić; do sprawdzenia przy implementacji, jak dokładnie pominąć rysowanie, nie psując minimapy i kompasu).

**Tempo.** ×1 i ×2: pełny widok. ×5, ×10 i ×30: widok działa dalej (dane są z zapisu, więc nic nie trzeba dopisywać), ale jako przyspieszony film: statek o 12 w. przesuwa się wtedy o ok. 1–3 m na klatkę, więc obraz jest czytelny, tylko ślady i fale „biegną”. Żeby nie palić telefonu na darmo, powyżej ×2 rysujemy 20 kl./s i pokazujemy napis „Przyspieszenie ×N”. Pauza: obraz stoi, ale można się rozglądać.

**Rozmiar.** `bridge.mjs` ok. 15–25 KB, zmiany w szablonie ok. 10–15 KB, razem ok. +1 % do 3,13 MB gry. Three.js dalej leniwie (jedno ładowanie dla powtórki i widoku).

**Bateria.** Rysujemy tylko, gdy kafelek jest widoczny i karta aktywna (`document.visibilityState`); w trybie oglądania na telefonie (pełny ekran, brak dotyku przez 60 s) obniżamy do 20 kl./s.

## 9. Integracja z grą

- **Zdarzenia:** `loadScenario`, „Od nowa” i zmiana portu w rejsie przebudowują scenę (teren z pamięci podręcznej `terrainOnce`); `rewind` ścina zapis, więc kamera robi skok, który maskujemy zaciemnieniem 150 ms.
- **Wynik i powtórka:** karta wyniku pokazuje się nad widokiem, a przycisk „Powtórka 3D” działa jak dziś; otwarcie powtórki zamyka widok na żywo (jeden kontekst). Przy kontakcie widok zostaje, a baner się pokazuje; przy dobiciu karta wyniku kończy zadanie.
- **Zapamiętanie:** `kap.bv` w `localStorage`: pora dnia, wygląd, jakość, ostatni zoom lornetki. Gra zawsze startuje na mapie (jak dziś), a widok z mostka włącza się przyciskiem, żeby nikt nie dostał 3D bez prośby.
- **Dźwięk:** etap 3 może dostać kierunek (pan) z `yaw` kamery dla mew i silników NPC (`audio.mjs` dostaje `snap`).
- **Język:** wszystkie napisy w `__()`, `node i18n/extract.mjs --write`, tłumaczenia w `i18n/tr.mjs`.
- **Testy:** `bridge.test.mjs` (oko i kamery 17 statków, ślepy sektor, kołysanie, generator pław), `tests-e2e/bridge-ui.mjs` (przełączanie mapa ↔ widok z mostka na trzech formatach, tylko podstawowe elementy, lornetka bez przycisków poza ✕ i auto-wyjście, brak nakładania, tempo ×5 (20 kl./s i napis), pauza, konsola bez błędów, brak regresji `replay-ui`).
- **Wdrożenie:** etapy 1–3 to jeden plik jak dotąd (procedura z `kapitanat-deploy`). Etap 4 dokłada pliki scenerii obok gry (`/gry/kapitanat/gra/…`), co wymaga rozszerzenia procedury i zgody użytkownika (obecna zgoda obejmuje nowe pliki w folderze `kapitanat/`). W podglądzie w artefakcie CSP blokuje `fetch`, więc scenerię trzeba tam wkleić.

## 10. Etapy i szacunek

Dni = dni pracy jednej sesji z Claude, razem z testami w przeglądarce z renderem programowym. Rozrzut ±40 %. Każdy etap kończy się czymś, co można obejrzeć, i bramką decyzji (nic nie idzie na `main` bez „cpd”).

| Etap | Zakres | Co zobaczysz | Dni |
|---|---|---|---|
| **1. Pierwszy widok z przełącznikiem i lornetką** | wydzielenie sceny z `replay3d.mjs` bez zmiany zachowania (osobny commit, testy `replay-ui` zielone); `bridge.mjs` z tabelą mostków i testami; kamera oka na żywo, dom własny wyłączony; rozglądanie; niebo, horyzont, woda; przycisk i klawisz `U` (mapa ↔ widok), tylko podstawowe sterowanie, jedna linia odczytu; korekta pokładu lotniskowców w `shipDims` (osobny commit, część 3.3); **lornetka** z maską, zoomem i auto-wyjściem; tempo ×1–×2 pełne; 4 języki; testy | przycisk w kolumnie mapy, Rotterdam z mostka każdego z 17 statków, lornetka | 4–5 |
| **2. Życie wokół statku** | fala dziobowa i kilwater z oka, kołysanie od wiatru, adaptacja jakości, pominięcie rysowania 2D, podział terenu na kafle, odczyt na żywo dla morza otwartego i piratów | piraci widziani z mostka, płynny obraz na słabym telefonie | 2–3 |
| **3. Port i morze z treścią** | pławy IALA A/B z toru, latarnie na główkach, place kontenerowe, żurawie i magazyny z generatora, mewy, dzień/zmierzch/noc ze światłami nawigacyjnymi, stan morza z wiatru | wejście do Rotterdamu nocą po światłach pław | 5–6 |
| **4. Prawdziwe nabrzeża** (po obejrzeniu etapu 3) | budynki z Overture Maps w 18 portach (pobranie, uproszczenie, limity), ręczne punkty orientacyjne, powtórka oglądana z mostka, żyroskop, strojenie na prawdziwych telefonach | port z prawdziwą zabudową | 6–8 |

Razem etapy 1+2: **6–8 dni** (od tego momentu funkcja jest sensowna i można ją wdrożyć), z etapem 3: **11–14 dni**, z etapem 4: **17–22 dni**.

**Kolejność, którą rekomenduję:** 1 → **pomiar na telefonie użytkownika** (czy wyszło 30 kl./s, czy nie grzeje) → 2 → 3, a 4 dopiero po obejrzeniu 3. Etap 1 zaczynamy od wydzielenia sceny i krótkiego pomiaru liczby klatek w kadrze telefonu pionowego, żeby ewentualne zmiany budżetu (część 8) znać przed budową reszty.

## 11. Ryzyka

| Ryzyko | Skutek | Jak ograniczamy |
|---|---|---|
| Brak pomiaru na prawdziwym telefonie/GPU (wszystkie testy dotąd w SwiftShader) | niedoszacowany koszt klatki; nagrzewanie | bramka po etapie 1 z liczbą kl./s na telefonie użytkownika; adaptacja jakości od razu w etapie 2 |
| Wydzielenie sceny psuje powtórkę | regresja w gotowej funkcji | osobny commit bez zmiany zachowania; testy `replay-ui` i `export` muszą przejść przed dalszą pracą |
| Zgubiony kontekst WebGL (Safari, w tle, pamięć) | czarny obszar | `webglcontextlost`, odtworzenie z `app.rec`, komunikat |
| Z poziomu oka widać „goły” teren: płaski ląd bez budynków | brzydko, nuda | etap 3 (generator) przed pokazaniem szerzej; w podglądzie widać, jak bardzo to zmienia obraz |
| Z-fighting i precyzja głębi przy `far` 12 km i `near` 0,3 m | migotanie nakładek (stone, cope) | dynamiczne `near` jak w `applyCam`, nakładki z `polygonOffset`, w razie potrzeby wąskie `far` |
| Dane `rec` w morzu otwartym i przy piratach nie istnieją | widok niedostępny tam | etap 1: komunikat; etap 2: odczyt wprost z `app.s` i `pir.sk` |
| Rozjazd realiów: oko lotniskowców, kule Moss | złe wrażenie lub błędny ślepy sektor | tabela `EYE_FIX` do kalibracji; weryfikacja w źródłach w etapie 1 |
| Choroba lokomocyjna (obrót świata, kołysanie, drżenie lornetki) | część graczy odpada | horyzont poziomy, kołysanie ≤ 1,5° i wyłączalne, drżenie lornetki bardzo małe, `prefers-reduced-motion` |
| Lornetka bez sterowania: statek płynie dalej na ostatnich nastawach | kolizja, której gracz nie widzi na mapie | auto-wyjście przy kontakcie i przy prognozie kontaktu w ciągu 20 s, ramka ostrzegawcza; założenie do potwierdzenia |
| Pionowy kadr telefonu jest wąski | zniekształcenie albo za małe boczne pole | pionowe pole 75° (poziomo ok. 65°), obracanie palcem; pole w ustawieniach dopiero po pomiarach |
| Waga etapu 4 i nowych plików | zmiana procedury wdrożenia | etap 4 jest opcjonalny i osobna zgoda |

## 12. Prawdziwe nabrzeża portów (kierunek na później)

**Prośba użytkownika (2026-12-13):** docelowo rozważyć możliwość oglądania nabrzeży prawdziwych portów, np. przez integrację z Google Maps; nie musi być doskonałe; jeśli okaże się skomplikowane i kosztowne, nie w pierwszym kroku. Następna wiadomość tego samego dnia zawęziła to do **prostych znaczników z linkami do Google Street View na mapie 2D** (przykład: port w Gdyni). Te znaczniki robi **osobny wątek** („Dodać znaczniki Street View w portach”), więc tu ich nie dublujemy; poniżej tylko to, co dotyczy sceny 3D. **Decyzja z 11:14 UTC: „google view nie robimy”.** Wiersze R3 i R4 zostają jako zapis, dlaczego odpadły.

| | Co to jest | Koszt i ryzyko | Wniosek |
|---|---|---|---|
| **R0. Generator scenerii** (etap 3) | place kontenerowe, żurawie, magazyny rozstawione wzdłuż `quays`, ziarno na port | 0 zł, brak licencji; „podobne do prawdziwych”, nie prawdziwe | **w planie** |
| **R1. Budynki i obiekty z Overture Maps / OSM** (etap 4) | motyw `buildings` (OSM ma najwyższy priorytet, dochodzą Esri Community Maps i ML od Microsoft i Google; atrybut `height`; licencja ODbL, jak nasze kontury), plus ręczna lista latarni, mostów, kominów | 0 zł licencji, atrybucja OSM (już jest); praca: potok pobrania, uproszczenie, limity rozmiaru, nowe pliki obok gry. Wysokości nie wszędzie, reszta heurystyką | **najlepsza droga do prawdziwych nabrzeży bez kosztu** |
| **R2. Zdjęcia lotnicze jako tekstura gruntu** | zdjęcie nałożone na płaski ląd | licencje różne (część krajów udostępnia otwarcie, usługi Google, Esri i Bing wymagają klucza i zabraniają zapisu), duże pliki; z poziomu wody płaska tekstura bez wysokości wygląda słabo | odrzucić jako samodzielne |
| **R3. Google Photorealistic 3D Tiles** (Map Tiles API) przez renderer 3D Tiles w Three.js | fotogrametria miasta, najbliżej „prawdziwych nabrzeży” | wymaga **klucza API i włączonych rozliczeń**; kategoria Enterprise, stawki nie ustaliłam; do 10 000 zapytań o korzeń kafli dziennie na projekt; sesja do 3 godzin; **zakaz pobierania z wyprzedzeniem i zapisu**, tylko do wizualizacji, **własne bryły można nakładać, ale nie wolno ich wyprowadzać z kafli**; wymagane logo i atrybucje Google. W grze publicznej i darmowej każdy gracz zużywa limit i rachunek właściciela klucza. Technicznie: transformacja współrzędnych globalnych na nasze metry, ukrycie naszego lądu albo wody kafli, rozjazd kilku metrów względem konturów OSM (przy dobijaniu na metr to widać), a fotogrametria z poziomu wody wygląda gorzej niż z góry | **odpada** (decyzja użytkownika, 2026-12-13 11:14 UTC); dawny zwiad 2–3 dni (etap 4b) usunięty z planu |
| **R4. Cesium ion (OSM Buildings, World Terrain)** | podobne strumieniowanie, tańsze warunki | nie sprawdzałam warunków | nie rozważamy; do ewentualnego powrotu do tematu |
| **Linki Street View na mapie 2D** | znacznik z linkiem otwierającym zdjęcia w Google Maps | prosty, bez klucza (zwykły link), osobny wątek | poza tym planem; w widoku 3D nie dublujemy |

**Rekomendacja:** w pierwszym kroku nic z tego poza R0 w etapie 3, a po obejrzeniu etapu 3 R1 (Overture) jako etap 4. Zostawiamy punkt zaczepienia: budowa scenerii portu to jedna funkcja `buildScenery(port)`, którą później można podmienić na R1 bez ruszania reszty.

## 13. Odrzucone i pomysły na później

| Pomysł | Dlaczego nie teraz |
|---|---|
| Osobne okno przeglądarki z widokiem 3D (drugi monitor) | wymaga wymiany stanu między oknami (BroadcastChannel) i drugiej kopii sceny; zysk tylko na komputerze z dwoma monitorami |
| Sterowanie przez przechylanie telefonu | konflikt z trzymaniem telefonu podczas sterowania; żyroskop do rozglądania w etapie 4 |
| Swobodne latanie kamerą | trudne na telefonie; wystarczy jedno miejsce (sterówka) |
| Kamery skrzydeł mostka, obserwatora na dziobie i rufy (wersja 1 planu) | użytkownik: wystarczy jedno miejsce; wrócić, jeśli zechcesz oglądać burtę przy dobijaniu (pozycje: `x` oka, `y = ±(B/2 + 1,2)`, dziób `x = L/2 − 4`) |
| Pas 3D u góry z mapą pod spodem, okno w oknie (wersja 1 planu) | użytkownik: widoki mają być wymienne; do rozważenia po etapie 1, jeśli ktoś będzie chciał widzieć oba naraz |
| Deszcz, mgła zmieniająca trudność | zmiana rozgrywki; użytkownik wybrał samą kosmetykę (2026-12-13 11:14 UTC), więc tylko wyglądem |
| Google Photorealistic 3D Tiles i zwiad (etap 4b) | użytkownik: „google view nie robimy” (2026-12-13 11:14 UTC); powody w części 12 |
| Tryb „autopilot na prostych odcinkach” dla długich rejsów | zmiana rozgrywki, osobny temat |
| Dźwięk przestrzenny z kierunkiem w widoku | mały dodatek po etapie 3 |
| Życie na wodzie: rybacy, łodzie pilotowe dobijające do burty, żaglówki | po etapie 3, jako rozszerzenie generatora ruchu NPC |

## 14. Pytania i odpowiedzi

Cztery pytania z wersji 2 są rozstrzygnięte (użytkownik, 2026-12-13 11:14 UTC). Układ ekranu rozstrzygnięty wcześniej (widoki wymienne, przycisk przełączający).

1. **Noc i światła nawigacyjne** w etapie 3: **tak.**
2. **Mgła i deszcz:** **tak, wyłącznie kosmetyka**, wyłączalna, bez wpływu na trudność i punkty.
3. **Etap 4 (prawdziwe budynki z Overture):** **później**, po obejrzeniu etapu 3.
4. **Kalibracja lotniskowca:** **tak, jeśli wartość jest realna.** Jest: ok. 20 m (część 3.3 punkt 1). Poprawka `D` lotniskowców w etapie 1, osobny commit.

**Założenia, które przyjmuję, jeśli nie odpowiesz inaczej:**

- „Podstawowe sterowanie” w widoku z mostka to **ster i obroty** (plus przełącznik widoku, pauza, lornetka, wyciszenie); holowniki, ster dziobowy, karty dobijania i odbijania są tylko na mapie.
- **Lornetka kończy się sama** przy kontakcie i gdy prognoza pokazuje kontakt w ciągu 20 s, bo statek płynie dalej bez sterowania.

## 15. Źródła i co jest zweryfikowane

- SOLAS V/22, dwie długości lub 500 m i 10° na ślepy sektor: [AMSA, komunikat 14/2022](https://www.amsa.gov.au/about/regulations-and-standards/marine-notice-14-2022-ensuring-navigation-bridge-visibility) (sprawdzone). Reszta przepisu (łączny kąt, 225°): z pamięci, do potwierdzenia.
- Rząd wielkości wysokości mostka dużych kontenerowców (ok. 43–53 m nad wodą dla koncepcji z mostkiem na dziobie): [Maritime Executive, „The Forward Bridge in Future Container Shipping”](https://www.maritime-executive.com/article/the-forward-bridge-in-future-container-shipping). To koncepcja, nie wymiary statku z gry; służy tylko do sprawdzenia rzędu wielkości oka ULCV (43 m w tabeli).
- Instancje na iPhonie: [WebKit 218949](https://bugs.webkit.org/show_bug.cgi?id=218949).
- Google Photorealistic 3D Tiles: [użycie i rozliczenia](https://developers.google.com/maps/documentation/tile/usage-and-billing) (klucz API i rozliczenia wymagane, 10 000 zapytań o korzeń dziennie, sesja 3 h; stawka za 1000 zapytań i miesięczny darmowy limit **nie ustalone**, strona użycia ich nie podaje, a wspomniany kredyt 200 USD kończył się w lutym 2025) oraz [zasady](https://developers.google.com/maps/documentation/tile/policies) (logo i atrybucje, zakaz zapisu i wyprowadzania obiektów, tylko wizualizacja; odczytane z kopii stron z października 2026).
- Overture Maps, motyw budynków: [przewodnik](https://docs.overturemaps.org/guides/buildings) (źródła: OSM, Esri Community Maps, ML Microsoft i Google; wysokości łączone między źródłami; licencja ODbL; kopia strony z grudnia 2026).
- Z własnej wiedzy, **niesprawdzone w źródle w tej analizie**: kolory pław IALA A i B i lista portów regionu B, wzór na wysokość fali `0,0212·U²`, wysokość pokładu lotniczego ok. 18–20 m, wzór horyzontu `3,57·√h`.
- Dane z kodu (stan `main` b517c82): `shipDims` i `buildShipGeo` w `ui-prototype/replay3d.mjs`, `decorFor` i `makeOutline` w `ui-prototype/template.html`, `SHIPS` w `ship-sim-prototype/sim.mjs`. Przeliczenie tabeli w części 3.2 jest odtwarzalne z tych funkcji.
- Przeprowadzone próby: Overpass (`overpass-api.de`) nie odpowiedział z środowiska, w którym powstała analiza (połączenie zerwane), więc **liczby obiektów scenerii (żurawie, pławy, budynki) w portach nie zostały policzone**; etap 4 zaczyna się od takiego pomiaru na Overture Maps, tym samym potokiem co kontury portów (`ui-prototype/world/real-src/README.md`).

Powiązane dokumenty: [powtorka-3d.md](powtorka-3d.md) (scena, kamery, wygląd), [holowniki.md](holowniki.md), [npc-i-slady.md](npc-i-slady.md), [nowe-statki.md](nowe-statki.md) (jak dopisać statek), [wersje-jezykowe.md](wersje-jezykowe.md).
