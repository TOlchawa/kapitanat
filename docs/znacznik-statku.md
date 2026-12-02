# Znacznik statku przy dużym oddaleniu: cztery propozycje i wybór

Data: 2026-12-02. Dotyczy: `ui-prototype/template.html` (rysowanie mapy portu, sekcja 8).
Strona porównawcza ze zrzutami (artefakt): https://claude.ai/artifact/SYRzjYaRDmCsaaJ5UmQhQy

**Wybór użytkownika: D „Celownik”** (karta decyzji w wątku, bez podania powodów). Rekomendacja autora analizy była inna (A „Sylwetka”),
więc poniżej zapisano wszystkie cztery propozycje z kodem i zrzutami, żeby można było wrócić do każdej z nich.

## Problem

Zrzut użytkownika z telefonu (Galaxy, 480 × ~870 px CSS, dsf 3, ciemny motyw, widok z mostka, holownik portowy 28 m, 7,8 kn, skala 500 m ≈ 145 px, czyli 0,29 px/m):
gracz uznaje, że statek jest tam, gdzie wskazuje strzałka. Liczby z kodu przed zmianą:

| Element | Rozmiar na ekranie |
|---|---|
| Kadłub holownika 28 × 9,5 m | 8 × 3 px |
| Lampy burtowe (czerwona i zielona), promień 3,4 px | średnica 7 px, czyli szersze od kadłuba |
| Niebieska kreska steru (kolor akcentu) | 9 m (2,6 px), 4 px grubości |
| Strzałka ruchu (kolor akcentu) | długość 18 + min(70, V/kn · 5) px, czyli 57 px przy 7,8 kn; linia 2,6 px; pełny grot 12 × 12 px |
| Tor predykcji | bursztynowa linia przerywana 1,6 px, kropki co 10 s |

Wniosek: grot strzałki (ok. 70 px²) ma większą powierzchnię niż cały kadłub (ok. 22 px²), jest jaskrawy i leży 57 px od statku, więc oko bierze go za statek.
Rozwiązanie ma dwie części: znacznik statku o stałym rozmiarze na ekranie oraz wektory, które nie wyglądają jak statek.

## Zasady wspólne dla wszystkich wariantów

- **Zasięg znacznika.** `markAmt(ship) = clamp((40 − Lpx) / 16, 0, 1)`, gdzie `Lpx = ship.L / view.px` to długość kadłuba w pikselach CSS.
  Pełny znacznik poniżej 24 px, płynne znikanie do 40 px, powyżej go nie ma. Holownik przy 0,29 px/m ma 8 px (znacznik w pełni), PCTC 200 m ma 58 px (brak),
  Panamax 294 m przy najmniejszej skali (0,045 px/m) ma 13 px (w pełni). Dla holownika granica 40 px to 1,43 px/m, pełny znacznik poniżej 0,86 px/m.
- **Rozmiar w pikselach CSS** (`view.px` = metry na piksel CSS), nigdy w metrach. Znacznik leży nad kadłubem i wektorami, obraca się z kadłubem.
- **Kolory.** Ciemne morze (jasność < 110): znacznik biały z obrysem `#04121a`. Jasne morze: ciemny `#0b1f2a` z białym obrysem. Wariant C używa koloru akcentu z białą obwódką.
- **Wektor ruchu**: cienka linia (1,8 px, krycie 0,85) w kolorze tekstu zamiast niebieskiej strzałki, bez wypełnionego grotu, zaczyna się tuż za znacznikiem
  (odstęp `r0` zależy od wariantu), długość jak dotąd (18 do 88 px). Boczne wektory dziobu i rufy mają ten sam styl (1,4 px, krycie 0,55, znikają razem ze znacznikiem).
- **Lampy burtowe i niebieska kreska steru** gasną z `markAmt`: z daleka były większe od kadłuba i zlewały się ze znacznikiem.
- **Predykcja.** Kontury 30/60/90 s zostają bursztynowe (kolor przyszłości w całej grze). Linia toru 1,3 px i krycie 0,55 zamiast 1,6 px i 0,7, kropki co 10 s krycie 0,65 zamiast 0,8
  (wariant A: linia i kropki w kolorze tekstu, krycie 0,42).

## Zrzuty

Wszystkie w `docs/znacznik-statku/`: `tel-<wariant>.webp` to pełny ekran telefonu (480 × 860 CSS, dsf 3, zmniejszony do 720 × 1290),
`<scena>-<wariant>.png` to powiększenia 120 × 120 px CSS (360 × 360 px) wokół statku. Warianty: `off` (stan sprzed zmiany), `A`, `B`, `C`, `D`.
Sceny: `main` (ciemny motyw, holownik, 0,29 px/m, widok z mostka), `big` (jasny motyw, Panamax w Singapurze, 0,045 px/m, północ u góry),
`mid` (holownik, 1,1 px/m, hull 31 px, znacznik w połowie widoczny), `close` (holownik, 2,5 px/m, kadłub 70 px, znacznika nie ma).

