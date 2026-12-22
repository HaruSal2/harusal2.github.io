// 읽는 화면. a(회지)는 쪽을 넘기고, b·c·d는 아래로 흘려 읽는다.
import { $, esc, ls, toast, speakerColors, safeImg } from './util.js';
import { S, pref, save, bodyOf } from './store.js';
import { txt, hexOf } from './parser.js';
import { nameOf, short, cover, photo, castText, posOf } from './books.js';

const isMain = t => S.cur.m.chans.length === 1 || S.cur.m.chans[t] === '메인';
export const visible = m => !S.cur.off.has(m.t) && !(m.s >= 0 && S.cur.m.chars[m.s]?.h) && (pref.dice || m.k !== 'roll');
const only = s => /^[(（][^()（）]*[)）]$/.test(s);

// 글 한 덩이 → HTML. 괄호 안(행동·속마음)은 흐리게.
function inline(x, paren) {
  const p = s => paren ? s.replace(/\([^()]*\)|（[^（）]*）/g, z => `<span class="pa">${z}</span>`) : s;
  if (typeof x === 'string') return p(esc(x));
  return x.map(s => {
    let h = p(esc(s.x));
    if (s.d) h = `<span class="dc" title="${esc(s.d)}">${h}</span>`; if (s.b) h = `<b>${h}</b>`; if (s.i) h = `<em>${h}</em>`; if (s.s) h = `<s>${h}</s>`;
    if (s.u && /^https?:/.test(s.u)) h = `<a href="${esc(s.u)}" target="_blank" rel="noopener">${h}</a>`;
    return h;
  }).join('');
}
const GOOD = { c: 'crit', s: 'ok', f: 'no', x: 'fum' };
const rollHtml = (r, told) => `<span class="ro ${GOOD[r.j] || ''}">${r.l && !told ? `<span class="l">${esc(r.l)}</span>` : ''}${r.v !== null ? `<b class="v">${esc(r.v)}</b>` : ''}<span class="tg">${r.tg ? '목표 ' + esc(r.tg) : esc(r.f)}</span>${r.r ? `<span class="j">${esc(r.r)}</span>` : ''}</span>`;

