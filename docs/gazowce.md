# Gazowce LNG: typ Moss (kule) i Q-Flex (membrana), 2026-12-12

Na prośbę użytkownika: „dodaj gazowiec”. Czytane jako gazowiec LNG (nie LPG). Plan miał trzy opcje: Moss, Q-Flex albo oba; użytkownik wybrał **oba**.
Dwa statki to dwa różne zadania dla gracza: Moss ma kule wystające wysoko nad pokład, więc wiatr znosi go jak żagiel; Q-Flex ma prawie płaski pokład, ale jest dłuższy i cięższy.

## Co doszło

| | Moss 147 tys. m³ (`lngm`) | Q-Flex 211 tys. m³ (`lngq`) |
|---|---|---|
| Wymiary | 289,5 × 49 m, wysokość boczna 27 m | 315 × 50 m, wysokość boczna 27 m |
| Zanurzenie (załadowany / balast) | 11,4 / 9,5 m | 12,0 / 9,6 m |
| Wyporność (załadowany / balast) | 119 / 91 kt | 139 / 104 kt |
| Napęd | turbina parowa 33 MW, jedna śruba, 19 w. | dwie maszyny 2 × 18,66 MW, dwie śruby, 19,5 w. (w modelu jedna śruba i jeden ster) |
| Ster | 1/55, ster dziobowy 1,8 MW | 1/45 (zastępuje dwa stery), ster dziobowy 2,4 MW |
| Holowniki | 4 × 60 t | 4 × 65 t |
| Nawiewność AL / AF (zał., m²) | 8300 / 1730 (kule: ok. 3500 m² ponad pokładem) | 5700 / 1450 |
| Cele kalibracji (`calibrate5.mjs`) | średnica taktyczna 3,2 L, droga hamowania 9,3 L (2,7 km), zygzak 7° | 3,0 L, 10,5 L (3,3 km), zygzak 6° |
| Miejsce na drabinie `s` (zał. / balast) | 4,92 / 4,70 | 5,00 / 4,77 |
| Pilot skryptowy (`route-fit.mjs`, bez holowników) | 13 z 18 portów (nie: Gdańsk, Gdynia, Nowy Jork, Jebel Ali, Kapsztad) | 15 z 18 (nie: Hamburg, Nowy Jork, Jebel Ali) |
| Ładunek | LNG, 115–140 tys. m³, 0,005 $/m³/km | LNG, 185–210 tys. m³, 0,004 $/m³/km |

Oba pływają we wszystkich zadaniach (dokowanie, wyjście, przejście toru, rejsy z kanałami i piratami). Na drabinie stoją tuż za lotniskowcem szerokokadłubowym (4,87), a przed statkiem Vanguard (5,18).
Z pilotem z holownikami (`route-fit.mjs lngm gdn,gdy,jea entry,transit assist`) Moss przechodzi Gdańsk, Gdynię i Jebel Ali; Nowy Jork (przejście toru, zderzenie z innym statkiem) i Kapsztad zostają.

## Skąd liczby (źródła)