| | Teraz | A Sylwetka | B Pierścień | C Kropka z kursem | D Celownik |
|---|---|---|---|---|---|
| Telefon | ![](znacznik-statku/tel-off.webp) | ![](znacznik-statku/tel-A.webp) | ![](znacznik-statku/tel-B.webp) | ![](znacznik-statku/tel-C.webp) | ![](znacznik-statku/tel-D.webp) |
| Z daleka, ciemny | ![](znacznik-statku/main-off.png) | ![](znacznik-statku/main-A.png) | ![](znacznik-statku/main-B.png) | ![](znacznik-statku/main-C.png) | ![](znacznik-statku/main-D.png) |
| Z daleka, jasny, Panamax | ![](znacznik-statku/big-off.png) | ![](znacznik-statku/big-A.png) | ![](znacznik-statku/big-B.png) | ![](znacznik-statku/big-C.png) | ![](znacznik-statku/big-D.png) |
| Średnie przybliżenie | ![](znacznik-statku/mid-off.png) | ![](znacznik-statku/mid-A.png) | ![](znacznik-statku/mid-B.png) | ![](znacznik-statku/mid-C.png) | ![](znacznik-statku/mid-D.png) |
| Z bliska | ![](znacznik-statku/close-off.png) | ![](znacznik-statku/close-A.png) | ![](znacznik-statku/close-B.png) | ![](znacznik-statku/close-C.png) | ![](znacznik-statku/close-D.png) |

## Propozycje

### A. Sylwetka (zamiast statku) — odrzucona, rekomendowana przez autora

- **Znacznik:** powiększona sylwetka statku, pięciokąt z ostrym dziobem, 20 × 10 px, wypełnienie jasne z ciemnym obrysem 1,8 px.
- **Wektor:** linia z poprzeczką (9 px) na końcu, `r0` = 9 px. Tor predykcji szary.
- **Plus:** najbliższa temu, o co prosiło się w wątku (mały znacznik w miejsce statku), dziób widać od razu, najlepsza czytelność przy zmniejszeniu zrzutu.
- **Minus:** zasłania prawdziwy kadłub; kształtem podobna do stojących statków (różni się kolorem).

### B. Pierścień (wokół statku) — odrzucony

- **Znacznik:** cienki pierścień o promieniu 9 px (obrys 2 px, poświata 5,2 px krycie 0,5), kreska kursu od 9 do 15 px, kropka 1,8 px w środku. Kadłub widać w środku.
- **Wektor:** linia kropkowana z pustym kółeczkiem (promień 3 px) na końcu, `r0` = 13 px. Tor bursztynowy przygaszony.
- **Plus:** nic nie zasłania, pierścień to jedyny taki kształt na mapie, przy zbliżaniu znika bez skoku, bo kadłub jest ten sam.
- **Minus:** cienka linia na tle nabrzeży jest mniej rzucająca się w oczy; kierunek tylko kreską.

### C. Kropka z kursem (jak „moja pozycja” na mapach) — odrzucona

- **Znacznik:** kropka o promieniu 5 px w kolorze akcentu z białą obwódką do 7 px, poświata promień 13 px (krycie 0,22), trójkąt kursu na obrzeżu (od 8 do 17 px, połowa szerokości 5,8 px).
- **Wektor:** gasnący ogon (12 odcinków, krycie maleje z potęgą 1,3), `r0` = 20 px. Tor bursztynowy przygaszony.
- **Plus:** najlepiej widoczna w obu motywach, znany wzorzec z nawigacji w telefonie.
- **Minus:** statek staje się zwykłą kropką; niebieski jest też kolorem przycisków gry.

### D. Celownik (ramka z narożników) — WYBRANA

- **Znacznik:** cztery narożniki kwadratu 22 × 22 px (ramię 5,5 px, kreska 2,2 px z ciemną poświatą 4,6 px) wokół małej sylwetki 12 × 6 px, obracane z kadłubem.
- **Wektor:** cienka linia z otwartym szewronem (dwie kreski 7 px pod kątem ok. 28°) na końcu, `r0` = 15 px. Tor bursztynowy przygaszony.
- **Plus:** wygląda technicznie jak znacznik radaru, nic nie zasłania, kształt statku zostaje widoczny.
- **Minus:** najdelikatniejszy z czterech; na zatłoczonym porcie albo przy słońcu na telefonie najłatwiej go przeoczyć.
- **Co zrobić, jeśli okaże się za słaby:** grubsze narożniki (2,2 do 3 px), większa ramka (22 do 28 px), poświata z wariantu C pod ramką, krótsza sylwetka w środku zastąpiona kropką.

