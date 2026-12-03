# Ruch na wodzie i ślady piany: warianty i wybór

Data: 2026-12-03. Dotyczy: `ui-prototype/template.html` (sekcja „4d. RUCH NA WODZIE (NPC)” i blok „NPC i ślady: rysowanie” przed znacznikiem statku z daleka).
Slajdy z wariantami (artefakt, pytania do wyboru): https://claude.ai/artifact/8KjYmEzoNRLEW6f21sgBq2
Kod wszystkich wariantów (przed uproszczeniem do wybranych) jest w commicie roboczym `364df9f` na gałęzi `npc-statki`; poniżej też jego najważniejsze fragmenty.

**Wybór użytkownika (2026-12-03): wygląd A, ślad 1 „pianka”, zasięg „średnio”.** Potem użytkownik poprosił o przełącznik wyglądu jednostek
**normalny / uproszczony** (uproszczony: tylko sylwetki i światła). Ilość ruchu (wyłączony, mały, średni, duży) to osobny przełącznik, zaproponowany przez autora i niezaprzeczony.
Na pytanie o minimapę użytkownik odpisał „na minimapie nie widać NPC”; zrozumiane jako potwierdzenie (NPC zostają poza minimapą). Jeśli chodziło o brak, wystarczy dodać kropki w `updateMinimap`.

## Zamówienie

Inne statki, motorówki i kutry pływają z portu, do portu, po porcie i po zatokach, żeby czasem coś pojawiło się w zasięgu wzroku. Omijają statek gracza, ale kolizja jest możliwa
(rzadka, staramy się jej unikać). To urozmaicenie, nie przeszkody. Za jednostkami zostaje spieniony, zanikający ślad, podobny ślad ma statek gracza. Ślad widać tylko z odpowiedniego zoomu
i znika przy dużym oddaleniu. Odpowiedzi użytkownika: kolizja z NPC jest twarda (koniec próby, tak jak ze statkiem stojącym); NPC niezbyt dużo i mogą znikać, gdy gracz ich nie widzi.

## Jak to działa

- **Nie przeszkoda w punktacji.** NPC nie wpływają na tor statku gracza ani na punkty: „serwer” liczy wynik z dziennika nastaw. Test `npc-ui.mjs` sprawdza, że tor gracza jest bit w bit taki sam
  z ruchem wyłączonym i dużym. Jedyny skutek to twarda kolizja (`npcHit`: punkty kontaktu gracza w kadłubie NPC albo wierzchołki i środki krawędzi NPC w kadłubie gracza), która kończy próbę
  banerem „Kolizja z inną jednostką” (jak ze statkiem stojącym, cofnięcie o 15 s dostępne).
- **Nawigacja.** Zgrubna siatka wody 36 m (3 × 3 komórki siatki kontaktu, `NV_K`), komórka zablokowana, gdy którakolwiek drobna komórka nie jest wodą (ląd, nabrzeże, statki stojące jako `K_VESSEL`).
  Transformata odległości daje prześwit; cztery klasy jednostek wg prześwitu `NV_CL = [24, 48, 84, 130]` m, osobne listy węzłów i składowe spójne (liczone leniwie, przy pierwszym użyciu).
  A* po 8 sąsiadach bez ścinania rogów, koszt rośnie przy brzegu, limit 20 000 rozwinięć; statki mają trasę wygładzoną (widoczność prosta + Chaikin). Siatka powstaje przy ładowaniu scenariusza (kilkanaście ms).
- **Ruch.** Kinematyka, nie fizyka statku: kurs z ograniczeniem prędkości zwrotu, prędkość z przyspieszaniem i hamowaniem. Grupy (prędkość w porcie): statki 3,2–5,8 m/s, holowniki 3,6–5,6, kutry 2,6–4,4,
  motorówki 4,5–11, jachty 2,2–3,8. Typy i rozmiary statków handlowych losowane z rekordów statków stojących danego portu (`VESSELS`), małe jednostki z listy `NPC_SMALL`.
- **Omijanie** (5 razy na sekundę, `npcPerceive`): CPA/TCPA względem gracza i innych NPC, droga hamowania, ustępowanie w prawo, punkty sondujące przed dziobem (ląd, statki stojące); w razie potrzeby zwalnia i staje.
  Trasy planowane są z unikaniem okolic gracza i celu zadania (koła `npcAvoid`).
- **Pojawianie się i znikanie.** Tylko w „bańce” 2,5 km wokół gracza, poza kadrem (`npcSeen`), nie bliżej niż 420 m, w tej samej składowej spójnej co cel, nie na innej jednostce ani na jej drodze
  (60 m + połowa długości, w punkcie startu i 150 m dalej; naprawa błędu z Hamburga, gdzie dwie jednostki trafiały na to samo miejsce). Znikają, gdy nie są widziane i są dalej niż 3,6 km albo skończyły trasę;
  pojawianie 2,5 s, zanikanie 4 s. Naraz `NPC_MAX = [0, 3, 5, 8]` (wyłączony, mały, średni, duży). Liczba nowych jednostek rośnie szybciej, gdy bańka jest pusta.
