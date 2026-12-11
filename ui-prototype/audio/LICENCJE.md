# Dźwięki w grze: źródła i licencje

Wszystkie próbki w tym folderze (`*.mp3`) są na licencji **CC0 1.0** (domena publiczna): wolno ich używać w grze publikowanej publicznie, także komercyjnie, i zmieniać je (przycinać, zapętlać, filtrować), bez obowiązku podania autora. Mimo to autorzy są wymienieni poniżej i w oknie »Dźwięk« w grze, z grzeczności. Licencję sprawdzono 2026-12-11 na stronie każdego pliku (w kodzie strony jest odnośnik `creativecommons.org/publicdomain/zero/1.0/`).

Pliki powstały skryptem `make-audio.py` (przycięcie, szew pętli równą mocą, filtr, wyrównanie poziomu, MP3 mono). To są **podglądy HQ z Freesound** (MP3 128 kb/s), bo oryginały WAV wymagają zalogowania; dla gry (MP3 48–64 kb/s) różnica nie ma znaczenia.

## Użyte

| Plik w grze | Źródło | Autor | Licencja | Obróbka |
|---|---|---|---|---|
| `silnik.mp3` (pętla 20 s) | [Freesound 398850](https://freesound.org/s/398850/), „170714_MediumFerry_BelowDeck_F” | blaukreuz | CC0 | okno 22–44 s z 61 s (równy poziom), szew 2 s, RMS −20 dBFS. Pomruk diesli promu pod pokładem. |
| `silnik-puls.mp3` (pętla 13 s) | [Freesound 234238](https://freesound.org/s/234238/), „engine4”, jeden z czterech silników 10 000 KM promu Stena Danica | vumseplutten1709 | CC0 | filtr dolnoprzepustowy 1,1 kHz, szew 1 s, RMS −20 dBFS. **Nagranie jest przesterowane** (ok. 27 % próbek przy pełnej skali), więc używamy tylko jego dołu pasma, jako uderzeń cylindrów pod pomrukiem; w grze wchodzi dopiero przy większej mocy. |
| `fale.mp3` (pętla 32 s) | [Freesound 147622](https://freesound.org/s/147622/), „oceanwaves-2” (Point Reyes, Kalifornia) | Rmutt | CC0 | okno 5–40 s ze 108 s, szew 3 s, RMS −22 dBFS. To przybój, więc na pełnym morzu gra przyciszony i przefiltrowany. |
| `mewa1…7.mp3`, `mewa-duza1…2.mp3` | [OpenGameArt: Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects), pliki „Seagull Ambient 1–7” i „Seagull Big Ambient 1–2” | Rango Mango | CC0 | mono, szczyt −6 dBFS, wejście i wyjście po 10 ms. Pojedyncze krzyki (0,6–4,8 s). |

Wiatr (szum brązowy) i woda za rufą holowników są **syntezowane w przeglądarce**, bez plików.

## Atrybucja

CC0 jej nie wymaga. W grze, w oknie »Dźwięk«: „Nagrania z Freesound (Rmutt, blaukreuz, vumseplutten1709) i OpenGameArt (Rango Mango), licencja CC0 (domena publiczna).”

## Kandydaci, których nie użyto (sprawdzone na stronach, 2026-12-11)

Gdyby któryś realistyczniejszy dźwięk był potrzebny, **CC-BY** wymaga podania autora, odnośnika do licencji i zaznaczenia zmian (np. „przycięto, zapętlono, zmieniono wysokość”).

| Co | Źródło | Autor | Licencja | Uwagi |
|---|---|---|---|---|
| silnik wielkiego diesla z rozruchem i narastaniem obrotów | [Freesound 233667](https://freesound.org/s/233667/) | vumseplutten | CC-BY 3.0 | 24 s, 96 kHz; 10 cylindrów, 40 000 KM; rozruch sprężonym powietrzem, ćwierć, pół, ekonomiczna |
| silnik promu w rejsie | [Freesound 835314](https://freesound.org/people/kevp888/sounds/835314) | kevp888 | CC-BY 4.0 | 3:43, duży diesel na marszu; tagi: tanker, container-ship |
| silnik statku na morzu | [Freesound 514441](https://freesound.org/s/514441/) | IsraGallo | CC-BY 4.0 | 2:04, 44,1 kHz/24 bit |
| holownik z 1925 r. (dwucylindrowy, wolny) | [Freesound 571459](https://freesound.org/people/klankbeeld/sounds/571459) | klankbeeld | CC-BY 4.0 | 6:25; autor prosi o podanie autora i o niewykorzystywanie surowych plików jako stocku |
| prom na pokładzie w rejsie, silnik i dalekie fale | [Freesound 397694](https://freesound.org/s/397694/) | blaukreuz | CC0 | 2:00, dobra pętla tła morskiego; nieużyta, bo mamy `silnik` i `fale` |
| silnik parowy (koło łopatkowe) | [Freesound 587171](https://freesound.org/people/derplayer/sounds/587171) | derplayer | CC0 | 9,4 s; dla parowców |
| fale (do pętli) | [Freesound 93647](https://freesound.org/people/dobroide/sounds/93647) | dobroide | CC-BY 4.0 | 1:19, opis: „can be looped” |
| fale, małe i spokojne | [Freesound 376795](https://freesound.org/s/376795/) | amholma | CC0 | 1:40; autor prosi o wzmiankę |
| fale o skały | [Freesound 155641](https://freesound.org/people/felix.blume/sounds/155641) | felix.blume | CC0 | 3:00, 96 kHz |
| pojedyncze fale (4 pliki FLAC) | [OpenGameArt: Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) | jasinski (wstawił qubodup) | CC0 | krótkie, nie pętle |
| mewy w porcie | [Freesound 207130](https://freesound.org/people/ahill86/sounds/207130/) | ahill86 | CC0 | 1:14 |
| mewy na wyspach Scilly, tło oceanu | [Freesound 377107](https://freesound.org/s/377107/) | plantmonkey | CC0 | 1:38 |
| róg okrętowy we mgle | [Freesound 157284](https://freesound.org/s/157284/) | inchadney | CC-BY 4.0 | 2:13 |
| sygnał promu (Maine) | [Freesound 733976](https://www.freesound.org/people/ericnorcross81/sounds/733976/) | ericnorcross81 | CC-BY 4.0 | 19 s |
| róg MS Finnmarken, wejście do Bergen | [Freesound 23452](https://freesound.org/people/milo/sounds/23452) | milo | CC-BY 3.0 | 17 s |

**CC0 z rogiem okrętowym nie znaleziono**; do rogu i syreny potrzebna będzie próbka CC-BY albo własna synteza.

### Odrzucone ze względu na licencję

- [Freesound 233725](https://freesound.org/s/233725/) „ship engine” (tim.kahn): **CC BY-NC 4.0**, zakaz użycia komercyjnego (NC).
- [OpenGameArt: Gull Sounds](https://opengameart.org/content/gull-sounds) (AntumDeluge, nagranie Jonathona Jongsmy): **CC-BY-SA 3.0**; SA wymaga, żeby przeróbki szły na tej samej licencji (kłopotliwe przy miksie dźwięków w grze).
- [Freesound 81874](https://freesound.org/s/81874/) „foghorn2” (stevebob69): **Sampling+**, niestandardowa licencja z ograniczeniami (nie CC w pełnym sensie).
- [Freesound 274604](https://freesound.org/people/fortom/sounds/274604) „Dockside Soundscape”: CC0, ale to montaż z cudzych dźwięków, więc nie ma pewności co do ich licencji.

### Nie sprawdzono

Wikimedia Commons i Pixabay. Licencja Pixabay (Pixabay Content License) **nie jest** licencją Creative Commons: pozwala na użycie w grze, ale zabrania m.in. odsprzedaży samych plików.

## Krótko o licencjach

- **CC0**: autor oddał utwór do domeny publicznej. Używasz, zmieniasz i sprzedajesz bez pytania i bez podawania autora.
- **CC-BY**: wszystko wolno (także komercyjnie), ale musisz podać autora, link do licencji i zaznaczyć, że zmieniono.
- **CC-BY-SA**: jak BY, a przeróbki muszą trafić na tę samą licencję (zaraźliwa).
- **NC** (non-commercial): zakaz użycia komercyjnego. **ND** (no derivatives): zakaz przeróbek, więc nie wolno nawet przyciąć ani zapętlić, nie nadaje się do gier.