## Kod odrzuconych wariantów

Pełny kod czterech wariantów (przełączanie `__kap.setMark('A'…'D'|'off')` albo `?znacznik=B`) jest w commicie `7af83b1` gałęzi `znacznik-statku`
(`git show 7af83b1:ui-prototype/template.html`). Kolejny commit zostawia w grze tylko D. Dla pewności ta sama część kodu poniżej
(definicje `MARK_STYLES`, `vecDraw`, `drawMark`; miejsca wywołań to `drawMotion`, `drawLateral`, `drawPrediction`, `drawShipBody` i `drawRudder`, w których `markStyle()` wybierało głowę wektora i kolor toru):

```js
/* Znacznik statku przy dużym oddaleniu i neutralne wektory ruchu (propozycje wyglądu A–D; wybór: __kap.setMark('A'…'D'|'off') albo ?znacznik=B).
   Powód: z daleka kadłub ma kilka pikseli, a wypełniony niebieski grot wektora ruchu wygląda jak statek, więc gracz myli ich położenie.
   Znacznik ma stały rozmiar na ekranie i pojawia się płynnie, gdy kadłub jest krótszy niż ok. 40 px (w pełni poniżej 24 px); wektory są cienkie, w kolorze tekstu, bez wypełnionego grotu. */
const MARK_STYLES = {
  A: { name: 'Sylwetka', head: 'tick', pred: 'neutral', r0: 9 },
  B: { name: 'Pierścień', head: 'dot', pred: 'amber', r0: 13 },
  C: { name: 'Kropka z kursem', head: 'comet', pred: 'amber', r0: 20 },
  D: { name: 'Celownik', head: 'chev', pred: 'amber', r0: 15 },
};
let markKey = 'A';
try { const q = new URLSearchParams(location.search).get('znacznik'); if (q && (MARK_STYLES[q] || q === 'off')) markKey = q; } catch (e) { /* bez adresu */ }
function setMark(k) { if (MARK_STYLES[k] || k === 'off') markKey = k; }
const markStyle = () => MARK_STYLES[markKey] || null;
const isDarkSea = () => { const c = pal.sea; return (((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 + (c & 255) * 114) / 1000 < 110; };
// 0 = kadłub jest duży i wystarcza, 1 = kadłub ma najwyżej 24 px i znacznik jest w pełni widoczny
function markAmt(ship) { if (!markStyle()) return 0; const Lpx = ship.L / view.px; return Math.max(0, Math.min(1, (40 - Lpx) / 16)); }

// Wektor ruchu: cienka linia w kolorze tekstu. Głowa zależy od propozycji, ale nigdy nie jest wypełnionym grotem.
function vecDraw(g, x0, y0, x1, y1, w, al) {
  const px = view.px, st = markStyle() || MARK_STYLES.A, col = pal.fg;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 1e-6) return;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  if (st.head === 'comet') {            // ogon gaśnie ku końcowi, więc czubek nie przypomina statku
    const N = 12;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      g.lineStyle(px * w, col, al * Math.pow(1 - t0, 1.3));
      g.lineBetween(x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1);
    }
    return;
  }
  g.lineStyle(px * w, col, al);
  if (st.head === 'dot') {              // linia kropkowana i pusty kółeczek na końcu
    dashLine(g, [{ x: x0, y: y0 }, { x: x1, y: y1 }], px * w * 1.1, px * w * 2.4);
    g.lineStyle(px * 1.4, col, al); g.strokeCircle(x1, y1, px * 3);
    return;
  }
  g.lineBetween(x0, y0, x1, y1);
  if (st.head === 'tick') g.lineBetween(x1 + nx * px * 4.5, y1 + ny * px * 4.5, x1 - nx * px * 4.5, y1 - ny * px * 4.5);   // poprzeczka na końcu
  else {                                // otwarty szewron (dwie kreski, bez wypełnienia)
    const hl = px * 7, hw = px * 3.8;
    g.lineBetween(x1, y1, x1 - ux * hl + nx * hw, y1 - uy * hl + ny * hw); g.lineBetween(x1, y1, x1 - ux * hl - nx * hw, y1 - uy * hl - ny * hw);
  }
}

// Znacznik statku: stały rozmiar na ekranie (w pikselach CSS), nad kadłubem i wektorami.
function drawMark(g, ship, s) {
  const ma = markAmt(ship); if (ma < 0.02) return;
  const px = view.px, dark = isDarkSea(), fill = dark ? 0xffffff : 0x0b1f2a, edge = dark ? 0x04121a : 0xffffff;
  const P = (x, y) => bw(s, x * px, y * px), c = P(0, 0), pts = (a) => a.map(([x, y]) => P(x, y));
  const seg = (a, b, w) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); g.lineStyle(px * (w + 2.4), edge, 0.5 * ma); g.lineBetween(p.x, p.y, q.x, q.y); g.lineStyle(px * w, fill, ma); g.lineBetween(p.x, p.y, q.x, q.y); };
  const chev = (k) => pts([[9 * k, 0], [-7 * k, 6.2 * k], [-3.4 * k, 0], [-7 * k, -6.2 * k]]);
  const hullM = (k) => pts([[11 * k, 0], [2 * k, 5 * k], [-9 * k, 5 * k], [-9 * k, -5 * k], [2 * k, -5 * k]]);    // sylwetka statku: dziób szpic, rufa prosta
  if (markKey === 'A') {                // powiększona sylwetka statku (dziób szpic), jasna z ciemnym obrysem
    const h = hullM(1);
    g.fillStyle(fill, ma); g.fillPoints(h, true, true); g.lineStyle(px * 1.8, edge, ma); g.strokePoints(h, true, true);
  } else if (markKey === 'B') {         // pierścień wokół statku (kadłub widać w środku) i kreska kursu
    g.lineStyle(px * 5.2, edge, 0.5 * ma); g.strokeCircle(c.x, c.y, px * 9);
    g.lineStyle(px * 2, fill, ma); g.strokeCircle(c.x, c.y, px * 9);
    seg([9, 0], [15, 0], 2.2);
    g.fillStyle(fill, ma); g.fillCircle(c.x, c.y, px * 1.8);
  } else if (markKey === 'C') {         // kropka pozycji ze strzałką kursu na obrzeżu (jak „moja lokalizacja” na mapach), w kolorze akcentu
    g.fillStyle(pal.accent, 0.22 * ma); g.fillCircle(c.x, c.y, px * 13);
    const t = pts([[17, 0], [8, -5.8], [8, 5.8]]);
    g.fillStyle(pal.accent, ma); g.fillTriangle(t[0].x, t[0].y, t[1].x, t[1].y, t[2].x, t[2].y);
    g.lineStyle(px * 1.6, 0xffffff, ma); g.strokePoints(t, true, true);
    g.fillStyle(0xffffff, ma); g.fillCircle(c.x, c.y, px * 7);
    g.fillStyle(pal.accent, ma); g.fillCircle(c.x, c.y, px * 5);
  } else if (markKey === 'D') {         // celownik: cztery narożniki wokół małego szewronu, obrócone z kadłubem
    const k = 11, a = 5.5;
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { seg([sx * k, sy * (k - a)], [sx * k, sy * k], 2.2); seg([sx * k, sy * k], [sx * (k - a), sy * k], 2.2); }
    const h = hullM(0.62);
    g.fillStyle(fill, ma); g.fillPoints(h, true, true); g.lineStyle(px * 1.2, edge, ma); g.strokePoints(h, true, true);
  }
}
```

