# Holowniki: ukrywanie wygaszonych i ciągnięcie na linie przy nabrzeżu

Data: 2026-12-08. Dotyczy: `ui-prototype/tugs.mjs` (nowy), `ship-sim-prototype/sim.mjs` (`step`), sekcje „5. STEROWANIE…”, `drawAssist`, `syncAssistFade` i „10d. POWTÓRKA MANEWRU” w `ui-prototype/template.html`, `ui-prototype/replay.mjs`, `ui-prototype/replay3d.mjs`.
Zrzuty: `docs/holowniki/` (port ćwiczebny, PCTC 6 500 aut załadowany, burta lewa 2,5 m od nabrzeża, nabrzeże u góry).

**Polecenie użytkownika (2026-12-08):**
1. Gdy holowniki przestają działać, ukryć je (w szczególności w powtórce 3D).
2. Gdy działają, a statek jest blisko nabrzeża, holowniki nie pchają, tylko ciągną statek w wybraną stronę, bo nie zmieszczą się między statkiem a nabrzeżem.

**Odpowiedzi użytkownika na pytania z planu:** ciągnięcie dotyczy tylko siły od nabrzeża (tak); „przestają działać” = przy ok. 5,8 kn (jak wygaszone przyciski); siła ciągnięcia 85 % siły pchania; po oddaleniu od nabrzeża holownik wraca do pchania; gdy brak miejsca po obu stronach, holowniki są wyłączone; lina może być rysowana; próg „blisko” 33 m, powrót po 45 m i obejście statku w ok. 3 s zatwierdzone („jest ok”).

## Jak to jest w prawdziwej żegludze

