// 옆 판(목차·찾기·인물·주사위·보기)과 창(넣기·책 정보·디자인 고르기)
import { $, esc, num, toast, safeImg, shrink } from './util.js';
import { S, pref, save, addBody, remove } from './store.js';
import { parseLog, Book, txt, hexOf } from './parser.js';
import { nameOf, short, makeMeta, INK, LAYOUT, cover, photo } from './books.js';
import { visible } from './reader.js';
import { highlight } from './library.js';

export const DESIGN = { a: '회지', b: '메신저', c: '극장', d: '대본' };
export const designPick = k => `<div class="dz" role="radiogroup" aria-label="${k === 'lib' ? '책장' : '읽는 화면'} 디자인">${Object.entries(DESIGN).map(([d, n]) => `<button type="button" role="radio" aria-checked="${pref[k] === d}" data-design="${k}:${d}"><img src="img/${k}-${d}.jpg" alt="" width="320" height="200"><span>${n}</span></button>`).join('')}</div>`;
export function openDesign() {
  const d = $('dlg'); d.innerHTML = `<form method="dialog"><h2>디자인</h2><h3>책장</h3>${designPick('lib')}<h3>읽는 화면</h3>${designPick('read')}<h3>바탕</h3>${seg('ground', GROUND)}<div class="go"><button class="btn p" data-x>닫기</button></div></form>`;
  if (!d.open) d.showModal();
}
const GROUND = [['auto', '기기 설정대로'], ['day', '낮'], ['night', '밤']];
const seg = (k, o) => `<div class="seg">${o.map(([v, t]) => `<button type="button" data-pf="${k}" data-v="${v}" aria-pressed="${String(pref[k]) === String(v)}">${t}</button>`).join('')}</div>`;

