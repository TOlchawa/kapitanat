# Dźwięk w grze: silnik, fale, mewy, holowniki

Data: 2026-12-11 (przycisk wyciszenia: 2026-12-12). Dotyczy: `ui-prototype/audio.mjs` (nowy), `ui-prototype/audio/` (próbki i `LICENCJE.md`), `build.mjs` (osadzanie base64), `template.html` (sekcja „DŹWIĘK”, okno `#sndDlg`, przycisk `#btnSound`, klawisz `D`). Testy: `node audio.test.mjs` (55 sprawdzeń) i `tests-e2e/sound-ui.mjs` (ok. 65, prawdziwe Web Audio w Chromium).

**Polecenie użytkownika (2026-12-11):** użyć znalezionych darmowych dźwięków (fale, mewy, silniki statków) w trybie z prędkością czasu ×1 tak, żeby było realistycznie, i dodać też do holowników.

## Zasady

- Dźwięk gra **tylko w tempie ×1**: przy pauzie, przyspieszeniu czasu (×2, ×5, ×10), mapie świata i powtórce 3D cichnie w ok. 0,4 s (`soundGate`). Przyspieszony silnik i fale nie brzmiałyby realistycznie.
- Przeglądarki nie pozwalają grać przed gestem użytkownika, więc kontekst Web Audio powstaje przy pierwszym kliknięciu albo klawiszu, a 12 próbek (ok. 0,56 MB, w grze base64 ok. 0,75 MB) dekoduje się dopiero wtedy. Po 4 s ciszy kontekst jest wstrzymywany (bateria).
- Domyślnie włączony. Okno »Dźwięk« (przycisk głośnika w nagłówku, na wąskim telefonie przycisk w pomocy `?`, klawisz `D` wycisza): przełącznik i suwaki ogólnej głośności, silnika, fal i wiatru, mew, holowników i silników innych statków; zapis w `localStorage` pod `kap.sound`.
- Szybkie wyciszenie (2026-12-12): przycisk głośnika `#btnMute` w kolumnie przycisków przy mapie, na każdym ekranie (także na wąskim telefonie, gdzie przycisk w nagłówku jest schowany, i w trybie samej mapy). Jedno dotknięcie wycisza, drugie włącza; wciśnięty = dźwięk włączony, wyciszony ma ikonę z krzyżykiem i podpowiedź „Kliknij, żeby włączyć”. Stan jest wspólny z oknem »Dźwięk«, klawiszem `D` i ikoną w nagłówku, zapisuje się w `kap.sound` i przeżywa odświeżenie (po wyciszonym starcie gra milczy, nawet po pierwszym geście). 11. przycisk wymusił 6 kolumn zamiast 5 przy pełnym panelu na telefonie (dwa rzędy jak dawniej).

## Co od czego zależy (funkcje w `audio.mjs`, stan z `soundSnap()` w grze)

| Dźwięk | Od czego | Jak |
|---|---|---|
| Silnik statku (`silnik` + `silnik-puls`) | `s.nu` (obroty śruby z fizyki, więc zmienia się z czasem rozruchu), długość statku | głośność `0,10 + 0,9·|nu|^0,75`; ton rośnie z obrotami (0,8…1,17 × ton statku); filtr dolnoprzepustowy otwiera się z mocą (na dużym statku 420…1900 Hz, bo mostek jest daleko od maszynowni); uderzenia cylindrów dochodzą dopiero przy mocy; maszyna stoi = szum agregatów (0,10); ton zależy od wielkości (`shipPitch`: motorówka ×1,9, prom 150 m ×1, ULCC ×0,8) |
| Fale (`fale`) | prędkość, wiatr przy statku, odległość do lądu (promienie w 8 kierunkach co 0,5 s) | przybój odsłania się do 500 m od brzegu; na pełnym morzu gra przyciszony i przefiltrowany (plusk kadłuba) |
| Wiatr (szum syntezowany) | wiatr przy statku (`windFactor`) | pasmowy szum, cichy poniżej 2 m/s, wyższy i głośniejszy z siłą, porywy |
| Mewy (9 klipów) | odległość do lądu i wiatr | tylko do 3 km od lądu, średnio co ok. 14 s przy brzegu; losowy klip, ton, strona i odległość; silny wiatr je przerzedza; 35 % szans na drugi krzyk zaraz po pierwszym |
| Holowniki (silnik, uderzenia, woda za rufą) | nastawa (`app.tugBow`/`tugStern`), siła rzeczywista `s.tugF`, widoczność z `tugs.mjs`, odległość od mostka | silnik reaguje od razu na nastawę, woda za rufą rośnie z prawdziwym uciągiem; **ukryty holownik (wygaszony przy ok. 5,8 kn albo bez miejsca) milczy**; dźwięk z burty przeciwnej do siły; rufowy jest bliżej mostka (założenie: nadbudówka w tylnej części) niż dziobowy |
| Inne statki (3 najbliższe w ruchu, do 2,5 km) | odległość, kierunek względem dziobu, długość, prędkość | pomruk z kierunku, ciszej i ciemniej z odległością; stojące i żaglówki milczą |

## Ograniczenia i słabości

- **Nie słyszano efektu**: sesja chmurowa nie ma wyjścia audio. Zbadano go liczbowo (poziom wyjścia z analizatora Web Audio: maszyna stoi → pełna moc +≥ 6 dB, pełna moc RMS ok. −17 dBFS przy domyślnym miksie, cisza poza ×1 poniżej −55 dBFS, szew pętli ≈ 1), ale barwę i proporcje trzeba ocenić uchem; stąd suwaki.
- Próbka `silnik-puls` pochodzi z przesterowanego nagrania (zob. `audio/LICENCJE.md`); używana tylko z dołem pasma i przy większej mocy. Gdyby brzmiała chropowato, wystarczy wyciszyć jej udział (`pulse` w `engineMix`) albo zamienić na czystszy plik.
- Fale to przybój z plaży Point Reyes, więc na morzu są tylko przyciszone i przefiltrowane; osobnej próbki „plusku kadłuba” nie ma. Wiatr i woda za rufą są syntezowane.
- Holowniki używają tych samych próbek co statki (ton wyżej), bo darmowego nagrania holownika z otwartą licencją nie znaleziono (klankbeeld 571459 jest CC-BY; zob. `audio/LICENCJE.md`).
- Róg okrętowy i syrena: nie ma CC0, nie dodano.
- Pozycja nadbudówki (mostka) jest założona na −0,3 L dla wszystkich statków.
- Dźwięk nie jest zapisywany w powtórce 3D ani w eksporcie do filmu.

## Jak to dostroić

Stałe są w `audio.mjs`: `VOL` (domyślny mikser), `BUS_GAIN` (wyrównanie szyn), `engineMix`, `seaMix`, `windMix`, `tugMix`, `npcMix`, `gullInterval`. Próbki wymienia się w `audio/` (nazwy jak w `SOUND_NAMES`), plik `make-audio.py` pokazuje, jak powstały pętle. Po zmianie: `node build.mjs`.