- **Q-Flex**: 315 × 50 m, 210–217 tys. m³, zanurzenie ok. 11–12 m ([Marine Insight](https://www.marineinsight.com/types-of-ships/biggest-lng-ships/); źródła podają 11 albo 12 m, przyjęto 12,0 m); dwie maszyny MAN B&W 6S70ME-C po 18 660 kW ([MarineLink](https://www.marinelink.com/news/milestone-marks-lng315816)); dwie śruby i dwa stery z opisu klasy ([Wikipedia: Q-Flex](https://en.wikipedia.org/wiki/Q-Flex)). Dla porównania Q-Max: 345 × 53,8 m, zanurzenie 12,2 m, 2 × 21 770 kW, 19–19,5 w. ([Auke Visser, Zarga](https://aukevisser.nl/supertankers/gas-4/id522.htm), [MarineLink](https://marinelink.com/amp/news/carriers-power-lng310044)); w grze go nie ma.
- **Moss**: 289,5 × 49,0 m, wysokość boczna 27,0 m, 145–148 tys. m³ ([Kawasaki](https://global.kawasaki.com/en/mobility/marine/ships/lng.html)); Arctic Princess i Arctic Lady: 288 × 49 m, zanurzenie 12,3 m (konstrukcyjne), 147 980 m³, turbina parowa ([Marine Insight](https://www.marineinsight.com/types-of-ships/biggest-lng-ships/)).
- **Cele manewrowe Mossa i nawiewność**: karta informacyjna gazowca 135 tys. m³, 290 × 46 m ([dokument włoskiego ministerstwa](https://va.mite.gov.it/File/Documento/3490)): turbina parowa 33 120 kW, jedna śruba, wyporność 114 800 t przy zanurzeniu 11,67 m, **powierzchnia boczna 8150 m², czołowa 1620 m²**, hamowanie awaryjne z 18,4 w. na 1,46 Mm (2,7 km), średnica taktyczna 0,50 Mm (ok. 3,2 L). Dokument nie mówi, czy to Moss, ale 8150 m² zgadza się z moim rachunkiem dla Mossa (kadłub ok. 4500 m² + nadbudówka + cztery kule po ok. 860 m²), a nie dla membrany (ok. 5000–5500 m²).
- **Moss ma większą nawiewność niż membrana** (wyższa burta nad wodą, kule nad pokładem): [Capt Varma, FIPI](https://www.fipi.org.in/assets/pdf/post-pdf/Capt%20Varma.pdf). Ta sama praca nie podaje liczby i wielkości holowników, więc 4 holowniki to założenie gry.

## Co jest szacunkiem

Powierzchnie nawiewu Q-Flexa i rozmieszczenie środka parcia (`xWindFrac`), cele zygzaka obu statków, droga hamowania Q-Flexa (10,5 L jak Panamax, bo też ma powolnoobrotową maszynę z nawrotem), moc steru dziobowego, gabaryt i liczba holowników, stawki ładunku. Dwie śruby i dwa stery Q-Flexa zastępuje w modelu jedna śruba i ster o większej powierzchni; osobnych śrub (skręt różnicą obrotów, cofanie jedną śrubą) gra nie symuluje.
Q-Flex jest trudniejszy od Mossa głównie przez masę (139 kt wobec 119 kt) i drogę hamowania, a Moss przez wiatr.

## Rysunek i powtórka 3D

- Mapa 2D: Moss ma cztery białe koła o promieniu ok. 20 m na pokładzie (nowy rodzaj dekoracji `sphere`, `discBody` w `template.html`); Q-Flex ma płaski pokład zbiorników, rurociąg i cztery małe kopuły (promień ok. 5 m).
- Powtórka 3D (`replay3d.mjs`): tryb `sphere` (kule jako sfery osadzone w pokładzie, wystają ok. 0,65 średnicy); wysokość boczna 27 m, więc nadwodzie wychodzi z zanurzenia (15,6 m załadowany i 17,5 m w balaście).
- Ilustracja w oknie odblokowania i na landingu (`art.mjs`), opis angielski do filmu (`export.mjs`).

## Testy

`node prestige.test.mjs` (23), `node missions.test.mjs` (13), `node voyages.test.mjs`, `node unlocks.test.mjs` (59), `node art.test.mjs`, `node replay.test.mjs` (58), `node export.test.mjs` (416), `landing/landing.test.mjs` (17 statków w drabinie), `tests-e2e/lng-ui.mjs` (73 sprawdzenia: wybór, wymiary, rysunek, misje i ładunek, okno odblokowania, powtórka 3D; komputer jasny i ciemny oraz telefon).
Dziennik pilota: `world/real/fit-logs/fit_lngm.log` i `fit_lngq.log`.