/* ── 옆 판 ── */
export function drawPanel() {
  const p = $('pn'), k = S.panel; p.hidden = !k; document.documentElement.dataset.panel = k ? 'on' : ''; document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pn === k)); if (!k) return;
  const M = S.cur.m, B = S.cur.b, who = m => m.s >= 0 ? `<b>${esc(nameOf(M.chars[m.s]))}</b>` : ''; let h = '<button class="x" data-pn="">닫기</button>';
  if (k === 'find') h += `<h2>찾기</h2><input class="fi" id="fq" type="search" placeholder="이 로그에서 찾기" aria-label="이 로그에서 찾기" value="${esc(S.cur.q || '')}"><div id="fr"></div>`;
  if (k === 'toc') {
    const hs = B.msgs.map((m, i) => [m, i]).filter(([m]) => m.k === 'hd');
    h += `<h2>목차</h2>${hs.map(([m, i]) => `<button class="hit" data-j="${i}">${esc(m.x)}</button>`).join('') || '<p>장 제목을 찾지 못했어요. 책갈피로 직접 표시할 수 있어요.</p>'}<h3>책갈피</h3>${[...M.marks].sort((a, b) => a.i - b.i).map(x => `<div class="mr"><button class="hit" data-j="${+x.i}">${esc(x.l)}</button><button class="t" data-um="${+x.i}" aria-label="책갈피 빼기: ${esc(x.l)}">빼기</button></div>`).join('') || '<p>대사를 누르면 책갈피를 꽂을 수 있어요.</p>'}`;
  }
  if (k === 'cast') h += `<h2>인물</h2><p>얼굴을 누르면 사진을 넣을 수 있어요. ‘내 캐릭터’는 메신저 디자인에서 오른쪽 말풍선이 돼요.</p>` + M.chars.map((c, i) => [c, i]).sort((a, b) => b[0].cnt - a[0].cnt).map(([c, i]) => `<div class="who2 s${i}"><button class="av" data-av="${i}" aria-label="${esc(nameOf(c))} 사진 넣기">${safeImg(c.img) ? '' : esc(short(nameOf(c)))}</button><input class="fi" id="cn${i}" data-f="a" data-i="${i}" value="${esc(nameOf(c))}" aria-label="표시할 이름"><div class="r"><select class="fi" id="cr${i}" data-f="r" data-i="${i}" aria-label="역할">${[['pc', '인물'], ['me', '내 캐릭터'], ['nar', '내레이션']].map(([v, t]) => `<option value="${v}"${c.r === v ? ' selected' : ''}>${t}</option>`).join('')}</select><input type="color" id="cc${i}" data-f="c" data-i="${i}" value="${hexOf(c.c) || '#555555'}" aria-label="색"></div><div class="r"><label><input type="checkbox" id="ch${i}" data-f="h" data-i="${i}"${c.h ? ' checked' : ''}>숨기기</label><span>${num(c.cnt)}줄</span></div></div>`).join('');
  if (k === 'dice') {
    const st = M.chars.map((c, i) => ({ c, i, n: 0, t: 0, s: 0, k: 0, x: 0, sum: 0, sn: 0 }));
    B.msgs.forEach(m => { if (m.k !== 'roll' || m.s < 0) return; const z = st[m.s]; m.d.forEach(r => { z.n++; if (!r.j) return; z.t++; if (r.j === 's' || r.j === 'c') z.s++; if (r.j === 'c') z.k++; if (r.j === 'x') z.x++; if (r.v !== null && r.tg) { z.sum += r.v; z.sn++; } }); });
    h += '<h2>주사위</h2>' + (st.filter(z => z.n).sort((a, b) => b.n - a.n).map(z => `<div class="dr s${z.i}"><p><b>${esc(nameOf(z.c))}</b> ${z.t ? `판정 ${z.t}번 중 ${z.s}번 성공` : `${z.n}번 굴림`}</p>${z.t ? `<div class="u" style="--p:${Math.round(z.s / z.t * 100)}%"></div><p class="sm">성공률 ${Math.round(z.s / z.t * 100)}%${z.sn ? `, 평균 눈 ${Math.round(z.sum / z.sn)}` : ''}${z.k ? `, 대성공 ${z.k}번` : ''}${z.x ? `, 대실패 ${z.x}번` : ''}</p>` : ''}</div>`).join('') || '<p>주사위를 굴린 기록이 없어요.</p>');
    const al = B.msgs.map((m, i) => [m, i]).filter(([m]) => m.k === 'roll');
    if (al.length) h += '<h3>굴린 순서</h3>' + al.map(([m, i]) => `<button class="hit" data-j="${i}">${who(m)}${m.d.map(r => esc([r.l || r.f, r.v, r.r].filter(z => z !== '' && z !== null).join(' '))).join(' / ')}</button>`).join('');
  }
  if (k === 'view') h += `<h2>보기</h2><h3>디자인</h3>${designPick('read')}<h3>바탕</h3>${seg('ground', GROUND)}<h3>글자 크기</h3><input type="range" id="rfs" min="14" max="24" value="${pref.fs}" aria-label="글자 크기"><h3>주사위</h3>${seg('dice', [[1, '보이기'], [0, '숨기기']])}${M.chans.length > 1 ? `<h3>채팅 탭</h3><div class="seg">${M.chans.map((c, i) => `<button type="button" data-ch="${i}" aria-pressed="${!S.cur.off.has(i)}">${esc(c)}</button>`).join('')}</div>` : ''}<h3>이 책</h3><div class="col">${M.sample ? '' : `<button class="btn" data-edit="${esc(M.id)}">책 정보와 표지 고치기</button>`}<button class="btn" id="exp">지금 디자인 그대로 HTML로 저장</button></div>`;
  p.innerHTML = h; if (k === 'find') find();
}
export function find() {
  const q = S.cur.q = $('fq').value.trim(), M = S.cur.m, h = []; if (!q) { $('fr').innerHTML = ''; return; }
  S.cur.b.msgs.forEach((m, i) => { if (visible(m) && txt(m.x).toLowerCase().includes(q.toLowerCase())) h.push(i); });
  $('fr').innerHTML = `<p>${num(h.length)}곳에서 찾았어요.</p>` + h.slice(0, 300).map(i => { const m = S.cur.b.msgs[i]; return `<button class="hit" data-j="${i}">${m.s >= 0 ? `<b>${esc(nameOf(M.chars[m.s]))}</b>` : ''}${highlight(txt(m.x), q)}</button>`; }).join('');
}

