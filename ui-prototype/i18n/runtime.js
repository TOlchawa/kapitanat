/* Wersje językowe (pl, en, fr, de): wspólny kod gry i strony startowej. Wklejany przez build.mjs przed resztą skryptów
   (znacznik I18N w szablonie), słownik `DICT` pochodzi z i18n/strings.json (klucz = tekst polski, wartość = [en, fr, de]).
   Zasady:
   - Polski jest językiem źródłowym i kluczem: brak wpisu w słowniku = tekst polski (nic się nie psuje, tylko zostaje po polsku).
   - Język jest stały od załadowania strony; zmiana języka zapisuje `kap.lang` i przeładowuje stronę (setLang).
   - Wybór: ?lang=xx w adresie, potem `kap.lang` w localStorage, potem język przeglądarki (pl, en, fr, de), a w pozostałych przypadkach angielski.
   - __('Tekst {0} i {1}', a, b): tłumaczy szablon i podstawia argumenty (tak samo dla polskiego, więc zachowanie bez zmian).
   - Stan zapisany w przeglądarce (misje, rejsy) zostaje po polsku (kanonicznie), a tłumaczy się go dopiero przy wyświetlaniu (__(x)). */
const KAP_LANGS = ['pl', 'en', 'fr', 'de'];
const KAP_DICT = /*@@DICT@@*/ {};
const KAP_LANG = (() => {
  let q = null, s = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { /* adres niedostępny */ }
  if (KAP_LANGS.includes(q)) { try { localStorage.setItem('kap.lang', q); } catch (e) { /* bez zapamiętania */ } return q; }
  try { s = localStorage.getItem('kap.lang'); } catch (e) { /* pamięć niedostępna */ }
  if (KAP_LANGS.includes(s)) return s;
  const nav = String((typeof navigator !== 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || 'en').toLowerCase().slice(0, 2);
  return KAP_LANGS.includes(nav) ? nav : 'en';
})();
const KAP_LI = KAP_LANG === 'pl' ? -1 : KAP_LANGS.indexOf(KAP_LANG) - 1;       // indeks w tablicy wartości słownika (en 0, fr 1, de 2)
const KAP_LOCALE = { pl: 'pl-PL', en: 'en-GB', fr: 'fr-FR', de: 'de-DE' }[KAP_LANG];
const KAP_DEC = KAP_LANG === 'en' ? '.' : ',';                                  // znak dziesiętny
const KAP_NUM = { dec: KAP_DEC, grp: { pl: '\u00a0', en: ',', fr: '\u202f', de: '.' }[KAP_LANG] };   // znak dziesiętny i separator tysięcy (zapis liczb w modułach: KAP_NUM)
globalThis.__kapNum = KAP_NUM;
const __ = (k, ...a) => {
  let s = k;
  if (KAP_LI >= 0) { const e = KAP_DICT[k]; if (e && e[KAP_LI]) s = e[KAP_LI] === '=' ? k : e[KAP_LI]; }
  return a.length ? s.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : s;
};
globalThis.__kapT = __;
const kapDec = (str) => (KAP_DEC === '.' ? String(str) : String(str).replace('.', KAP_DEC));   // liczba zapisana kropką → zapis wg języka
const kapPlural = (n, one, few, many) => (n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many));   // polskie trzy formy (klucze słownika są polskie)
const kapSetLang = (l) => { if (!KAP_LANGS.includes(l)) return; try { localStorage.setItem('kap.lang', l); } catch (e) { /* bez zapamiętania */ } try { const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.toString()); } catch (e) { location.reload(); } };

/* Tłumaczenie gotowego drzewa DOM (statyczny kod HTML). Jednostką jest element, którego dzieci to sam tekst i znaczniki śródwierszowe
   (b, i, kbd, small, code, sup, sub, br, span bez id i bez translate="no"): klucz = jego innerHTML ze zwiniętymi białymi znakami. Inne elementy tłumaczą się
   po węzłach tekstowych. Tłumaczone są też atrybuty title, aria-label, alt, placeholder. `collect` (zbiór) zamiast tłumaczyć zbiera klucze. */
const kapNorm = (s) => s.replace(/\s+/g, ' ').trim();
const KAP_INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'KBD', 'SMALL', 'CODE', 'SUP', 'SUB', 'BR', 'U', 'MARK', 'ABBR', 'SPAN', 'A']);
const KAP_ATTRS = ['title', 'aria-label', 'alt', 'placeholder', 'aria-description'];
function kapIsUnit(el) {
  let text = false;
  for (const c of el.childNodes) {
    if (c.nodeType === 3) { if (c.nodeValue.trim()) text = true; } else if (c.nodeType === 1) { if (!KAP_INLINE.has(c.tagName) || c.id || c.getAttribute('translate') === 'no' || !kapIsUnit(c)) return false; if (c.textContent.trim()) text = true; } else if (c.nodeType !== 8) return false;
  }
  return text;
}
function kapTr(key) { const e = KAP_DICT[key]; return KAP_LI >= 0 && e && e[KAP_LI] ? (e[KAP_LI] === '=' ? null : e[KAP_LI]) : null; }
function kapDom(root, collect) {
  const attrs = (el) => { for (const a of KAP_ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (!v || !v.trim()) continue; const k = kapNorm(v); if (collect) collect.add(k); else { const t = kapTr(k); if (t != null) el.setAttribute(a, t); } } };
  const walk = (el) => {
    if (el.nodeType !== 1 || /^(SCRIPT|STYLE)$/i.test(el.tagName) || (el.hasAttribute('translate') && el.getAttribute('translate') === 'no')) return;
    attrs(el);
    if (/^(TEXTAREA|CANVAS|SVG|PATH)$/i.test(el.tagName)) return;      // treści nie ruszamy (rysunki, pole edycji), ale ich atrybuty (aria-label, placeholder) tak
    if (kapIsUnit(el)) {
      const html = el.innerHTML, k = kapNorm(html);
      if (collect) collect.add(k);
      else { const t = kapTr(k); if (t != null) { el.innerHTML = html.match(/^\s*/)[0] + t + html.match(/\s*$/)[0]; return; } }
      for (const c of el.children) walk(c);       // brak wpisu dla całości: tłumacz atrybuty i drobniejsze części
      return;
    }
    for (const c of [...el.childNodes]) {
      if (c.nodeType === 1) walk(c);
      else if (c.nodeType === 3 && c.nodeValue.trim()) { const k = kapNorm(c.nodeValue); if (collect) collect.add(k); else { const t = kapTr(k); if (t != null) c.nodeValue = c.nodeValue.match(/^\s*/)[0] + t + c.nodeValue.match(/\s*$/)[0]; } }
    }
  };
  walk(root);
}
// Przebieg po statycznym HTML. Narzędzie do wyciągania kluczy (i18n/extract.mjs) ustawia przed startem globalny __kapCollect (Set): wtedy nic nie podmienia, tylko zbiera.
function kapStatic(root) { kapDom(root || document.body, globalThis.__kapCollect); }
if (typeof document !== 'undefined' && document.documentElement) {
  document.documentElement.lang = KAP_LANG;
}
