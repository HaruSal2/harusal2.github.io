// 시작점: 주소(#read-책번호)에 따라 책장과 읽는 화면을 오가고, 누르는 것들을 이어 준다.
import { $, esc, ls, toast, toData, shrink, safeImg } from './util.js';
import { S, pref, setPref, save, allMeta, addBody, bodyOf } from './store.js';
import { fixMeta, excerpt, sample, photo } from './books.js';
import { drawLibrary, deepSearch } from './library.js';
import { openLog, drawReader, jump, turn, gotoPage, onScroll, toggleMark, rows, speakerCss } from './reader.js';
import { drawPanel, find, take, editBook, openDesign, pick, picked } from './panels.js';
import { txt } from './parser.js';

/* ── 디자인 입히기 ── */
function dress() {
  const h = document.documentElement; h.dataset.d = S.cur ? pref.read : pref.lib; h.dataset.v = S.cur ? 'read' : 'lib'; h.dataset.g = pref.ground;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
}
function home() { S.cur = null; S.panel = ''; drawPanel(); $('read').hidden = true; $('lib').hidden = false; document.title = '로그 책장'; dress(); drawLibrary(); scrollTo(0, S.y || 0); }

/* ── 주소 ── */
let want; // 본문 찾기에서 넘어올 때의 줄 번호
const go = (id, at) => { want = at; if (location.hash === '#read-' + id) route(); else location.hash = 'read-' + id; };
async function route() {
  const id = location.hash.startsWith('#read-') ? location.hash.slice(6) : '';
  if (!id) return home();
  if (S.cur?.m.id === id) { if (want !== undefined) jump(want, 1); want = undefined; return; }
  const m = id === 'sample' ? sample : S.logs.find(x => x.id === id), at = want; want = undefined;
  if (!m) { location.replace('#'); return home(); }
  if (!S.cur) S.y = scrollY;
  const r = await openLog(m, at); if (!r) { location.replace('#'); return home(); }
  S.panel = ''; $('lib').hidden = true; $('read').hidden = false; dress(); drawPanel(); drawReader(); document.title = m.title + ' | 로그 책장';
  if (at !== undefined) jump(at, 1); if (r.back) toast('지난번에 읽던 곳이에요.');
}

