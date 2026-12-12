# Ślad piany a praca silnika (2026-12-12)

Pytanie użytkownika: czy dla wyłączonych silników ślad spienionej wody jest taki sam jak dla włączonych, i jak to wygląda naprawdę. **Wcześniej w grze był taki sam**: `wakeEmit` brał pod uwagę tylko prędkość (próbki od 0,7 m/s, siła rosnąca do 4,3 m/s), a obroty śruby ignorował. Statek dryfujący po wyłączeniu silnika zostawiał ten sam ślad co statek pod pełną mocą, a statek ruszający z miejsca (śruba już bije wodę, prędkość 0) nie zostawiał żadnego.

## Jak jest naprawdę

- Większość białej wody za statkiem z napędem śrubowym robi sama śruba: zasysa powietrze z powierzchni i kawituje. Statek żaglowy bez śruby ma „wyraźny brak białej wody” za rufą (raport DTIC ADB084462, [apps.dtic.mil](https://apps.dtic.mil/sti/pdfs/ADB084462.pdf)).
- Sam kadłub zostawia słabszy ślad: fałdowanie fali dziobowej, uderzenia fal i powietrze w warstwie przyściennej, w pasie ok. 1,5 do 2 szerokości statku za rufą (ten sam raport; Pidsley, [Acoustic scattering from surface ship wakes](https://www.ioa.org.uk/system/files/publications/PH%20PIDSLEY%20ACOUSTIC%20SCATTERING%20FROM%20SURFACE%20SHIP%20WAKES.pdf); [arXiv 1807.00441](https://ar5iv.labs.arxiv.org/html/1807.00441)).
- Długość i moc śladu rosną z obrotami śruby i z prędkością. Płytko zanurzona śruba robi ślad dłuższy i mocniejszy, głęboka węższy (DTIC). Przy kadłubie bez napędu ślad zależy od liczby Froude'a (łamiąca się fala rufowa porywa powietrze, [Hendrickson 2019](https://eprints.soton.ac.uk/431952/1/hendrickson_2019.pdf)).
- Żadne źródło nie podaje wprost ułamka „kadłub kontra śruba” ani zachowania przy wyłączonych silnikach, więc proporcje w grze (30 % do 70 %) to nasz wybór: ślad ma być wyraźnie słabszy bez śruby, ale nie zniknąć.

## Co zrobiono

`wakeEmit(w, x, y, psi, spd, T, nu)` dostał siódmy argument: obroty śruby z fizyki, `s.nu` (statek gracza). Siła próbki (`I`, 0 do 1):

- w ruchu: `WAKE.hull` (0,30) razy prędkość (0 przy 0,7 m/s do 1 przy 4,3 m/s) plus `WAKE.prop` (0,72) razy obroty (|nu| / 0,7, najwyżej 1), najwyżej 1,
- na postoju lub w dryfie (prędkość poniżej 0,7 m/s), ale ze śrubą pracującą powyżej `WAKE.churnNu` (0,14): próbki w stałych odstępach czasu, od 1,8 s przy małych obrotach do 0,8 s przy pełnych, każda słabsza (`WAKE.churnI` 0,45), żeby wiele próbek w jednym miejscu nie zlało się w biały krążek,
- bieg wsteczny bije wodę tak samo jak naprzód (śruba pracuje w obie strony),
- bez obrotów i bez ruchu: brak śladu.

NPC nie mają stanu obrotów, więc liczą ślad po staremu, tylko z prędkości. `WAKE.byEngine = false` przywraca stary sposób także dla gracza.

![ślad: napęd, silnik wyłączony, postój ze śrubą](slad-od-silnika/slad-ciemny.webp)
![to samo, jasny motyw](slad-od-silnika/slad-jasny.webp)

Od lewej: pełne obroty przy 12 w., silnik wyłączony przy tej samej prędkości (słaby ślad kadłubowy), postój ze śrubą pracującą na 80 %.

## Test

`tests-e2e/wake-engine-ui.mjs`: siła próbek dla obrotów 0, połowicznych i pełnych (rośnie), ślad kadłubowy mniej więcej trzy razy słabszy, bieg wsteczny, postój ze śrubą (próbki rzadziej przy małych obrotach) i bez, dawny wzór dla NPC i przy `byEngine = false`, a potem prawdziwy przebieg w grze (z silnikiem i bez przy tej samej prędkości początkowej, ruszanie z miejsca).

## Słabości

- Ślad nie zależy od zanurzenia śruby ani od ładunku (statek w balaście ma śrubę płycej i w rzeczywistości robi mocniejszy ślad).
- Pianka po wyłączeniu silnika znika po tym samym czasie (`life`) co ślad pod napędem; w rzeczywistości ślad kadłubowy ginie szybciej, a pęcherzyki pod wodą wciąż się trzymają.
- Ślad w powtórce 3D i w eksporcie filmu jest liczony osobno i tego nie uwzględnia.