- **Cofanie czasu.** Stan NPC (kopie płytkie, trasy i emitery śladów współdzielone) i generator losowy trafiają do migawki historii co 1 s; po „Cofnij 15 s” jednostki stoją dokładnie tam, gdzie były.
- **Wyłączone** w porcie ćwiczebnym („cw”) i na otwartym morzu („sea”, tam są piraci).

## Ślady piany (wybrany: 1 „pianka”)

Każda płynąca jednostka, także statek gracza, ma emiter (`wakeNew`, `wakeEmit`): próbka na linii rufy co `0,22·B + 0,6 m` drogi (1,6 do 9 m), tylko przy prędkości od 0,7 m/s. Próbka niesie czas, położenie, kurs i siłę.
Życie próbki `min(80, 13 + 0,2·L)` s (motorówka 15 s, statek 150 m 43 s), najwyżej 160 próbek na jednostkę. Ślad rysuje się z próbek i ich wieku (`wkPuffs`): trzy 12-kątne obłoczki na próbkę
(środek i dwa boczne), promień rośnie z wiekiem (0,26·B + 0,3·wiek, najwyżej 1,1·B), krycie maleje jak `(1 − wiek/życie)^1,4`. Na ciemnym morzu piana jest przygaszona do 65%.

**Widoczność zależy od rozmiaru kadłuba na ekranie, nie od metrów:** `wakeAmt = smoothstep(12, 36, L / view.px)`. Poniżej 12 px śladu nie ma wcale i nie jest rysowany, od 36 px jest w pełni. Dlatego małe łodzie tracą ślad wcześniej niż duże statki,
a przy największym oddaleniu (ok. 16 km) śladów nie ma w ogóle. Liczby dla widoku 1440 px szerokości (ustawienie „średnio”, wybrane):

| Jednostka | Ślad w pełni do | Znika od |
|---|---|---|
| Motorówka 10 m | 0,4 km | 1,2 km |
| Holownik 28 m | 1,1 km | 3,4 km |
| Statek 150 m | 6 km | 18 km |

Rozważane inne ustawienia (stałe `WAKE.near` / `WAKE.far`): „blisko” 60 → 24 px (statek 150 m: do 3,6 km w pełni, znika od 9 km), „daleko” 20 → 6 px (do 10,8 km, znika od 36 km).

## Wygląd jednostek

Wybrany wariant A: jak statki stojące (kolory z `vesselPal`, nadbudówki, kontenery, pasy pokładu), do tego światła burtowe (czerwone z lewej, zielone z prawej) i topowe od 24 px długości, żeby było widać, że płyną.
**Tryb uproszczony** (przycisk przy mapie i klawisz `L`, zapis `kap.trafficLook`): jednolita sylwetka (kolor tekstu zmieszany z morzem 60%, w ciemnym 45%) i światła, od 12 px długości, większe (promień min 2,4 px lub 9% szerokości)
z łagodną poświatą; bez nadbudówek, kontenerów i pasów, więc mniej rysowania. **Ilość ruchu** (przycisk z falami i klawisz `J`, zapis `kap.traffic`): wyłączony, mały (3), średni (5, domyślnie), duży (8); wyłączenie wygasza jednostki płynnie.
(Klawisz `N` jest zajęty przez holownik rufowy, stąd `J` i `L`.)

## Odrzucone warianty

Wygląd: **B kolory klas** (statki handlowe granatowe z kontenerami, holowniki ceglaste, kutry zielone, motorówki i jachty białe; plus: od razu widać, co to jest; minus: bardziej kolorowe niż reszta mapy) i **C sylwety**
(jednolity kolor, bez nadbudówek i świateł; najtańszy; minus: mniej charakteru). Ślad: **2 kilwater V** (dwie cienkie linie pod kątem 19,5° plus wąska wstęga), **3 wstęga** (jedna wstęga z bąbelkami i cienką krawędzią; najtańsza w rysowaniu),
**4 pełny** (wstęga, linie V rufowe i fala dziobowa).

Zrzuty (wszystkie z prawdziwej gry, Gdynia, holownik gracza i pięć jednostek NPC; ślady z 40 s symulacji):