/* ── 저장·백업 ── */
function download(name, data) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name.replace(/[\\/:*?"<>|]/g, ' ').trim(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
const inlineImg = async u => u.startsWith('img/') ? toData(await (await fetch(u)).blob()).catch(() => '') : u;
async function exportLog() {
  const m = S.cur.m, d = pref.read, css = (await Promise.all(['css/base.css', `css/${d}.css`].map(u => fetch(u).then(r => r.text())))).join('\n'), im = d === 'c' ? await inlineImg(photo(m)) : '';
  const side = d === 'c' ? `<div id="side"><img src="${esc(im)}" alt=""><div><h1 style="--n:${Math.max(...m.title.split(/\s+/).map(w => w.length))}">${esc(m.title)}</h1></div></div>` : d === 'd' ? `<div id="side"><h1>${esc(m.title)}</h1></div>` : '';
  const fonts = [...document.querySelectorAll('link[data-font]')].map(l => `<link rel="stylesheet" href="${esc(l.href)}">`).join('');
  download(m.title + '.html', `<!DOCTYPE html><html lang="ko" data-d="${d}" data-v="read" data-g="${pref.ground}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title>${fonts}<style>${css}${speakerCss()}</style></head><body><article id="read" class="${d}" style="--fs:${pref.fs}px">${side}<div id="log" class="flat">${rows().join('')}</div></article></body></html>`);
}
async function backup() {
  toast('백업 파일을 만드는 중이에요'); const o = []; for (const m of S.logs) try { o.push({ m, b: await bodyOf(m) }); } catch {}
  const n = new Date(), p = x => String(x).padStart(2, 0); download(`로그 책장 백업 ${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}.json`, JSON.stringify({ app: 'log-shelf', v: 1, logs: o }));
}
async function restore(f) {
  try {
    const j = JSON.parse(await f.text()); if (j.app !== 'log-shelf') throw 0; let n = 0; toast('백업을 불러오는 중이에요');
    for (const { m, b } of j.logs) {
      if (S.logs.some(x => x.id === m.id) || !Array.isArray(b?.msgs)) continue;
      const c = fixMeta(m); if (!m.ex) c.ex = excerpt(b); c.cover = safeImg(c.cover); for (const x of c.chars) x.img = safeImg(x.img);
      c.body = await addBody({ msgs: b.msgs }); await save(c, 1); S.logs.push(c); n++;
    }
    drawLibrary(); toast(n ? `${n}권을 되돌렸어요.` : '이미 모두 꽂혀 있어요.');
  } catch { toast('로그 책장의 백업 파일이 아니거나, 불러오다 멈췄어요.'); }
}
const taken = (m, n) => { S.tag = S.q = $('q').value = ''; m ? go(m.id) : (drawLibrary(), toast(`${n}권을 꽂았어요.`)); };

/* ── 누르기 ── */
const setDesign = (k, v) => {
  setPref(k, v); dress(); S.cur ? drawReader() : drawLibrary();
  document.querySelectorAll('[data-design]').forEach(b => { const [x, y] = b.dataset.design.split(':'); b.setAttribute('aria-checked', pref[x] === y); });
  document.querySelectorAll('[data-pf]').forEach(b => b.setAttribute('aria-pressed', String(pref[b.dataset.pf]) === b.dataset.v));
};
document.addEventListener('click', e => {
  const t = e.target, c = s => t.closest(s); let x;
  if (t === $('dlg') || c('[data-x]')) { e.preventDefault(); $('dlg').close(); return; }
  if ((x = c('[data-design]'))) { const [k, v] = x.dataset.design.split(':'); return setDesign(k, v); }
  if ((x = c('[data-pf]'))) return setDesign(x.dataset.pf, x.dataset.pf === 'dice' ? +x.dataset.v : x.dataset.v);
  if ((x = c('[data-edit]'))) { const m = S.logs.find(y => y.id === x.dataset.edit); return m && editBook(m, gone => { if (gone && S.cur) location.hash = ''; else S.cur ? (drawReader(), drawPanel()) : drawLibrary(); }); }
  if ((x = c('[data-open]'))) return go(x.dataset.open, x.dataset.at === undefined ? undefined : +x.dataset.at);
  if (c('[data-add]')) { $('file').value = ''; return $('file').click(); }
  if (c('#dsBtn')) return openDesign();
  if (c('#fdBtn')) { const o = $('sbox').hidden; $('sbox').hidden = !o; $('fdBtn').setAttribute('aria-expanded', o); if (o) $('q').focus(); else { S.q = $('q').value = ''; $('found').hidden = true; drawLibrary(); } return; }
  if (c('#deep')) return deepSearch();
  if ((x = c('[data-tag]'))) { S.tag = x.dataset.tag; return drawLibrary(); }
  if (c('#back') || c('[data-home]')) { location.hash = ''; return; }
  if (c('#backup')) return backup(); if (c('#restore')) { $('jfile').value = ''; return $('jfile').click(); } if (c('#exp')) return exportLog();
  if ((x = c('[data-pn]'))) { const was = !!S.panel; S.panel = S.panel === x.dataset.pn ? '' : x.dataset.pn; drawPanel(); if (was !== !!S.panel && pref.read === 'a' && innerWidth >= 1100) drawReader(); if (S.panel === 'find') $('fq').focus(); return; }
  if ((x = c('[data-ch]'))) { const i = +x.dataset.ch, o = S.cur.off; o.has(i) ? o.delete(i) : o.add(i); ls.set('off:' + S.cur.m.id, [...o]); x.setAttribute('aria-pressed', !o.has(i)); return drawReader(); }
  if ((x = c('[data-j]'))) { jump(+x.dataset.j, 1); if (S.panel && innerWidth < 1100) { S.panel = ''; drawPanel(); } return; }
  if ((x = c('[data-um]'))) { toggleMark(+x.dataset.um); return drawPanel(); }
  if ((x = c('[data-turn]'))) return turn(+x.dataset.turn);
  if ((x = c('[data-av]'))) { const i = +x.dataset.av; return pick(async f => { S.cur.m.chars[i].img = await shrink(f, 160, 160); save(S.cur.m); drawReader(); drawPanel(); }); }
  if ((x = c('#act button'))) { const i = +$('act').dataset.i; if (x.dataset.a === 'm') { toggleMark(i); if (S.panel === 'toc') drawPanel(); } else navigator.clipboard?.writeText(txt(S.cur.b.msgs[i].x)).then(() => toast('대사를 복사했어요.'), () => toast('복사하지 못했어요.')); return $('act').remove(); }
  const old = $('act')?.dataset.i; $('act')?.remove();
  if (S.cur && !swiped && (x = c('#log .m')) && x.dataset.i !== old && !c('a') && !String(getSelection())) {
    if (pref.read === 'a' && innerWidth < 620) { const s = e.clientX / innerWidth; if (s < .24 || s > .76) return turn(s < .5 ? -1 : 1); }
    const on = S.cur.m.marks.some(k => k.i === +x.dataset.i), a = document.createElement('div'); a.id = 'act'; a.dataset.i = x.dataset.i; a.innerHTML = `<button data-a="m">${on ? '책갈피 빼기' : '책갈피'}</button><button data-a="c">복사</button>`;
    a.style.cssText = `left:${Math.max(8, Math.min(innerWidth - 190, e.clientX - 80))}px;top:${Math.max(60, e.clientY - 62)}px`; $('read').append(a);
  } else if (S.cur && !swiped && pref.read === 'a' && innerWidth < 620 && c('.book')) turn(e.clientX < innerWidth / 2 ? -1 : 1);
});
/* 밀어서 쪽 넘기기 */
let sx = 0, sy = 0, swiped = false;
$('log').addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; swiped = false; }, { passive: true });
$('log').addEventListener('touchend', e => { if (pref.read !== 'a' || t0(e)) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; setTimeout(() => { swiped = false; }, 350); turn(dx < 0 ? 1 : -1); } }, { passive: true });
const t0 = e => !!e.target.closest('input') || !!String(getSelection());
let wheel = 0;
$('log').addEventListener('wheel', e => { if (pref.read !== 'a' || e.ctrlKey) return; const n = Date.now(), d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (n - wheel < 420 || Math.abs(d) < 12) return; wheel = n; turn(d > 0 ? 1 : -1); }, { passive: true });

