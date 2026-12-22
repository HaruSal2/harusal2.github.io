// 책장 화면. 디자인 네 가지가 같은 목록을 서로 다른 모양으로 그린다.
import { $, esc, num, ls } from './util.js';
import { S, pref, bodyOf } from './store.js';
import { cover, photo, castText, nameOf, posOf, pct, readText, sample } from './books.js';
import { txt } from './parser.js';

const date = m => esc(m.date.replace(/-/g, '.'));
const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at;
const inOrder = (a, b) => a.no - b.no || a.at - b.at;
const more = m => m.sample ? '' : `<button class="more" data-edit="${esc(m.id)}" aria-label="${esc(m.title)} 책 정보">⋮</button>`;
const label = m => m.sample ? '견본' : readText(m);

function filtered() {
  const q = S.q.trim().toLowerCase();
  return S.logs.filter(m => (!S.tag || [m.series, m.rule, ...m.tags].includes(S.tag)) && (!q || [m.title, m.series, m.rule, m.memo, ...m.tags, ...m.chars.map(nameOf)].join(' ').toLowerCase().includes(q)));
}
// [[시리즈 이름, 책들], …] 두 권 이상인 시리즈가 먼저, 나머지는 한데 모아 마지막
function shelves(list) {
  const g = new Map(); const n = {}; for (const m of list) n[m.series] = (n[m.series] || 0) + 1;
  for (const m of list) { const k = n[m.series] > 1 ? m.series : ''; (g.get(k) || g.set(k, []).get(k)).push(m); }
  const s = [...g].filter(([n]) => n).map(([n, a]) => [n, a.sort(inOrder)]).sort((a, b) => Math.max(...b[1].map(m => m.at)) - Math.max(...a[1].map(m => m.at)));
  if (g.has('')) s.push([s.length ? '그 밖의 로그' : '', g.get('').sort(newest)]);
  return s;
}
const reading = list => { const m = list.find(m => m.id === ls.get('last', '')); return m && pct(m) < 99 ? m : null; };
const add = '<button class="add" data-add>로그 넣기</button>';
const firstLines = s => { const a = s.match(/[^.?!…]+[.?!…]+[”"’']?\s*/g) || [s]; let o = ''; for (const x of a) { if (o && (o + x).length > 84) break; o += x; } return o.slice(0, 120).trim(); };

const VIEW = {
  // 회지: 표지가 놓인 책장
  a(list) {
    const cell = m => { const p = pct(m); return `<div class="cell"><button class="open" data-open="${esc(m.id)}" aria-label="${esc(m.title)} 읽기">${cover(m)}${p > 0 && p < 99 ? '<i class="rib"></i>' : ''}</button><div class="cp"><b>${esc(m.title)}</b><span>${esc((m.series && m.series + (m.no ? ' ' + m.no : '')) || m.rule || castText(m, 2))}</span><span>${esc(label(m) || date(m))}</span>${more(m)}</div></div>`; };
    return shelves(list).map(([n, a]) => `<section>${n ? `<h2>${esc(n)}</h2>` : ''}<div class="grid">${a.map(cell).join('')}</div></section>`).join('');
  },
  // 메신저: 멈춘 자리의 대사 + 목록
  b(list, all) {
    const r = !S.q && !S.tag && reading(all), p = r && posOf(r);
    const row = m => `<div class="row"><button class="open" data-open="${esc(m.id)}"><img src="${esc(photo(m))}" alt="" loading="lazy"><span class="tt"><b>${esc(m.title)}</b><span>${esc(castText(m))}</span></span><em>${esc(label(m))}</em></button>${more(m)}</div>`;
    return (r ? `<div class="hero"><p class="q">${p.q ? `“${esc(p.q)}”` : esc(r.title)}</p><div><button class="btn p" data-open="${esc(r.id)}">이어 읽기</button><span>${esc(r.title)}, ${pct(r)}%까지 읽었어요</span></div></div>` : '')
      + shelves(list).map(([n, a]) => `<section><h2>${esc(n || '모든 로그')}</h2>${a.map(row).join('')}</section>`).join('');
  },
  // 극장: 커다란 그림 한 장 + 세션 카드
  c(list, all) {
    const top = !S.q && !S.tag && (reading(all) || [...list].sort(newest)[0]), p = top && pct(top);
    const card = m => `<div class="card2"><button class="open" data-open="${esc(m.id)}"><span class="im" style="--p:${pct(m)}%"><img src="${esc(photo(m))}" alt="" loading="lazy"><b>${esc(m.title)}</b></span></button><div class="cp"><span>${esc([castText(m, 2), label(m)].filter(Boolean).join(', '))}</span>${more(m)}</div></div>`;
    return (top ? `<div class="hero"><img src="${esc(photo(top))}" alt=""><div><h2 style="--n:${Math.max(...top.title.split(/\s+/).map(w => w.length), Math.min(9, top.title.length))}">${esc(top.title)}</h2><p>${esc(top.memo || firstLines(top.ex))}</p><button class="btn p" data-open="${esc(top.id)}">${p > 0 && p < 99 ? `${esc(posOf(top).h || p + '%')}부터 이어 읽기` : '읽기'}</button></div></div>` : '')
      + shelves(list).map(([n, a]) => `<section><h3>${esc(n || '모든 로그')}</h3><div class="cards${n && n !== '그 밖의 로그' ? ' line' : ''}">${a.map(card).join('')}</div></section>`).join('');
  },
  // 대본: 제목이 줄지어 선 목록
  d(list) {
    const row = m => { const p = pct(m); return `<div class="row"><button class="open" data-open="${esc(m.id)}"><span class="dt">${m.sample ? '견본' : date(m)}</span><b><mark class="${p > 0 && p < 99 ? 'on' : ''}">${esc(m.title)}</mark></b><span class="ct">${esc(castText(m))}</span><span class="ru">${esc(m.rule)}</span><em>${m.sample ? '' : esc(readText(m) || '안 읽음')}</em></button>${more(m)}</div>`; };
    return shelves(list).map(([n, a]) => `<section>${n ? `<h2>${esc(n)}</h2>` : ''}<div class="tb">${a.map(row).join('')}</div></section>`).join('');
  },
};

export function drawLibrary() {
  const all = S.logs, list = filtered(), d = pref.lib;
  $('count').textContent = all.length ? `${num(all.length)}권, ${num(all.reduce((s, m) => s + m.count, 0))}줄` : '';
  $('backup').hidden = !all.length;
  const tags = [...new Set(all.flatMap(m => [m.series, m.rule, ...m.tags]).filter(Boolean))];
  if (S.tag && !tags.includes(S.tag)) S.tag = '';
  $('chips').hidden = tags.length < 2;
  $('chips').innerHTML = ['', ...tags].map(t => `<button data-tag="${esc(t)}" aria-pressed="${t === S.tag}">${esc(t || '전체')}</button>`).join('');
  $('shelves').className = 'sh ' + d;
  $('shelves').innerHTML = !all.length
    ? VIEW[d]([sample], []) + `<div class="empty"><p>코코포리아나 Roll20에서 받은 로그 HTML을 넣으면 여기에 모여요. 이 창에 끌어다 놓아도 돼요.</p>${add}</div>`
    : list.length ? VIEW[d](list, all) : '<div class="empty"><p>찾는 책이 없어요. 본문에 있는 말이라면 ‘본문에서 찾기’를 눌러 보세요.</p></div>';
}

export const highlight = (s, q) => {
  const i = s.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(s.slice(0, 80));
  const a = Math.max(0, i - 26);
  return (a ? '…' : '') + esc(s.slice(a, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length, i + q.length + 60));
};
// 책장 전체 본문에서 찾기
export async function deepSearch() {
  const q = S.q.trim(), box = $('found'); if (q.length < 2) { box.hidden = false; box.innerHTML = '<p>두 글자 이상 적어 주세요.</p>'; return; }
  box.hidden = false; box.innerHTML = '<p>본문을 넘겨 보는 중이에요</p>'; let out = '';
  for (const m of S.logs.length ? S.logs : [sample]) {
    let b; try { b = await bodyOf(m); } catch { continue; }
    const h = []; b.msgs.forEach((x, i) => { if (txt(x.x).toLowerCase().includes(q.toLowerCase())) h.push(i); });
    if (h.length) out += `<h3>${esc(m.title)} <small>${num(h.length)}곳</small></h3>` + h.slice(0, 8).map(i => `<button class="hit" data-open="${esc(m.id)}" data-at="${i}">${b.msgs[i].s >= 0 ? `<b>${esc(nameOf(m.chars[b.msgs[i].s]))}</b>` : ''}${highlight(txt(b.msgs[i].x), q)}</button>`).join('') + (h.length > 8 ? `<p>나머지 ${num(h.length - 8)}곳은 책을 열고 ‘찾기’에서 볼 수 있어요.</p>` : '');
  }
  if (S.q.trim() === q) box.innerHTML = out || `<p>‘${esc(q)}’가 나오는 로그가 없어요.</p>`;
}