| | |
|---|---|
| A (wybrany) ![A](npc-i-slady/wyglad-A.webp) | B kolory klas ![B](npc-i-slady/wyglad-B.webp) |
| C sylwety ![C](npc-i-slady/wyglad-C.webp) | 1 pianka (wybrany) ![1](npc-i-slady/slad-1-pianka.webp) |
| 2 kilwater V ![2](npc-i-slady/slad-2-kilwater.webp) | 3 wstęga ![3](npc-i-slady/slad-3-wstega.webp) |
| 4 pełny ![4](npc-i-slady/slad-4-pelny.webp) | Tryb normalny ![normalny](npc-i-slady/tryb-normalny.webp) |
| Tryb uproszczony ![uproszczony](npc-i-slady/tryb-uproszczony.webp) | Uproszczony, ciemny motyw ![ciemny](npc-i-slady/tryb-uproszczony-ciemny.webp) |
| Telefon pionowo 360×654, uproszczony ![telefon](npc-i-slady/telefon-pion.webp) | Telefon poziomo 704×285, uproszczony ![telefon](npc-i-slady/telefon-poziom.webp) |

Zasięg śladu przy kolejnych zoomach (0,3; 0,8; 2; 5; 12 m/px): ![z](npc-i-slady/zoom-0.3.webp) ![z](npc-i-slady/zoom-0.8.webp) ![z](npc-i-slady/zoom-2.webp) ![z](npc-i-slady/zoom-5.webp) ![z](npc-i-slady/zoom-12.webp)

### Kod odrzuconych wariantów (z commitu 364df9f)

Rysowanie śladu 2 i 4 (linie w kształcie V rufowe i dziobowe):

```js
function wkArms(g, w, T, am, pw, px, V, o) {
  const P = w.pts, ex = V.r + 4 * w.L;
  for (const side of [1, -1]) {
    let pv = null;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], age = T - p.t, f = 1 - age / (w.life * o.lf); if (f <= 0) { pv = null; continue; }
      const off = o.w0 * w.B + 0.354 * p.v * age, bx = o.bow ? p.by : p.y, by = o.bow ? -p.bx : -p.x, X = bx + p.c * side * off, Y = by + p.sn * side * off;
      const cur = { X, Y, a: am * o.al * p.I * Math.pow(f, 1.2) };
      if (pv && (X - V.cx) ** 2 + (Y - V.cy) ** 2 < ex * ex) { g.lineStyle(Math.max(px * o.px, o.bw * w.B), pw.line, (cur.a + pv.a) / 2); g.lineBetween(pv.X, pv.Y, X, Y); }
      pv = cur;
    }
  }
}
```

Rysowanie śladu 3 i 4 (wstęga z bąbelkami):

```js
function wkRibbon(g, w, T, am, pw, px, V, o) {
  const P = w.pts, ex = V.r + 3 * w.L; let pv = null;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], age = T - p.t, f = 1 - age / w.life; if (f <= 0) { pv = null; continue; }
    const hw = Math.min(1.5 * w.B, o.w0 * w.B + o.k * age * (0.55 + 0.45 * Math.min(1, p.v / 6))) + px * 0.6, X = p.y, Y = -p.x, a = am * o.al * p.I * Math.pow(f, 1.5);
    const cur = { X, Y, lx: X + p.c * hw, ly: Y + p.sn * hw, rx: X - p.c * hw, ry: Y - p.sn * hw, a };
    if (pv && (X - V.cx) ** 2 + (Y - V.cy) ** 2 < ex * ex) {
      g.fillStyle(pw.foam, (cur.a + pv.a) / 2); g.fillPoints([{ x: pv.lx, y: pv.ly }, { x: cur.lx, y: cur.ly }, { x: cur.rx, y: cur.ry }, { x: pv.rx, y: pv.ry }], true, true);
      if (o.edge) { g.lineStyle(px * 1.2, pw.line, 0.8 * (cur.a + pv.a) / 2 / o.al); g.lineBetween(pv.lx, pv.ly, cur.lx, cur.ly); g.lineBetween(pv.rx, pv.ry, cur.rx, cur.ry); }
    }
    if (o.dots && i % 2 === 0 && (X - V.cx) ** 2 + (Y - V.cy) ** 2 < ex * ex) {           // bąbelki piany rozsiane po wstędze
      for (let k = 0; k < 2; k++) { const lat = (hash1(p.t * 7.1 + k) * 2 - 1) * hw * 0.85, rr = Math.max(px * 0.9, (0.04 + 0.06 * hash1(p.t * 3.3 + k)) * w.B); g.fillStyle(pw.foam, Math.min(0.9, a * 1.3)); g.fillCircle(X + p.c * lat, Y + p.sn * lat, rr); }
    }
    pv = cur;
  }
}
```

Zestawy parametrów stylów śladu (A to wybrana pianka, `wkPuffs`):

