# Dokumentacja projektu Kapitanat

Repozytorium trzyma kod; opisy decyzji i analizy są tu i w artefaktach projektu (linki poniżej, wszystkie prywatne dla członków projektu).

## Zapisane analizy i decyzje

| Dokument | Treść |
|---|---|
| [odbijacze-w-wodzie.md](odbijacze-w-wodzie.md) | Błąd odbijaczy (2026-12-13): siła od kei liczona dla punktów kadłuba w zwykłej wodzie za płaszczyzną odcinka kei (koniec pirsu, długi statek) rzucała statkiem z prędkością ponad 100 m/s; przyczyna, poprawka (`FENDER.tol`, `FENDER.cap`, sprawdzenie lądu), test `fender-ui.mjs` |
| [znacznik-statku.md](znacznik-statku.md) | Znacznik statku przy dużym oddaleniu i neutralne wektory ruchu (2026-12-02): problem, zasady wspólne, cztery propozycje A–D z kodem i zrzutami, wybór D |
| [npc-i-slady.md](npc-i-slady.md) | Ruch na wodzie (NPC) i ślady piany (2026-12-03; od 2026-12-09 stała populacja z celami i zderzenie z małą jednostką): zasady, silnik, widoczność śladu w pikselach, przełączniki J i L, wybrany wariant (A, pianka, średnio), odrzucone warianty z kodem i zrzutami, testy, słabości |
| [wyglad-z-landingu.md](wyglad-z-landingu.md) | Wygląd statku gracza i konturów prognozy 30/60/90 s jak w animacji na stronie startowej (2026-12-11): stonowana obwódka (od 2026-12-12 nie czerwona), kontenery, biała nadbudówka, złote przerywane kontury, kropkowany tor (ślad na wodzie zostaje „pianką”); liczby, kod, zrzuty przed i po, testy, słabości |
| [znaczniki-kotwic.md](znaczniki-kotwic.md) | Znaczniki kotwic przy statkach na kotwicy (2026-12-09): cztery warianty A–D, wybór A (ikonka przy statku, styka się z kadłubem; kolor morski, za rufą), wygląd na każdym zoomie, położenie przy obrocie kamery, kolory i kontrast, test |
| [nowe-statki.md](nowe-statki.md) | Dwa nowe statki (2026-12-11): lotniskowiec szerokokadłubowy 333 × 52 m (koncepcja) i statek ciężarowy typu Vanguard 275 × 70 m, który pływa tylko w zadaniach wyjścia z portu (`PARAMS.ONLY_TYPES`): parametry, miejsce na drabinie trudności, misje „na pole instalacji”, pilot skryptowy z holownikami, szacunki i testy, jak dopisać kolejny statek |
| [oko-i-obrys.md](oko-i-obrys.md) | Stonowany obrys statku (stalowoniebieski zamiast czerwonego, bo czerwień to kolizja), oko „sama mapa” obok przycisków + i − i kompas widoczny w lewym górnym rogu po schowaniu interfejsu (2026-12-12): kolory dla obu motywów, położenie na komputerze i telefonach (360 px), poprawki układu, testy |
| [armatki-sama-mapa.md](armatki-sama-mapa.md) | Armatki wodne przeciw piratom w trybie „sama mapa” (2026-12-12): zwarty przycisk pod kompasem (ikona, liczba łodzi, paski abordażu i wody, ramka jak ocena, przytrzymanie i klawisz `G`), układ na komputerze i telefonie, testy |
| [motyw-jasny-ciemny.md](motyw-jasny-ciemny.md) | Przełącznik motywu jasny/ciemny (2026-12-12): przycisk w kolumnie przycisków przy mapie, wybór zapamiętany (`kap.theme`), bez wyboru motyw systemu, schowany w trybie samej mapy, układ telefonu poziomo, tłumaczenia, test |
| [slad-od-silnika.md](slad-od-silnika.md) | Ślad piany zależny od pracy silnika (2026-12-12): w rzeczywistości większość białej wody robi śruba, sam kadłub słabszy ślad; w grze ślad statku gracza = część kadłubowa (prędkość) + część śrubowa (obroty), postój ze śrubą też bije wodę; źródła, parametry `WAKE`, zrzuty, test |
| [przezroczystosc-konturow.md](przezroczystosc-konturow.md) | Kontury prognozy 30/60/90 s (2026-12-12): wybrana ciągła cienka linia zanikająca z horyzontem (krycie 0,34 / 0,22 / 0,13), oraz poprzednie wersje (przerywane `base`, poziomy A/B/C) z parametrami i zrzutami w obu motywach |
| [holowniki.md](holowniki.md) | Holowniki (2026-12-08): ukrywanie wygaszonych (przy ok. 5,8 kn i bez miejsca), ciągnięcie na linie zamiast pchania przy nabrzeżu (próg 33 m, powrót po 45 m, 85 % siły), obchodzenie statku, zapis i powtórka 3D, realia żeglugi, testy, słabości |
| [dzwiek.md](dzwiek.md) | Dźwięk w grze (2026-12-11): silnik od obrotów śruby, fale i wiatr, mewy, holowniki, inne statki; tylko w tempie ×1; próbki CC0 z `ui-prototype/audio/` (źródła w `LICENCJE.md`), okno z suwakami, ograniczenia (nie odsłuchano) |
| [eksport-do-filmu.md](eksport-do-filmu.md) | Eksport powtórki do filmu (2026-12-08): paczka ZIP dla modelu wideo (klip WebM, głębia, pierwsza klatka, prompt po angielsku, scene.json), także cały manewr w odcinkach ×10/×30 ze skryptem sklejania, opcje okna, jak użyć w ComfyUI i usługach w chmurze, jak to działa, testy, słabości, przykładowa paczka |
| [widok-z-mostka.md](widok-z-mostka.md) | Widok 3D z mostka (plan 2026-12-13, etapy 0 i 1 zbudowane: przycisk i klawisz U, lornetka): kamera pierwszoosobowa na statek i okolicę w tempie ×1, położenie mostka jako parametr 17 statków (rufa, dziób, wyspa z boku, wysokość oka, ślepy sektor SOLAS), warianty techniczne, układ na telefonie pionowo i poziomo oraz na komputerze, wydajność, etapy i szacunek |
| [`../ui-prototype/README.md`](../ui-prototype/README.md) | Opis prototypu UI mostka: pliki, build, model prestiżu, misje, rejsy, testy |
| [`../ui-prototype/tests-e2e/README.md`](../ui-prototype/tests-e2e/README.md) | Testy przeglądarkowe (Playwright) i ich uruchamianie |