- **Pchający holownik stoi w poprzek statku**, dziobem do wzmocnionego miejsca na burcie, więc potrzebuje wolnej wody na swoją długość (w grze 28 m, z zapasem 33 m). W terminalach kontenerowych luz między burtą a kei to często 10 do 20 m ([Marine Insight](https://www.marineinsight.com/ship-handling-using-tugs-for-manoeuvring-a-ship/)); przewodnik pilotów z Southampton zauważa, że w miarę zbliżania do nabrzeża pole manewru holownika od strony kei się zawęża i ma on tam mało dróg ucieczki ([Southampton VTS](https://www.southamptonvts.co.uk/Admin/content/files/Procedures/Southampton%20Guide%20To%20Using%20Tugs%20for%20Ship%20Assist%20(3).pdf)).
- **Odbijanie od kei robi się z drugiej strony.** Holowniki stoją od strony wody, podają linę i ciągną statek od nabrzeża; najważniejsze jest, żeby statek został prawie równolegle do kei i żaden koniec nie uderzył w pirs (Marine Insight). Dociskanie do kei to pchanie od strony wody.
- **Ciągnięcie ma swoją cenę:** lina pod stromym kątem zamienia część siły na składową pionową (Southampton: stromy kąt ok. 50 % siły poziomej, dłuższa lina ok. 75 %), a zmiana z pchania na ciągnięcie wymaga czasu i miejsca. Stąd w grze 85 % siły, lina 25 m i animacja obejścia statku.
- **Holownik przy większej prędkości statku się „puszcza”:** przy burcie grozi mu wciągnięcie pod kadłub. W grze próg wynika z modelu (pełna siła do ok. 3,9 kn, zero od ok. 7 kn), a ukrywanie zaczyna się tam, gdzie wygasają przyciski (poniżej 40 % skuteczności, ok. 5,8 kn; powrót od 45 %, ok. 5,6 kn).

## Co robi gra

Stan każdego rzędu holowników (dziób, rufa) leży w stanie statku: `s.tv[0]`, `s.tv[1]` (`tugs.mjs`, `tugNew`). Dzięki temu cofnięcie czasu, predykcja i powtórka widzą dokładnie to samo co ekran.

| Co | Zasada |
|---|---|
| Pomiar (co 0,1 s czasu symulacji) | Od burty w punkcie holowników (±0,38 L) po obu stronach marsz co 2 m po `landKind` do pierwszej przeszkody (nabrzeże, pirs, główka, statek stojący), do 70 m. Koszt ok. 0,002 ms na pomiar. |
| Kierunek siły `d` | Znak nastawy (+ w prawo). Nastawa 0: holownik czeka. |
| Pchanie | Holownik stoi po stronie przeciwnej do siły, dziobem do burty, 14,5 m od niej. Gdy tej wody jest co najmniej **33 m**. |
| Ciągnięcie na linie | Gdy pchający by się nie zmieścił, a po stronie siły jest co najmniej **58 m** wody: holownik staje po stronie siły (czyli po stronie wody), 39 m od burty, dziobem od statku, z liną 25 m do burty. Siła **85 %** siły pchania. |
| Brak miejsca | Ani pchanie, ani ciągnięcie się nie mieści: holownik wyłączony, ukryty, mnożnik siły 0 (siła zanika z opóźnieniem 12 s). Przyciski zostają aktywne, żeby można było zmienić stronę. |
| Powrót do pchania | Ciągnięcie trwa, póki po stronie pchającego jest mniej niż **45 m** (histereza 33/45) i dopóki po stronie siły jest co najmniej 52 m wody. Gdy statek odejdzie od kei dalej, holownik obchodzi statek dookoła dziobu lub rufy w ok. 3 s i pcha od strony kei. |
| Zmiana kierunku, nastawa 0 | Decyzja od nowa. Siła do kei i od kei używają **tej samej burty** (od wody), więc przy takiej zmianie holownik tylko się obraca (ok. 1,5 s). |
| Czekający (nastawa 0) | Blady „duszek” (35 %) na burcie od wody, nie między burtą a kei. Przy prędkości wygaszenia nie ma go wcale. |
| Wygaszenie | `assistOffNext`: poniżej 40 % skuteczności (`tugEffAt`) holownik jest ukryty, powrót od 45 %. Ta sama funkcja wygasza przyciski (nastawa zostaje, klawisze Q E Z X N M działają dalej). |

Mnożnik siły `k` (pchanie 1, ciągnięcie 0,85, brak miejsca 0) trafia do fizyki przez `ctl.tugs[i].k` (`sim.mjs`, `step`: `pc = p · bp · tugEffAt(V) · k`). Predykcja (kontury 30/60/90 s) liczy go z bieżącego trybu i zamraża, jak pozostałe nastawy.

Ukryty (wygaszony) holownik nie ma też strzałki siły w 2D, choć między 5,8 a 7 kn model nadal daje mu do 40 % siły (jak dotąd). Czystość i punkty bez zmian: zmiana trybu nie jest akcją gracza.

### Wygląd

| Pchanie do kei | Ciągnięcie od kei | Obchodzenie statku | Pchanie od strony kei (statek 60 m od niej) | Wygaszony (6,2 kn) |
|---|---|---|---|---|
| ![2D pchanie](holowniki/2d-pcha.webp) | ![2D ciągnięcie](holowniki/2d-ciagnie.webp) | ![2D obejście](holowniki/2d-obchodzi.webp) | ![2D pchanie od kei](holowniki/2d-pcha-od-kei.webp) | ![2D wygaszony](holowniki/2d-wygaszony.webp) |

Interfejs: w trybie ciągnięcia środkowy przycisk rzędu ma przerywaną kreskę pod wartością, w panelu przy nazwie jest „· na linie”, a opisy (title, aria-label) wyjaśniają dlaczego. Przy braku miejsca wartość jest przekreślona, a rząd przygaszony. Tekst „Skuteczność holowników” w panelu dopisuje zdanie o trybie.

| Ciągnięcie (telefon) | Brak miejsca (telefon) |
|---|---|
| ![telefon, ciągnie](holowniki/telefon-pion-ciagnie.webp) | ![telefon, brak miejsca](holowniki/telefon-pion-brak-miejsca.webp) |

## Powtórka 3D

Zapis rośnie z 12 do 22 liczb na próbkę: po `thr` idą po pięć kanałów na rząd (`CH.tg0` = 12 dla dziobu, `CH.tg1` = 17 dla rufy): przezroczystość, położenie poprzeczne i wzdłużne środka grupy w układzie statku, kurs holownika względem statku, przezroczystość liny (`tugs.mjs`: `tugPose`, `tugLineAlpha`). `poseAt` zwraca je jako `tg[0]`, `tg[1]`. Powtórka niczego nie liczy od nowa: ukryty w grze holownik jest ukryty w 3D, ciągnący ma linę (cienka linia w kolorze pomocy bocznej), a obchodzący statek płynie wokół dziobu lub rufy. Nakładka „Holowniki: dziób P 50 (lina) · rufa P 50 (wył.)” podpowiada stan; pokazuje tylko rzędy, które statek ma.

Przy okazji poprawiono ustawienie pchającego holownika w 3D: środek stał 6 m od burty, a kadłub ma 28 m i jest ustawiony w poprzek, więc dziób wchodził w burtę statku. Teraz środek jest 14,5 m od burty (dziób dotyka burty).

| Ciągnie na linie | Pcha (do kei) | Obchodzi statek | Wygaszony (6,2 kn) |
|---|---|---|---|
| ![3D ciągnie](holowniki/3d-ciagnie.webp) | ![3D pcha](holowniki/3d-pcha.webp) | ![3D obchodzi](holowniki/3d-obchodzi.webp) | ![3D wygaszony](holowniki/3d-wygaszony.webp) |

## Testy

- `node tugs.test.mjs` (46): histereza wygaszenia, pomiar wolnej wody (obrót kursu), wybór trybu i histerezy 33/45/52/58 m, decyzja przy nabrzeżu po obu burtach, animacja (3 s), położenie i lina. `node replay.test.mjs` (52): nowe kanały i interpolacja.
- `tests-e2e/tug-pull.mjs` (37): duszek po stronie wody, ciągnięcie od kei i pchanie do kei z tej samej burty, mnożnik 0,85 w fizyce (stosunek sił 0,848), piksele 2D (holownik, lina, brak holownika między burtą a kei), powrót do pchania po 45 m i obejście statku, wygaszenie przy 6,2 kn (ukryty w 2D, wraca po zwolnieniu), brak miejsca (siła zanika), etykiety w interfejsie, cofanie czasu, zapis do powtórki i widok 3D. `tests-e2e/assist-fade.mjs`, `assist-ui.mjs`, `replay-ui.mjs` (310) przechodzą z nową logiką.
- Pomiar wydajności: 600 s symulacji z holownikami 0,17 s, więc koszt dodatkowy jest pomijalny.

## Słabości i co dalej

- Fizyka holownika to dalej siła punktowa z opóźnieniem 12 s; lina jest rysunkiem (bez sprężystości, kąta i ślizgu). Zmiana trybu nie przerywa narastania siły (to samo opóźnienie).
- Brak miejsca po obu burtach nie występuje w żadnym z 48 scenariuszy startowych (sprawdzono statkiem PCTC); sprawdzony jest na wymuszonym stanie (`app.tvHold` to hak testowy). Wąskie doki i kanały pokażą, czy 58 m wody na ciągnięcie jest zbyt dużo.
- Pomiar nie widzi jednostek NPC (ruchomych) ani statku, który stoi dalej niż 70 m.
- Prawdziwy telefon i GPU: testowane tylko w Chromium z SwiftShader i emulacji dotyku.