## Jak odtworzyć zrzuty

Scena `main`: port `ham`, scenariusz 2 (przejście toru), statek `holownik`, nastawa 0,65, 40 s symulacji, statek przesunięty o 900 m wzdłuż kursu
(inaczej etykieta odległości do nabrzeża „NN m” leży dokładnie na statku), `zoomBy` do 0,29 px/m, `setHeadUp(true)`, kafelki przyrządów i minimapa schowane (`Y`, `O`), symulacja zatrzymana,
telefon 480 × 860 CSS, dsf 3, Chromium z SwiftShader (`tests-e2e/shot.mjs`). Scena `big`: `sin`, scenariusz 0, `panamax`, 0,045 px/m, jasny motyw, północ u góry.
Powiększenia: `page.screenshot({ clip })` w pikselach CSS (nie fizycznych) wokół `__kap.worldToCss(s.y, -s.x)`.

## Pułapki

- Etykieta odległości do nabrzeża (`putLabel` w `drawFrame`, gdy `berthIdx ≥ 0` i odstęp < 400 m) leży na statku, gdy burta jest blisko kei. To osobna sprawa, nie część znacznika.
- `view.px` to metry na piksel CSS; Playwright `clip` też w pikselach CSS, a plik wyjściowy ma `dsf` razy więcej pikseli.
- Znacznik rysowany jest po `drawMotion`, więc jest nad wektorami; pirackie łodzie rysują się nad nim.
- Minimapa ma własny, osobny znacznik statku (canvas 2D) i nie była zmieniana.