document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { S.q = t.value; $('found').hidden = true; drawLibrary(); } else if (t.id === 'fq') find(); else if (t.id === 'pgr') gotoPage(+t.value); else if (t.id === 'rfs') { setPref('fs', +t.value); $('read').style.setProperty('--fs', t.value + 'px'); } });
document.addEventListener('change', e => {
  const t = e.target, f = t.dataset.f; if (t.id === 'rfs') return drawReader(); if (!f) return;
  const c = S.cur.m.chars[+t.dataset.i]; c[f] = f === 'h' ? +t.checked : f === 'a' ? (t.value.trim() === c.n ? '' : t.value.trim()) : t.value; save(S.cur.m); drawReader();
});
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') deepSearch(); });
$('file').onchange = e => take(e.target.files, taken); $('jfile').onchange = e => e.target.files[0] && restore(e.target.files[0]); $('ifile').onchange = e => e.target.files[0] && picked(e.target.files[0]);
addEventListener('keydown', e => {
  if ($('dlg').open || !S.cur) return;
  if (e.key === 'Escape' && S.panel) { S.panel = ''; drawPanel(); if (pref.read === 'a') drawReader(); return; }
  if (pref.read !== 'a' || e.target.closest('input,select,textarea,#pn')) return;
  if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.target.closest('button'))) { e.preventDefault(); turn(1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); }
});
/* 끌어다 놓기 */
let deep = 0; const files = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (files(e)) { deep++; document.body.classList.add('drop'); } }); addEventListener('dragleave', e => { if (files(e) && --deep <= 0) { deep = 0; document.body.classList.remove('drop'); } });
addEventListener('dragover', e => files(e) && e.preventDefault());
addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); deep = 0; document.body.classList.remove('drop'); const f = [...e.dataTransfer.files]; f.length === 1 && /\.json$/i.test(f[0].name) ? restore(f[0]) : take(f, taken); });

addEventListener('scroll', onScroll, { passive: true }); addEventListener('hashchange', route);
let rs, w0 = innerWidth, h0 = innerHeight;
const again = () => { clearTimeout(rs); rs = setTimeout(() => { if (S.cur && pref.read === 'a' && !document.activeElement?.closest('#pn input')) drawReader(); }, 180); };
addEventListener('resize', () => { const big = innerWidth !== w0 || Math.abs(innerHeight - h0) > 120; w0 = innerWidth; if (big) { h0 = innerHeight; again(); } });
document.fonts?.addEventListener?.('loadingdone', again);

if (/^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent)) $('safari').hidden = false;
S.logs = (await allMeta().catch(() => [])).map(fixMeta); dress(); drawLibrary(); route();