/* ── 넣기 ── */
async function readText(f) {
  const buf = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch {}
  const bad = s => (s.match(/\ufffd/g) || []).length;
  return ['euc-kr', 'shift_jis', 'utf-16le', 'utf-8'].map(e => new TextDecoder(e).decode(buf)).sort((a, b) => bad(a) - bad(b))[0];
}
const RULES = ['CoC 7판', 'CoC 6판', '인세인', '시노비가미', '마기카로기아', '더블크로스', 'D&D 5e', '피아스코', '던전월드'];
const lists = () => `<datalist id="ser">${[...new Set(S.logs.map(m => m.series).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('')}</datalist><datalist id="rul">${[...new Set([...RULES, ...S.logs.map(m => m.rule).filter(Boolean)])].map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
const tagsOf = s => [...new Set(s.split(/[,#，]/).map(t => t.trim()).filter(Boolean))];
function join(ps) {
  const b = new Book(ps[0].book.src); b.ava = {};
  ps.forEach((p, i) => {
    const q = p.book, sp = q.spk.map((n, j) => { const k = b.who(n); for (const c in q.col[j]) b.col[k][c] = (b.col[k][c] || 0) + q.col[j][c]; return k; }), ch = q.chans.map(c => b.chan(c));
    Object.assign(b.ava, q.ava); if (i && q.msgs[0]?.k !== 'hd') b.msgs.push({ t: ch[0] || 0, k: 'hd', x: p.title });
    for (const m of q.msgs) b.msgs.push({ ...m, t: ch[m.t], ...(m.s >= 0 ? { s: sp[m.s] } : {}) });
  });
  return { ...ps[0], book: b };
}
export async function take(files, done) {
  files = [...files].filter(f => /\.(html?|txt)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
  if (!files.length) return toast('HTML이나 TXT 로그 파일을 넣어 주세요.');
  toast('로그를 읽는 중이에요'); const all = [];
  for (const f of files) try { const r = parseLog(await readText(f), f.name); all.push(r.book.msgs.length ? r : { bad: f.name }); } catch { all.push({ bad: f.name }); }
  $('toast').hidden = true; const ok = all.filter(p => !p.bad), d = $('dlg');
  d.innerHTML = `<form><h2>책장에 꽂기</h2>${all.map(p => p.bad ? `<div class="pf"><b>${esc(p.bad)}</b><small>대사를 찾지 못했어요. 로그 HTML이 맞는지 확인해 주세요.</small></div>` : `<div class="pf"><label>제목<input class="fi" id="ti${ok.indexOf(p)}" value="${esc(p.title)}"></label><small>${esc(p.book.src)}, ${num(p.book.msgs.length)}줄, 인물 ${p.book.spk.length}명</small></div>`).join('')}
  ${ok.length > 1 ? '<label class="ck2"><input type="checkbox" id="join">순서대로 이어 붙여 한 권으로 만들기</label>' : ''}
  ${ok.length ? `<div class="two2"><label>시리즈<input class="fi" id="iser" list="ser" placeholder="같은 이름끼리 모여요"></label><label>룰<input class="fi" id="irul" list="rul"></label><label>플레이한 날<input class="fi" id="idat" type="date" value="${esc(ok[0].date)}"></label><label>태그<input class="fi" id="itag" placeholder="쉼표로 나누기"></label></div>` : ''}${lists()}<div class="go"><button type="button" class="btn" data-x>취소</button>${ok.length ? '<button class="btn p" id="igo">꽂기</button>' : ''}</div></form>`;
  if (!d.open) d.showModal();
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const go = $('igo'); if (!go || go.disabled) return; go.disabled = true; go.textContent = '꽂는 중';
    ok.forEach((p, i) => { p.title = $('ti' + i).value.trim() || p.title; });
    const list = $('join')?.checked ? [join(ok)] : ok, ser = $('iser').value.trim(), n0 = ser ? Math.max(0, ...S.logs.filter(m => m.series === ser).map(m => m.no)) : 0; let last;
    try {
      for (const [i, p] of list.entries()) {
        const m = makeMeta(p, { series: ser, no: ser ? n0 + i + 1 : 0, rule: $('irul').value.trim(), date: (list.length === 1 && $('idat').value) || p.date || $('idat').value, tags: tagsOf($('itag').value) });
        m.body = await addBody({ msgs: p.book.msgs }); await save(m, 1); S.logs.push(m); last = m;
      }
      d.close(); done(list.length === 1 ? last : null, list.length);
    } catch { go.disabled = false; go.textContent = '꽂기'; }
  };
}

/* ── 책 정보 ── */
let onPick; export const pick = f => { onPick = f; $('ifile').value = ''; $('ifile').click(); };
export const picked = f => onPick?.(f).catch(() => toast('이 그림은 넣지 못했어요. JPG나 PNG로 해 주세요.'));
export function editBook(m, done) {
  const d = $('dlg'), t = { ...m, cv: { ...m.cv } };
  d.innerHTML = `<form><h2>책 정보</h2><div class="ed"><div id="epv"></div><div class="col"><h3>표지 짜임</h3><div class="seg" id="ela"></div><h3>잉크</h3><div class="sw" id="ein"></div><h3>사진</h3><div class="sw ph" id="eph"></div><div class="seg"><button type="button" id="ecv"></button><button type="button" id="ecx">내 그림 빼기</button></div></div></div>
  <label>제목<input class="fi" id="eti" value="${esc(m.title)}"></label><div class="two2"><label>시리즈<input class="fi" id="ese" list="ser" value="${esc(m.series)}"></label><label>몇 번째 권<input class="fi" id="eno" type="number" min="0" value="${+m.no || 0}"></label><label>룰<input class="fi" id="eru" list="rul" value="${esc(m.rule)}"></label><label>플레이한 날<input class="fi" id="eda" type="date" value="${esc(m.date)}"></label></div><label>태그<input class="fi" id="eta" value="${esc(m.tags.join(', '))}" placeholder="쉼표로 나누기"></label><label>한 줄 소개<input class="fi" id="eme" value="${esc(m.memo)}"></label>${lists()}
  <div class="go"><button type="button" class="btn warn" id="del">책 버리기</button><button type="button" class="btn" data-x>취소</button><button class="btn p">저장</button></div></form>`;
  const show = () => {
    t.title = $('eti').value.trim() || m.title; const up = safeImg(t.cover);
    $('epv').innerHTML = cover(t);
    $('ela').innerHTML = LAYOUT.map((n, i) => (up && ![0, 3, 4].includes(i)) ? '' : `<button type="button" data-l="${i}" aria-pressed="${up && ![0, 3].includes(t.cv.l) ? i === 4 : t.cv.l === i}">${up && i === 4 ? '그림 그대로' : n}</button>`).join('');
    $('ein').innerHTML = INK.map(([k, f], i) => `<button type="button" data-p="${i}" aria-pressed="${t.cv.p === i}" aria-label="잉크 ${i + 1}" style="background:linear-gradient(135deg,${k} 50%,${f} 50%)"></button>`).join('');
    $('eph').hidden = !!up; $('eph').innerHTML = [1, 2, 3, 4, 5, 6].map(i => `<button type="button" data-ph="${i}" aria-pressed="${t.cv.ph === i}" aria-label="사진 ${i}" style="background-image:url(img/${i}.jpg)"></button>`).join('');
    $('ecv').textContent = up ? '내 그림 바꾸기' : '내 그림 넣기'; $('ecx').hidden = !up;
  }; show();
  d.querySelector('.ed').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = b.dataset; if (s.l) t.cv.l = +s.l; else if (s.p) t.cv.p = +s.p; else if (s.ph) t.cv.ph = +s.ph; else if (b.id === 'ecv') return pick(async f => { t.cover = await shrink(f, 1100); t.cv.l = 4; show(); }); else if (b.id === 'ecx') t.cover = ''; show(); };
  $('eti').oninput = show;
  $('del').onclick = async e => { if (!e.target.dataset.s) { e.target.dataset.s = 1; e.target.textContent = '정말 버리기 (되돌릴 수 없어요)'; return; } try { await remove(m); S.logs = S.logs.filter(x => x !== m); d.close(); toast('책을 버렸어요.'); done(true); } catch { toast('버리지 못했어요. 다시 눌러 주세요.'); } };
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    Object.assign(m, { title: t.title, series: $('ese').value.trim(), no: +$('eno').value || 0, rule: $('eru').value.trim(), date: $('eda').value, tags: tagsOf($('eta').value), memo: $('eme').value.trim(), cv: t.cv, cover: t.cover });
    try { await save(m, 1); d.close(); done(false); } catch {}
  };
  if (!d.open) d.showModal();
}
