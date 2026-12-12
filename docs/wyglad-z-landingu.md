# Wygląd statku i konturów prognozy jak na stronie startowej (2026-12-11)

Na prośbę użytkownika („zmień wygląd statku na taki jak na tym zdjęciu i te kształty pokazujące, gdzie będzie za 30, 60, 90 s, też takie jak na tym zdjęciu”).
Zdjęcie to zrzut animacji z początku strony startowej (`ui-prototype/landing/index.template.html`, funkcje `drawShip` i `predict`): kontenerowiec z kolorowymi kontenerami,
czerwoną obwódką kadłuba i białą nadbudówką na rufie oraz złote przerywane kontury kadłuba wzdłuż kropkowanego toru. Gra używa teraz tych samych liczb, więc statek i prognoza wyglądają tak samo jak w animacji.

**Ślad na wodzie zostaje taki, jak był („pianka”).** Użytkownik najpierw poprosił też o ślad jak na zdjęciu (szara wstęga za rufą), ale po obejrzeniu podglądu kazał go przywrócić. Rysowanie śladu jest więc bez zmian (`wkPuffs`, opis w `docs/npc-i-slady.md`). Wstęga z landingu (dwie warstwy, krycie 0,26 i 0,5, szerokość rosnąca z wiekiem) leży w historii tej pracy w łatce `kapitanat-wyglad/wyglad-z-landingu-ze-wstega.patch` w plikach projektu, gdyby wróciła taka prośba.

## Co się zmieniło

| Element | Dawniej | Teraz (stałe w `template.html`: `LOOK`, `GHOST`, `WK`) |
|---|---|---|
| Kadłub statku gracza | jednolity, kolor z motywu (w ciemnym motywie jasny), cienka ciemna krawędź | ciemny `#16303d` (jasny motyw `#22333b`), obwódka stonowana stalowoniebieska (od 2026-12-12, dawniej czerwona `#c0392b` jak na landingu; ciemny motyw `#8aa3af`, jasny `#647f8c`), grubość `0,016·L` w pikselach, od 1,6 do 3,4 px |
| Ładownia kontenerowców (ULCV, Panamax, Feeder) | jednolity szary prostokąt na pole | rzędy kolorowych kontenerów: 4 w poprzek, komórki długie na ok. 0,052 L, 12 % pól pustych, kolory z palety landingu; komórki poza obrysem dziobu są pomijane; z daleka (kadłub krótszy niż 24 px) wraca jednolite pole |
| Inne ładownie (barka, kabotażowiec, pokład lotniskowca) | szare pola | bez zmian, ale na ciemnym kadłubie |
| Nadbudówka | kolor z motywu z obrysem | biała `#eef3f4` z szarym pasem `#9fb3bb` na rufowej ćwiartce |
| Kontury 30/60/90 s | pełna linia 2 px, krycie malało 1 / 0,72 / 0,48, wypełnienie 0,14 / 0,10 / 0,06 | linia przerywana 5 px kreska i 4 px przerwy, 1,6 px, krycie 0,85 i wypełnienie 0,10, wszystkie trzy jednakowe; kolor z motywu (`--predict`, w ciemnym `#f0b23c`). **Od 2026-12-12 w grze:** pełna cienka linia 1,1 px, krycie 0,30 / 0,19 / 0,11 (maleje z czasem), zob. `przezroczystosc-konturow.md` |
| Tor prognozy | kreskowany 8 px / 6 px, krycie 0,55 | złote kropki co 9 px (promień 1,3 px), krycie 0,65; znaczniki co 10 s zostają jako nieco większe kropki |
| Legenda prognozy (tabela 30/60/90 s) | ramka pełna, przezroczystość malała | ramka przerywana z lekkim złotym tłem, wszystkie trzy jednakowe (od 2026-12-12: ramka pełna 1 px, trzy malejące przezroczystości jak kontury) |

Bez zmian: ślad na wodzie („pianka”), znacznik z daleka (celownik D, `docs/znacznik-statku.md`), wektory ruchu, lampy burtowe, ster, holowniki i ster dziobowy, kontur kontaktu (pełny, zielony lub czerwony, bo to ostrzeżenie), statki stojące, NPC (kadłuby), ilustracje z `art.mjs`, powtórka 3D.

## Gdzie w kodzie

- `drawShipBody` (kadłub, nadbudówka, ładownia; gałąź `ghost` rysuje kontury prognozy), `drawContainers` (siatka kontenerów w jednym polu ładowni), `LOOK`, `GHOST`, `CONT_SHIPS`, `cellHash` (ten sam skrót co w landingu, więc wzór pól jest podobny).
- `drawPrediction`, `dotLine` (kropkowany tor), `dashLine` (istniejąca funkcja, teraz także dla obrysu kadłuba).
- `renderPred` i `.pred .sw` (legenda).
- `window.__kap.setLook(false)` przywraca dawny kadłub i dawne pełne kontury (do porównań i testów).

## Zrzuty (przed i po)

