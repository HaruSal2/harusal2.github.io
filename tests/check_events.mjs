// 오프라인 행사 데이터 점검 (설치할 것 없이 node 만으로)
//   node tests/check_events.mjs
// events.js(한국어·원본)와 events.ja.js(일본어판)가 짝이 맞는지, 날짜·분류·링크 모양이 맞는지 본다.
// 매주 행사를 자동으로 갱신하는 예약 작업도 고친 뒤 이걸 통과해야 올린다.
import {CAT, EVENTS} from '../js/data/events.js';
import {CAT as CAT_JA, E} from '../js/data/events.ja.js';
import {RAW} from '../js/data/trips.js';
import {KO_CV, KO_GIVEN, KO_NAME} from '../js/data/names.js';

const bad = [], HANGUL = /[가-힣]/, TRIPS = new Set(RAW.map(t => t.id));
/* 한국어 칸에 남은 일본어 (가나·한자). 「」『』【】 안 공식 제목과 #해시태그는 원문 그대로 둬도 된다 */
const JP = /[\u3040-\u30ff\u3400-\u9fff々ヶ]+/;
const bare = v => String(v || '').replace(/「[^」]*」|『[^』]*』|【[^】]*】/g, '').replace(/#\S+/g, '');
const jpLeft = v => { const m = bare(v).match(JP); if (!m) return '';
  const k = [KO_NAME, KO_GIVEN, KO_CV].map(t => Object.keys(t).find(n => bare(v).includes(n) && t[n])).find(Boolean);
  const ko = k && (KO_NAME[k] || KO_GIVEN[k] || KO_CV[k]);
  return ko ? `일본어 이름 ${k} → 한국어 칸엔 '${ko}' (names.js)` : `일본어 ${m[0]} 가 남아 있음 → 한국어로 (고유명사는 한국어 표기, 공식 제목이면 「」로 묶기)`; };
const fail = (id, msg) => bad.push(`${id}: ${msg}`);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
/* 날짜 미정: 'YYYY-MM'(달만) · 'YYYY'(해만) · ''(전혀 모름). 종료일을 모르면 end 는 '' (화면은 시작일로부터 두 달 뒤 종료로 봄) */
const isPart = s => /^\d{4}$/.test(s) || (/^\d{4}-\d{2}$/.test(s) && +s.slice(5) >= 1 && +s.slice(5) <= 12);
const okDay = s => s === '' || isDate(s) || isPart(s);

const seen = new Set();
for (const e of EVENTS) {
  const id = e.id || '(id 없음)';
  if (!/^ev\d+$/.test(e.id || '')) fail(id, 'id 는 ev 뒤에 숫자 (예: ev51)');
  if (seen.has(e.id)) fail(id, 'id 가 겹침'); seen.add(e.id);
  if (!(e.cat in CAT)) fail(id, `분류 ${e.cat} 가 CAT(${Object.keys(CAT)}) 에 없음`);
  if (typeof e.title !== 'string' || !e.title.trim()) fail(id, 'title(공식 일본어 이름)이 비었음');
  else if (HANGUL.test(e.title)) fail(id, 'title 은 공식 일본어 그대로 (한글이 들어 있음)');
  if (typeof e.ko !== 'string' || !HANGUL.test(e.ko)) fail(id, 'ko(한국어 짧은 이름)가 없음');
  if (typeof e.start !== 'string' || !okDay(e.start)) fail(id, `start 날짜 모양이 틀림 (YYYY-MM-DD, 미정이면 YYYY-MM·YYYY·''): ${e.start}`);
  if (typeof e.end !== 'string' || !okDay(e.end)) fail(id, `end 날짜 모양이 틀림 (YYYY-MM-DD, 모르면 ''): ${e.end}`);
  if (!e.start && e.end) fail(id, "start 가 미정('')이면 end 도 비워 둠");
  if (!isDate(e.start || '') && !(e.note || '').trim()) fail(id, '날짜 미정 행사는 note 에 언제쯤인지(예정 시기) 적기');
  if (isDate(e.start || '') && isDate(e.end || '') && e.end < e.start) fail(id, `end(${e.end})가 start(${e.start})보다 빠름`);
  if (typeof e.venue !== 'string' || !e.venue.trim()) fail(id, 'venue(장소)가 비었음');
  /* 한국어 칸(ko·venue·note)엔 일본어를 남기지 않는다. 캐릭터·성우 이름은 js/data/names.js 표기 */
  for (const f of ['ko', 'venue', 'note']) { const w = jpLeft(e[f]); if (w) fail(id, `${f} 에 ${w}`); }
  if (e.note != null && typeof e.note !== 'string') fail(id, 'note 는 글자');
  if (e.url != null && !/^https:\/\/[^\s'"<>]+$/.test(e.url)) fail(id, `url 은 https 주소: ${e.url}`);
  if (e.trips != null && (!Array.isArray(e.trips) || e.trips.some(t => !TRIPS.has(t)))) fail(id, `trips 에 없는 연수지 id: ${e.trips}`);
  const j = E[e.id];
  if (!Array.isArray(j) || j.length !== 2 || j.some(x => typeof x !== 'string')) fail(id, 'events.ja.js 의 E 에 [장소, 메모] 짝이 없음');
  else {
    if (!j[0].trim()) fail(id, '일본어 장소가 비었음');
    if (j.some(x => HANGUL.test(x))) fail(id, '일본어판에 한글이 들어 있음');
    if (!j[1].trim() && (e.note || '').trim()) fail(id, '한국어 메모는 있는데 일본어 메모가 비었음');
  }
}
/* 연수지 데이터(trips.js)의 한국어 칸도 같은 규칙 (pair 는 짝 맞추기용 일본어, title 은 공식 제목) */
for (const t of RAW) {
  for (const f of ['dest', 'date', 'info']) { const w = jpLeft(t[f]); if (w) fail(t.id, `${f} 에 ${w}`); }
  for (const [pid, ko, , area, , note] of t.places) for (const [f, v] of [['이름', ko], ['지역', area], ['메모', note]]) { const w = jpLeft(v); if (w) fail(pid, `${f} 에 ${w}`); }
}
for (const id of Object.keys(E)) if (!seen.has(id)) fail(id, 'events.ja.js 에만 있음 (events.js 에 없음)');
for (const k of Object.keys(CAT)) if (!(k in CAT_JA)) fail(k, '분류 일본어 이름이 없음');

if (bad.length) { console.log('행사 데이터 문제 ' + bad.length + '개'); bad.forEach(x => console.log(' - ' + x)); process.exit(1); }
console.log(`행사 ${EVENTS.length}개 · 연수지 ${RAW.length}개 이상 없음`);