## Artefakty projektu

- Fizyka dużych statków handlowych (research, podstawa modelu): https://claude.ai/artifact/NJNVi8czTQt6W8iSZVfX1A
- Symulator fizyki statków, projekt (parametry, środowisko, holowniki, trudne akweny): https://claude.ai/artifact/3DJEaJ4DbM1xGFMEBdhoqP
- Prototyp UI mostka (ostatnio zaktualizowany do wersji 24): https://claude.ai/artifact/4N3EHK6e4mt99m7QXSPb5H
- Prestiż i ranking, projekt modelu: https://claude.ai/artifact/G1jGBrX5bHLNmpfrpEz1Sg
- NPC i ślady na wodzie, slajdy z wariantami (wybór: A, pianka, średnio): https://claude.ai/artifact/8KjYmEzoNRLEW6f21sgBq2
- Cztery znaczniki statku z daleka (strona porównawcza ze zrzutami): https://claude.ai/artifact/SYRzjYaRDmCsaaJ5UmQhQy
- Plan widoku 3D z mostka (statki, rozglądanie, szkice układu, etapy): https://claude.ai/artifact/RZpiiPMPn4nauSV8wU3wVQ

## Zasada

Gdy zespół ocenia kilka wariantów i wybiera jeden, wszystkie warianty (opis, parametry, zrzuty, kod odrzuconych) zapisujemy w `docs/<temat>.md`,
żeby analiza nie przepadła razem z wątkiem. Kod odrzuconych wariantów zostaje też w historii gałęzi.