| | Przed | Po |
|---|---|---|
| Komputer, ciemny | ![](wyglad-z-landingu/desk-przed-dark.webp) | ![](wyglad-z-landingu/desk-po-dark.webp) |
| Komputer, jasny | ![](wyglad-z-landingu/desk-przed-light.webp) | ![](wyglad-z-landingu/desk-po-light.webp) |
| Telefon 360 × 654, ciemny | ![](wyglad-z-landingu/telefon-przed-dark.webp) | ![](wyglad-z-landingu/telefon-po-dark.webp) |
| Telefon 360 × 654, jasny | ![](wyglad-z-landingu/telefon-przed-light.webp) | ![](wyglad-z-landingu/telefon-po-light.webp) |

Z bliska (Panamax, ciemny motyw): ![](wyglad-z-landingu/zblizenie-po.webp)

## Założenia i decyzje

- Nowy wygląd mają wszystkie statki gracza (obwódka, kolory kadłuba, biała nadbudówka), a kontenery tylko trzy kontenerowce. Użytkownik pokazał kontenerowiec, więc nie wymyślałem ładunków dla pozostałych typów.
- Kolor konturów prognozy zostaje z motywu (`--predict`), a nie stały złoty z landingu: w jasnym motywie złoty `#f5b83d` zniknąłby na jasnym morzu.
- Kontury 30/60/90 s nie bledną już z czasem (tak jest na landingu). Kolejność jest widoczna z położenia na torze, a legenda opisuje kolejno 30, 60 i 90 s.
- Ślad na wodzie: po obejrzeniu podglądu użytkownik kazał zostawić dawną „piankę”, więc nic w nim nie zmieniono.

## Kontenery nie zależą od zoomu (poprawka 2026-12-12)

Użytkownik zauważył, że czerwony kontener przy dziobie pojawia się i znika zależnie od zoomu. Przyczyna: `drawContainers` sprawdzał, czy komórka mieści się w kadłubie (granica 94 % połowy szerokości), po krawędziach POMNIEJSZONYCH o odstęp między kontenerami, a odstęp (`gap = min(0,14 komórki, 1,2 px ekranu)`) zależy od zoomu. Przy dziobie, gdzie kadłub się zwęża, skrajny kontener z jednej burty mieścił się przy dużym odstępie (daleko) i przestawał się mieścić przy małym (blisko), a przy drugiej burcie nie było go nigdy, więc układ był też asymetryczny. Teraz o obecności kontenera rozstrzyga pełna komórka bez odstępu, czyli tylko statek, a odstęp zmniejsza już narysowany kontener. Rząd przy dziobie ma stałe dwa kontenery (wcześniej dwa albo trzy). Granica, od której w ogóle rysuje się kontenery (kadłub 24 px), zostaje: poniżej niej widać jednolite pole ładowni.

![kontenery przy czterech zoomach](wyglad-z-landingu/kontenery-a-zoom.webp)

Test w `look-ui.mjs` („kontenery a zoom”): dla ULCV, Panamaxa i Feedera ten sam zestaw kontenerów (liczba i kolory) przy siedmiu skalach od 0,05 do 6 m/px; ze starym kodem Panamax miał 23 kontenery z bliska i 24 z daleka, więc test to wyłapuje.

## Testy

`tests-e2e/look-ui.mjs` (piksele głównej mapy w ciemnym i jasnym motywie): kolor kadłuba, stonowana (nie czerwona) obwódka na obu burtach, biała nadbudówka i szary pas, kolorowe kontenery, trzy kontury, obrys 30 s pełną linią (złoto na ponad 90 % obrysu; do 2026-12-12 przerywany), legenda z trzema malejącymi przezroczystościami,
`setLook(false)` przywraca dawny wygląd, tankowiec ma obwódkę, ale nie ma kontenerów, brak błędów w konsoli. Poza tym zaliczone: `mark-ui` (celownik z daleka), `npc-ui` (ślady i NPC), `defaults-ui`, `assist-ui`, `replay-ui`, `tug-pull`, `headup-ui`, `vessels-ui`.

## Słabości

- ~~Czerwona obwódka całego kadłuba~~ (zmienione 2026-12-12 na prośbę użytkownika: czerwień jest zarezerwowana dla kolizji i lewej burty, więc obwódka jest stonowana, stalowoniebieska, o jedną barwę jaśniejsza od morza w ciemnym motywie i ciemniejsza w jasnym; lampy burtowe zostały jedynymi czerwonymi i zielonymi plamkami na kadłubie). Kolor to `LOOK.edge` (ciemny motyw) i `LOOK.edgeLight` (jasny); `LOOK` jest dostępny z konsoli jako `__kap.LOOK`.
- Kontenery są stylizowane (cztery rzędy, nie prawdziwa liczba TEU) i jednakowo wzorzyste przy tym samym statku. Skrót `cellHash` jest ten sam co w landingu, więc wzór jest podobny, ale nie identyczny (inne wymiary pól).
- Phaser Graphics nie ma linii przerywanej ani zaokrąglonych końców, więc przerwy i kropki liczy `dashLine` i `dotLine` (na obrysie ok. 55 wierzchołków, trzy kontury: koszt pomijalny, ale nie zerowy).
