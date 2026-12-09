# Znaczniki kotwic przy statkach na kotwicy

2026-12-09, na prośbę użytkownika: „statki stojące na kotwicy niech mają malutkie znaczniki kotwic obok swoich sylwetek (inaczej to ma wyglądać w zależności od zooma)”. Zaproponowano cztery warianty na trzech przybliżeniach (slajdy),
użytkownik wybrał **wariant A: ikonka obok dziobu, ale stykająca się ze statkiem i w kolorze magenta**.

## Warianty (do wyboru)

| Wariant | Pomysł |
|---|---|
| A (wybrany) | ikonka kotwicy obok dziobu (z daleka kropka) |
| B | łańcuch i kotwica przed dziobem (kropka, linia przerywana z ikonką, łańcuch z kropek z ikonką) |
| C | B z okręgiem swobody o promieniu łańcucha |
| D | plakietka na kadłubie (bursztynowy trójkąt, plakietka 11 px, plakietka 16 px z kawałkiem łańcucha) |

## Jak działa

Kod: `ui-prototype/template.html`, funkcje `anchorMark`, `anchorSpot`, `hullSideMax`, `hullHalfW` (przy `drawVessels`).

- **Kogo dotyczy.** Statki stojące z `place === 2` (kotwicowiska: Singapur 20, Szanghaj 14, Los Angeles 12, Rotterdam i Nowy Jork 6, Gdynia 4, Hamburg 0) oraz jednostki ruchu (NPC), które cumują na kotwicowisku
  (`mode === 'moor'`, `slot.kind === 'anch'`). Nie dotyczy statków przy nabrzeżach i łódek w marinach ani statków zatopionych (`app.sunk`).
- **Zależność od zoomu** (długość kadłuba na ekranie `sz`, rozmiary w pikselach CSS, nie rosną ze statkiem): poniżej 3,5 px nic, 3,5 → 7 px znacznik pojawia się płynnie, do 10 px kropka o średnicy 3 px,
  10 → 14 px kropka płynnie zamienia się w ikonkę, ikonka ma 9 px do 18 px kadłuba i rośnie do 16 px przy 120 px kadłuba (potem stała).
- **Położenie.** Po prawej burcie przy dziobie, stykająco. Ikonka stoi zawsze prosto na ekranie (także w widoku z mostka), więc pozycję liczy się z jej punktów po odwróceniu obrotu kamery:
  środek stoi na burcie tak, żeby żaden punkt ikony (28 wierzchołków kresek i osiem punktów kółka) nie leżał w kadłubie, a najbliższy go dotykał. Dla kropki to okrąg styczny do kadłuba.
- **Kolor.** Magenta `#c2008a` na jasnym morzu (kontrast 4,5 : 1) i `#ff5bd8` na ciemnym (6,5 : 1), z cienką obwódką w kolorze tła (czytelność na każdym tle).
- **Koszt.** 20 statków na kotwicy w Singapurze: ok. 0,1–1 ms na klatkę w JS (test: poniżej 8 ms).

## Test

`ui-prototype/tests-e2e/anchor-ui.mjs` (zob. README testów). Zrzuty do oceny wizualnej robi się tak samo jak w `vessels-ui.mjs`: kamera na statku, zoom 0,012 / 0,03 / 0,06 / 0,1 / 0,2 / 0,5.

## Czego nie ma

Znacznika nie ma na minimapie. Nie pokazuje długości łańcucha ani okręgu swobody (warianty B i C zostały odrzucone). Statki nie bujają się na kotwicy.
