// 오프라인 행사 데이터 점검 (설치할 것 없이 node 만으로)
//   node tests/check_events.mjs
// events.js(한국어·원본)와 events.ja.js(일본어판)가 짝이 맞는지, 날짜·분류·링크 모양이 맞는지 본다.
// 매일 행사를 자동으로 갱신하는 예약 작업도 고친 뒤 이걸 통과해야 올린다.
import {CAT, EVENTS} from '../js/data/events.js';
import {CAT as CAT_JA, E} from '../js/data/events.ja.js';
import {RAW} from '../js/data/trips.js';
import {KO_GIVEN, KO_NAME} from '../js/data/names.js';

const bad = [], HANGUL = /[가-힣]/, TRIPS = new Set(RAW.map(t => t.id));
const fail = (id, msg) => bad.push(`${id}: ${msg}`);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

const seen = new Set();
for (const e of EVENTS) {
  const id = e.id || '(id 없음)';
  if (!/^ev\d+$/.test(e.id || '')) fail(id, 'id 는 ev 뒤에 숫자 (예: ev51)');
  if (seen.has(e.id)) fail(id, 'id 가 겹침'); seen.add(e.id);
  if (!(e.cat in CAT)) fail(id, `분류 ${e.cat} 가 CAT(${Object.keys(CAT)}) 에 없음`);
  if (typeof e.title !== 'string' || !e.title.trim()) fail(id, 'title(공식 일본어 이름)이 비었음');
  else if (HANGUL.test(e.title)) fail(id, 'title 은 공식 일본어 그대로 (한글이 들어 있음)');
  if (typeof e.ko !== 'string' || !HANGUL.test(e.ko)) fail(id, 'ko(한국어 짧은 이름)가 없음');
  if (!isDate(e.start || '')) fail(id, `start 날짜 모양이 틀림: ${e.start}`);
  if (!isDate(e.end || '')) fail(id, `end 날짜 모양이 틀림: ${e.end}`);
  if (isDate(e.start || '') && isDate(e.end || '') && e.end < e.start) fail(id, `end(${e.end})가 start(${e.start})보다 빠름`);
  if (typeof e.venue !== 'string' || !e.venue.trim()) fail(id, 'venue(장소)가 비었음');
  /* 한국어 칸(ko·venue·note)의 캐릭터 이름은 한국어 위키 표기 (js/data/names.js). 「」『』【】 안 공식 제목은 일본어 그대로 둬도 된다 */
  for (const f of ['ko', 'venue', 'note']) {
    const v = String(e[f] || '').replace(/「[^」]*」|『[^』]*』|【[^】]*】/g, '');
    const jn = Object.keys(KO_NAME).find(n => v.includes(n)) || Object.keys(KO_GIVEN).find(n => v.includes(n));
    if (jn) fail(id, `${f} 에 일본어 이름 ${jn} → 한국어 칸엔 '${KO_NAME[jn] || KO_GIVEN[jn]}' (names.js)`);
  }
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
for (const id of Object.keys(E)) if (!seen.has(id)) fail(id, 'events.ja.js 에만 있음 (events.js 에 없음)');
for (const k of Object.keys(CAT)) if (!(k in CAT_JA)) fail(k, '분류 일본어 이름이 없음');

if (bad.length) { console.log('행사 데이터 문제 ' + bad.length + '개'); bad.forEach(x => console.log(' - ' + x)); process.exit(1); }
console.log(`행사 ${EVENTS.length}개 이상 없음`);