// 회지 모양의 대사: 줄마다 따옴표를 달고, 통째로 괄호인 줄은 괄호를 벗겨 흐리게
function quoted(x) {
  if (typeof x !== 'string') return `<p>“${inline(x, 1)}”</p>`;
  return x.split('\n').filter(l => l.trim()).map(l => { l = l.trim(); return only(l) ? `<p class="th">${esc(l.slice(1, -1))}</p>` : /^[“"「『]/.test(l) ? `<p>${inline(l, 1)}</p>` : `<p>“${inline(l, 1)}”</p>`; }).join('');
}

export function rows(from = 0, to = Infinity, d = pref.read) {
  const { m: M, b } = S.cur, marks = new Set(M.marks.map(x => x.i)), out = []; let pv = null;
  for (let i = from; i < Math.min(to, b.msgs.length); i++) {
    const m = b.msgs[i]; if (!visible(m)) continue;
    const c = m.s >= 0 ? M.chars[m.s] : null, sub = !isMain(m.t), nar = m.k === 'nar' || (m.k === 'say' && c?.r === 'nar' && !sub);
    const kind = nar ? 'nar' : m.k === 'whis' ? 'say' : m.k, same = pv && pv.kind === kind && pv.s === m.s && pv.t === m.t;
    const cls = [marks.has(i) && 'mk', sub && 'sub', m.s >= 0 && 's' + m.s, !same && 'f'].filter(Boolean).join(' ');
    const put = (k, h) => out.push(`<div class="m ${k} ${cls}" data-i="${i}">${h}</div>`);
    const chip = sub && pv?.t !== m.t ? `<span class="ch">${esc(M.chans[m.t])}</span>` : '';
    if (kind === 'hd') { if (i === 0 && m.x === M.title) { if (d === 'a') put('tt', `<h2>${esc(m.x)}</h2>`); } else put('hd', `<h2>${esc(m.x)}</h2>`); }
    else if (kind === 'gap') { if (pv && pv.kind !== 'hd') put('gap', ''); }
    else if (kind === 'card' || kind === 'note') put(kind, `<p>${inline(m.x)}</p>`);
    else if (kind === 'stat') put('stat', `<b>${esc(m.a[0])}</b> ${esc(m.a[1])} ${esc(m.a[2])} → <b>${esc(m.a[3])}</b>`);
    else if (kind === 'roll') put('roll', `<span class="nm"><span>${esc(c ? nameOf(c) : '')}</span><span class="sn">${esc(c ? short(nameOf(c)) : '')}</span></span><div class="rs">${m.d.map(r => rollHtml(r, pv?.kind === 'note' && r.l && pv.x === r.l + ' 판정')).join('')}</div>`);
    else if (nar) put('nar', `${chip}<p>${inline(m.x)}</p>`);
    else {
      const nm = nameOf(c), t = txt(m.x).trim(), w = m.k === 'whis' ? ' whis' : '';
      if (d === 'a') put('say' + w, `${!same ? `<i class="who">${esc(short(nm))}</i>` : ''}${chip}${quoted(m.x)}`);
      else put(`say${c.r === 'me' ? ' me' : ''}${only(t) ? ' th' : ''}${w}`, `${!same ? `<span class="av">${safeImg(c.img) ? '' : esc(short(nm))}</span><span class="nm"><span title="${esc(nm)}">${esc(nm)}</span><span class="sn">${esc(short(nm))}</span></span>` : ''}${chip}<p>${inline(m.x, 1)}</p>`);
    }
    pv = { kind, s: m.s, t: m.t, x: kind === 'note' ? txt(m.x).trim() : '' };
  }
  return out;
}
export const speakerCss = () => S.cur.m.chars.map((c, i) => { const k = speakerColors(hexOf(c.c) || '#555555'), im = safeImg(c.img); return `.s${i}{--c:${k.c};--a:${k.a};--h:${hexOf(c.c) || '#999999'}}${im ? `.s${i} .av{background-image:url("${im}")}` : ''}`; }).join('');
const chapters = () => S.cur.b.msgs.map((m, i) => [m, i]).filter(([m, i]) => m.k === 'hd' && !(i === 0 && m.x === S.cur.m.title));
const chapterOf = i => { let h = ''; for (const [m, k] of chapters()) if (k <= i) h = m.x; return h; };

function remember(i) {
  const { m, b } = S.cur; S.cur.at = i; if (m.sample) return;
  let q = '';
  for (let k = i; k < Math.min(i + 12, b.msgs.length) && !q; k++) { const x = b.msgs[k]; if (x.k === 'say' && m.chars[x.s]?.r !== 'nar') { const t = txt(x.x).replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim(); if (t.replace(/[^\p{L}\p{N}]/gu, '').length > 7) q = t.length > 40 ? t.slice(0, 40).replace(/\s\S*$/, '') + '…' : t; } }
  ls.set('pos:' + m.id, { i, n: b.msgs.length, q, h: chapterOf(i) });
}

/* ── a: 쪽 넘기기 ─────────────────────────── */
let bk = null, measuring = 0;
function sections() { // 장이 바뀔 때마다 새 쪽에서 시작. 장이 너무 길면 400줄마다 나눈다.
  const n = S.cur.b.msgs.length, s = [0]; for (const [, i] of chapters()) if (i > s[s.length - 1]) s.push(i);
  const o = []; s.forEach((a, k) => { const z = s[k + 1] ?? n; for (let i = a; i < z; i += 400) o.push([i, Math.min(i + 400, z)]); });
  return o;
}
const secHtml = k => { const [a, z] = bk.sec[k], r = rows(a, z, 'a'); return (k === 0 && bk.two ? `<div class="front">${cover(S.cur.m)}</div>` : '') + r.join(''); };
const pagesOf = flow => Math.max(1, Math.round((flow.scrollWidth + bk.M * 2) / bk.PW));
function setupBook() {
  const W = innerWidth - (S.panel && innerWidth >= 1100 ? 360 : 0), H = innerHeight, bar = $('bar').offsetHeight, foot = 46, two = W >= 900 && W > H * 1.05;
  const h = Math.max(320, H - bar - foot - (W >= 620 ? 14 : 0)), PW = two ? Math.min((W - 130) / 2, h * .72, 620) : W >= 620 ? Math.min(W - 110, h * .78) : W;
  const M = Math.round(two ? PW * .115 : W >= 620 ? 64 : 30);
  bk = { sec: sections(), two, PW: Math.floor(PW), M, h: Math.floor(h), k: 0, p: 0, n: 1, counts: [] };
  $('log').innerHTML = `<div class="book${two ? ' two' : ''}" style="--pw:${bk.PW}px;--ph:${bk.h}px;--pm:${M}px"><div class="view"><div class="flow"></div></div><div class="run"><span>${esc(S.cur.m.title)}</span><span id="rh"></span></div><div class="pgn"><span id="pl"></span><span id="pr2"></span></div><button class="turn pre" data-turn="-1" aria-label="앞 쪽"></button><button class="turn nxt" data-turn="1" aria-label="다음 쪽"></button></div><div class="scrub"><input type="range" id="pgr" min="1" max="1" value="1" aria-label="쪽 옮기기" disabled></div>`;
  measure();
}
function measure() { // 안 보이는 곳에서 장마다 쪽수를 세어 전체 쪽 번호를 만든다
  const id = ++measuring, B = bk, box = document.createElement('div');
  box.className = 'book meas'; box.style.cssText = `--pw:${B.PW}px;--ph:${B.h}px;--pm:${B.M}px`; box.innerHTML = '<div class="view"><div class="flow"></div></div>'; $('log').append(box);
  const flow = box.querySelector('.flow'); let k = 0;
  const step = () => { if (id !== measuring || bk !== B || !S.cur) return box.remove(); const t = performance.now(); while (k < B.sec.length && performance.now() - t < 24) { flow.innerHTML = secHtml(k); let c = pagesOf(flow); if (B.two && c % 2) c++; B.counts[k++] = c; } if (k < B.sec.length) setTimeout(step, 8); else { box.remove(); B.done = 1; label(); } };
  setTimeout(step, 120);
}
const flowEl = () => $('log').querySelector('.book:not(.meas) .flow');
function label() {
  if (!bk?.done) return;
  const before = bk.counts.slice(0, bk.k).reduce((a, b) => a + b, 0), g = before + bk.p + 1, all = bk.counts.reduce((a, b) => a + b, 0);
  $('pl').textContent = g; $('pr2').textContent = bk.two ? g + 1 : `${all}쪽 가운데`; if (!bk.two) { $('pl').textContent = `${g} / ${all}`; $('pr2').textContent = ''; }
  const r = $('pgr'); r.disabled = false; r.max = all; r.step = bk.two ? 2 : 1; r.value = g;
}
function place(anim) {
  const f = flowEl(); f.style.transition = anim ? '' : 'none'; f.style.transform = `translateX(${-bk.p * bk.PW}px)`; if (!anim) f.offsetWidth;
  const i = firstOnPage(); $('rh').textContent = chapterOf(i); $('act')?.remove();
  const last = bk.k === bk.sec.length - 1 && bk.p + (bk.two ? 2 : 1) >= bk.n; remember(last ? S.cur.b.msgs.length - 1 : i); S.cur.at = i;
  $('log').querySelector('.pre').disabled = !bk.k && !bk.p; $('log').querySelector('.nxt').disabled = last;
  label();
}
function showSec(k, p = 0) { bk.k = k; const f = flowEl(); f.style.transition = 'none'; f.style.transform = 'none'; f.innerHTML = secHtml(k); bk.n = pagesOf(f); if (p < 0) p = bk.two ? Math.floor((bk.n - 1) / 2) * 2 : bk.n - 1; bk.p = Math.min(p, bk.n - 1); if (bk.two) bk.p -= bk.p % 2; place(); }
const pageOfEl = e => { const f = flowEl(), r = e.getClientRects()[0], q = (e.querySelector('p,h2') || e).getClientRects()[0] || r; return Math.floor((q.left - f.getBoundingClientRect().left + bk.M / 2) / bk.PW); };
function firstOnPage() { for (const e of flowEl().querySelectorAll('.m')) if (pageOfEl(e) >= bk.p) return +e.dataset.i; return bk.sec[bk.k][1] - 1; }
export function turn(d) {
  if (!bk) return; const s = bk.two ? 2 : 1, p = bk.p + d * s;
  if (p >= 0 && p < bk.n) { bk.p = p; place(1); } else if (d > 0 && bk.k < bk.sec.length - 1) showSec(bk.k + 1); else if (d < 0 && bk.k > 0) showSec(bk.k - 1, -1);
}
export function gotoPage(g) { let k = 0, r = g - 1; while (k < bk.counts.length - 1 && r >= bk.counts[k]) r -= bk.counts[k++]; k === bk.k ? (bk.p = Math.min(bk.n - 1, bk.two ? r - r % 2 : r), place()) : showSec(k, r); }

/* ── b·c·d: 흘려 읽기 ─────────────────────── */
function flowHtml() { const r = rows(), o = []; for (let i = 0; i < r.length; i += 120) o.push(`<section class="ck">${r.slice(i, i + 120).join('')}</section>`); return o.join('') || '<p class="none">보이는 줄이 없어요. 숨긴 탭이나 인물을 다시 켜 주세요.</p>'; }
const topIndex = () => { const L = $('log').getBoundingClientRect(), x = L.left + L.width * .45, y0 = $('bar').offsetHeight + 14; for (let y = y0; y < y0 + 260; y += 18) { const e = document.elementsFromPoint(x, y).find(e => e.closest?.('#log .m')); if (e) return +e.closest('.m').dataset.i; } return -1; };
const elAt = i => { let b = null; for (const e of $('log').querySelectorAll('.book:not(.meas) .m, .ck .m')) { if (+e.dataset.i >= i) return e; b = e; } return b; };
const flash = e => e?.animate?.([{ background: '#ffd84a99' }, { background: '#ffd84a00' }], 1500);

export function jump(i, lit) {
  if (pref.read === 'a') {
    const k = Math.max(0, bk.sec.findIndex(([a, z]) => i >= a && i < z)); if (k !== bk.k || !flowEl().children.length) showSec(k);
    const e = elAt(i); if (e) { bk.p = Math.min(bk.n - 1, Math.max(0, pageOfEl(e))); if (bk.two) bk.p -= bk.p % 2; place(); if (lit) flash(e); } return;
  }
  const e = elAt(i); if (!e) return; let n = 0;
  const f = () => { e.scrollIntoView({ block: 'start' }); if (++n < 4) requestAnimationFrame(f); }; f(); if (lit) flash(e);
}
let wait;
export function onScroll() {
  if (!S.cur || pref.read === 'a' || wait) return;
  $('act')?.remove();
  wait = setTimeout(() => {
    wait = 0; if (!S.cur || pref.read === 'a') return;
    const n = S.cur.b.msgs.length, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 160, i = end ? n - 1 : topIndex(); if (i < 0) return;
    $('prog').style.width = i / Math.max(1, n - 1) * 100 + '%'; remember(i); toc(i);
  }, 220);
}
const toc = i => { let on = -1; for (const [, k] of chapters()) if (k <= i) on = k; document.querySelectorAll('#side [data-j]').forEach(b => b.setAttribute('aria-current', +b.dataset.j === on)); };

export function drawReader(keep = true) {
  const { m } = S.cur, d = pref.read, at = keep ? S.cur.at ?? 0 : 0;
  $('spk').textContent = speakerCss(); $('bt').textContent = m.title;
  const r = $('read'); r.className = d; r.style.setProperty('--fs', pref.fs + 'px'); measuring++; bk = null;
  const list = chapters().map(([x, i]) => `<button data-j="${i}">${esc(x.x)}</button>`).join('');
  const meta = [m.series && m.series + (m.no ? ` ${m.no}` : ''), m.rule, m.date.replace(/-/g, '.')].filter(Boolean).join(', ');
  $('side').innerHTML = d === 'c' ? `<img src="${esc(photo(m))}" alt=""><div><h1 style="--n:${Math.max(...m.title.split(/\s+/).map(w => w.length))}">${esc(m.title)}</h1><p>${esc(meta)}</p><nav aria-label="장">${list}</nav></div>`
    : d === 'd' ? `<h1>${esc(m.title)}</h1><nav aria-label="장">${list}</nav><p>${esc([castText(m, 4), meta].filter(Boolean).join('\n'))}</p>` : '';
  const se = m.series ? S.logs.filter(x => x.series === m.series).sort((a, b) => a.no - b.no || a.at - b.at) : [], i = se.indexOf(m);
  $('end').innerHTML = d === 'a' ? '' : [i > 0 && `<button class="btn" data-open="${esc(se[i - 1].id)}">이전: ${esc(se[i - 1].title)}</button>`, i >= 0 && se[i + 1] && `<button class="btn p" data-open="${esc(se[i + 1].id)}">다음: ${esc(se[i + 1].title)}</button>`, '<button class="btn" data-home>책장으로</button>'].filter(Boolean).join('');
  if (d === 'a') { setupBook(); const k = bk.sec.findIndex(([a, z]) => at >= a && at < z); at > 0 ? jump(at) : showSec(Math.max(0, k)); scrollTo(0, 0); }
  else { $('log').innerHTML = flowHtml(); toc(at); if (at > 0) jump(at); else scrollTo(0, 0); }
}
export async function openLog(m, at) {
  let b; try { b = await bodyOf(m); } catch { toast('이 책의 본문을 불러오지 못했어요.'); return false; }
  S.cur = { m, b, off: new Set(ls.get('off:' + m.id, [])), at: 0 };
  const p = posOf(m), go = at ?? (p && p.i > 3 && p.i < p.n - 2 ? p.i : 0); S.cur.at = go;
  if (!m.sample) ls.set('last', m.id);
  return { go, back: at === undefined && go > 0 };
}
export function toggleMark(i) {
  const M = S.cur.m, k = M.marks.findIndex(x => x.i === i);
  if (k >= 0) M.marks.splice(k, 1); else { const m = S.cur.b.msgs[i], t = txt(m.x) || (m.d ? m.d.map(r => [r.l, r.r].join(' ')).join(' ') : '') || '책갈피'; M.marks.push({ i, l: (m.s >= 0 ? nameOf(M.chars[m.s]) + ': ' : '') + t.replace(/\s+/g, ' ').slice(0, 40) }); }
  $('log').querySelectorAll(`[data-i="${i}"]`).forEach(e => e.classList.toggle('mk', k < 0)); save(M); toast(k < 0 ? '책갈피를 꽂았어요.' : '책갈피를 뺐어요.');
}