```js
const WAKE_STYLES = {
  A: (g, w, T, am, pw, px, V) => wkPuffs(g, w, T, am, pw, px, V),
  B: (g, w, T, am, pw, px, V) => { wkArms(g, w, T, am, pw, px, V, { lf: 1, w0: 0.45, al: 0.95, px: 1.5, bw: 0.08 }); wkRibbon(g, w, T, am, pw, px, V, { w0: 0.16, k: 0.1, al: 0.5, edge: false, dots: false }); },
  C: (g, w, T, am, pw, px, V) => wkRibbon(g, w, T, am, pw, px, V, { w0: 0.32, k: 0.42, al: 0.9, edge: true, dots: true }),
  D: (g, w, T, am, pw, px, V) => { wkRibbon(g, w, T, am, pw, px, V, { w0: 0.3, k: 0.3, al: 0.6, edge: false, dots: true }); wkArms(g, w, T, am, pw, px, V, { lf: 0.8, w0: 0.5, al: 0.6, px: 1.2, bw: 0.06 }); wkArms(g, w, T, am, pw, px, V, { lf: 0.5, w0: 0.55, al: 0.7, px: 1.3, bw: 0.07, bow: true }); },
};
```

Kolory kadłubów NPC w wariantach A, B i C:

```js
function npcColors(q, st, vp) {
  const dark = isDarkSea(), soft = (c) => dark ? mixc(c, pal.sea, 0.25) : c;
  if (st === 'C') { const c = mixc(pal.sea, pal.fg, 0.6); return { hull: c, edge: mixc(pal.sea, pal.fg, 0.8), deck: c, bridge: c, flat: true }; }
  if (st === 'B') {
    const P = {
      ship: { hull: soft(0x3b4651), deck: soft(0x6a7782), bridge: soft(0xf1f4f6) }, tug: { hull: soft(0xc4553a), deck: soft(0xe8c9b8), bridge: soft(0xf4eee6) },
      fish: { hull: soft(0x2f7d73), deck: soft(0xbfd8cf), bridge: soft(0xf3f1e6) }, boat: { hull: soft(0xf3f6f7), deck: soft(0x9fb5c0), bridge: soft(0x2c607a) }, sail: { hull: soft(0xf1efe6), deck: soft(0x9b7c55), bridge: soft(0xc9c5b6) },
    }[q.g];
    return { hull: P.hull, edge: mixc(P.hull, dark ? 0x04121a : 0x14262f, 0.55), deck: P.deck, bridge: P.bridge, conts: q.g === 'ship' && VCLS[q.cls].cont };
  }
  return { hull: mixc(pal.sea, pal.hull, 0.58 + 0.06 * (q.variant & 3)), edge: vp.edge, deck: vp.deck, bridge: vp.bridge, conts: VCLS[q.cls].cont, lights: true };
}
```

## Testy

`ui-prototype/tests-e2e/npc-ui.mjs`: symulacja 10 minut w czterech portach (Gdynia, Hamburg, Rotterdam, Nowy Jork: brak wjazdów na ląd i statki stojące, nakładanie się NPC poniżej 1% klatek, brak uderzenia w stojącego gracza,
najdłuższy krok poniżej 80 ms przy ×10), pojawianie się tylko poza kadrem, brak ruchu w „cw” i „sea”, kolizja i baner, cofanie czasu (dokładny stan i ponowny bieg), identyczny tor gracza z ruchem wyłączonym i dużym,
przełączniki `J` i `L` (kliknięcie, klawisz, zapis, odświeżenie, schowanie w trybie samej mapy), reguła widoczności śladu w pikselach i rysunek na pikselach mapy (z bliska jest, z 9 m/px nie ma), różnica między wyglądem
normalnym i uproszczonym oraz światła burtowe, układ przycisków na telefonie 360×654 i 704×285 (mieszczą się, nie nachodzą na kafelki, dotyk działa).

## Słabości i otwarte sprawy

- Ruch to tło, nie symulacja żeglugi: NPC nie stosują pełnych przepisów drogi morskiej (ustępują w prawo i zwalniają), nie cumują, nie wchodzą do basenów portowych i nie reagują na wiatr.
- Małe nakładanie się NPC jeszcze się zdarza (np. jacht z kutrem 11 m przez ok. 14 klatek na 900 s symulacji w Hamburgu); duże nakładania (dwie jednostki na tym samym miejscu) naprawia sprawdzenie przy pojawieniu się.
- Koszt na prawdziwym telefonie nie był mierzony: w Chromium z SwiftShader najdłuższy krok `advance` z NPC to 13–55 ms na sekundę symulacji przy ×10. Przy zacięciach pomaga wygląd uproszczony i mniejszy ruch.
- Liczby pojawiania się (bańka 2,5 km, 3/5/8 jednostek) i prędkości są pierwszym strzałem do strojenia, nie danymi z AIS.
- NPC nie ma na minimapie (zob. wyżej).
- Wygląd statku gracza i statków stojących się nie zmienia (przełącznik dotyczy tylko jednostek ruchu).
