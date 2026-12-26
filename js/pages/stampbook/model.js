// 데이터에서 화면에 쓸 값 만들기: 반별 연수지·장소 목록, 방문 수, 행사 상태, 지도 링크
import {JA,t} from '../../core/i18n.js?v=3cd7ce14';
import {CLS} from '../../data/classes.js?v=3cd7ce14';
import {CAT as CAT0,EVENTS as EV0} from '../../data/events.js?v=3cd7ce14';
import * as EJ from '../../data/events.ja.js?v=3cd7ce14';
import {KO_NAME} from '../../data/names.js?v=3cd7ce14';
import {ABROAD,DAYS as DAYS0,GONE,KIND as KIND0,MQ,RAW} from '../../data/trips.js?v=3cd7ce14';
import * as TJ from '../../data/trips.ja.js?v=3cd7ce14';
import {SPCLS,st} from './state.js?v=3cd7ce14';

/* 일본어 화면이면 데이터 글을 일본어판(trips.ja.js·events.ja.js)으로 바꿔서 내보낸다. 다른 모듈은 여기 것을 쓴다 */
export const KIND=JA?TJ.KIND:KIND0;
export const CAT=JA?EJ.CAT:CAT0;
export const DAYS=JA?Object.fromEntries(Object.entries(DAYS0).map(([k,v])=>[k,v.map(([l,ids],i)=>[(TJ.DAYS[k]||[])[i]||l,ids])])):DAYS0;
/* 행사: 일본어 화면은 공식 일본어 이름(title)만 쓰고, 장소·메모는 일본어판 */
const EVENTS=JA?EV0.map(e=>{const j=EJ.E[e.id];return j?{...e,venue:j[0]||e.venue||'',note:j[1]}:e}):EV0;
const EVK=new Map(EV0.map(e=>[e.id,e]));   // 한국어 원본 (관리자가 고친 칸인지 보려고)

export const ALLM=CLS.flatMap(c=>c.members.map(m=>[m,c.id]));
/* 장소의 ko 는 화면에 크게 쓰는 이름 (일본어 화면에선 일본어 이름), jp 는 원래 일본어 이름(지도 검색에도 씀) */
export const TRIPS=RAW.map(r=>({...r,...(JA?TJ.T[r.id]:null),mq:MQ[r.id]||'',places:r.places.map(([id,ko,jp,area,ep,note,f])=>{
  const pj=JA&&TJ.P[id];
  return {id,ko:JA?(TJ.N[id]||jp||ko):ko,jp,area:pj?pj[0]:area,ep:JA?TJ.epJa(ep):ep,note:pj?pj[1]:note,guess:f==='s',trip:r.id,gone:(JA?TJ.GONE:GONE)[id]||''};
})}));
/* 장소 메모·화수에 멤버 이름(일본어, 또는 한국어 화면이면 한국어 위키 표기)이 통째로 들어 있으면 그 멤버의 장소 */
export const whoOf=p=>{const s=(p.note||'')+(p.ep||'');return ALLM.filter(([m])=>s.includes(m)||(KO_NAME[m]&&s.includes(KO_NAME[m]))).map(([m])=>m)};
export const normQ=v=>String(v||'').toLowerCase().normalize('NFKC').replace(/\s+/g,'');
export const spotOk=([id,x])=>/^[\w-]+$/.test(id)&&x&&x.ok===true&&SPCLS.includes(x.cls)&&typeof x.name==='string'&&x.name;
export const spotOf=([id,x])=>({id:'s_'+id,ko:String(x.name).slice(0,60),jp:'',area:String(x.area||'').slice(0,100),ep:String(x.src||'').slice(0,80),note:String(x.note||'').slice(0,300),cls:x.cls,spot:true,lat:Number(x.lat),lon:Number(x.lon),by:String(x.nick||'').slice(0,20)});
export const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
/* 목록에서 빼기(st.hide): 빼면 목록과 모든 개수(전체·반별·카드 이미지)에서 빠진다. 방문 기록은 지우지 않아서 다시 켜면 그대로 보인다 */
export const shownTrip=t=>!(st.hide.abroad&&ABROAD.has(t.id));
export const shownPlace=p=>!(st.hide.gone&&p.gone);
/* 뺀 것을 한 줄로 ('JPN 외 연수지·지금 못 가는 곳 제외'). 안 뺐으면 ''. 순례 카드 이미지·공유 문구에 기준으로 적는다 */
export const hideLabel=()=>{const h=[st.hide.abroad&&t('JPN 외 연수지','JPN外の研修地'),st.hide.gone&&t('지금 못 가는 곳','今は行けない場所')].filter(Boolean);return h.length?t(h.join('·')+' 제외',h.join('・')+'を除く'):''};
export const tripsOf=cid=>{
  const all=TRIPS.filter(t=>t.cls.includes(cid));
  const ts=all.filter(shownTrip).map(t=>({...t,places:t.places.filter(shownPlace).concat(st.S.custom.filter(p=>p.cls===cid&&p.trip===t.id).map(p=>({...p,mine:true})))}));
  const loose=st.S.custom.filter(p=>p.cls===cid&&!all.some(t=>t.id===p.trip)).map(p=>({...p,mine:true}));   // 뺀 연수지에 붙인 장소는 같이 빠진다
  if(loose.length)ts.push({id:'mine-'+cid,cls:[cid],kind:'mine',dest:t('내가 추가한 장소','自分で追加した場所'),title:'',date:'',mq:'',places:loose});
  const sp=st.SPOTS.filter(p=>p.cls===cid).map(p=>({...p,trip:'spot-'+cid}));
  if(sp.length)ts.push({id:'spot-'+cid,cls:[cid],kind:'spot',dest:t('제보로 추가된 장소','投稿から追加された場所'),title:'',date:'',mq:'',info:t('연수지 제보함에서 관리자가 승인한 장소예요.','研修地の投稿箱から、管理者が承認した場所です。'),places:sp});
  return ts;
};
/* 한 목록(ts)에 이름·종류가 같은 메인 스토리 연수지가 또 있으면 장 번호를 붙인다 ('고베 (5장)'). 목록·고르는 칸처럼 이름만 보고 골라야 하는 곳에서 쓴다 */
export const destIn=(x,ts)=>{const n=/Chapter (\d+)/.exec(x.date||'');return n&&ts.some(o=>o.id!==x.id&&o.dest===x.dest&&o.kind===x.kind)?x.dest+t(` (${n[1]}장)`,`（${n[1]}章）`):x.dest};
export const uniq=ps=>[...new Map(ps.map(p=>[p.id,p])).values()];
export const allPlaces=cid=>uniq(tripsOf(cid).flatMap(t=>t.places));
export const every=()=>uniq(CLS.flatMap(c=>allPlaces(c.id)).concat(TRIPS.filter(t=>!t.cls.length&&shownTrip(t)).flatMap(t=>t.places.filter(shownPlace))));
export const cnt=ps=>ps.filter(p=>st.S.visits[p.id]).length;
/* 반이 다른 둘이 간 페어 연수 장소는 두 반 목록에 다 들어 있다. 반 카드(+요코하마·기타)를 더한 수(sum)와 겹친 곳을 한 번만 센 전체(n)가 달라지는 까닭을 적으려고 센다 */
export const overlap=()=>{const seen=new Map();let sum=0;CLS.forEach(c=>{const ps=allPlaces(c.id);sum+=ps.length;ps.forEach(p=>seen.set(p.id,(seen.get(p.id)||0)+1))});
  return {shared:[...seen.values()].filter(v=>v>1).length,sum,n:every().length}};
/* 방문 기록을 최근 날짜부터: [[장소, 연수지], 방문 기록, 장소 id]. 방문 타임라인 화면과 타임라인 이미지가 같이 쓴다 */
export function visitRows(){
  const idx=new Map();TRIPS.forEach(r=>r.places.forEach(p=>idx.set(p.id,[p,r])));st.S.custom.forEach(p=>idx.set(p.id,[{...p,mine:true},TRIPS.find(r=>r.id===p.trip)||{dest:t('내가 추가','自分で追加'),cls:[p.cls],id:''}]));
  st.SPOTS.forEach(p=>idx.set(p.id,[p,{dest:t('제보로 추가된 장소','投稿から追加された場所'),cls:[p.cls],kind:'spot',id:''}]));
  return Object.entries(st.S.visits).map(([id,v])=>[idx.get(id),v,id]).filter(r=>r[0]).sort((a,b)=>(b[1].d||'').localeCompare(a[1].d||''));
}
export const mapQ=(p,t)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.spot?[p.ko,p.area].filter(Boolean).join(' '):p.mine?[p.ko,p.area].filter(Boolean).join(' '):[p.jp||p.ko,t&&t.mq].filter(Boolean).join(' '));
export const dirQ=(ps,t)=>{const q=ps.map(p=>[p.jp||p.ko,t.mq].filter(Boolean).join(' '));const last=q.pop();return 'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination='+encodeURIComponent(last)+(q.length?'&waypoints='+encodeURIComponent(q.join('|')):'')};
/* 관리자가 Firestore 에서 고친 행사(EXTRA)를 덮어쓴다. 일본어 화면에선 관리자가 안 바꾼 칸(한국어 원본 그대로인 칸)은 일본어판을 둔다 */
export const evList=()=>{const m=new Map(EVENTS.map(e=>[e.id,{...e}]));Object.entries(st.EXTRA).forEach(([k,v])=>{
  const o=EVK.get(k),x=JA&&o?Object.fromEntries(Object.entries(v).filter(([f,y])=>!(['venue','note'].includes(f)&&y===(o[f]||'')))):v;
  m.set(k,{...(m.get(k)||{}),...x,id:k,mine:!m.has(k)||m.get(k).mine})});
  return [...m.values()].filter(e=>!e.hidden&&e.title).sort((a,b)=>evKey(a).localeCompare(evKey(b)))};
/* 행사 날짜: 'YYYY-MM-DD', 날짜 미정이면 'YYYY-MM'(달만)·'YYYY'(해만)·''(전혀 모름). 달·해만 있으면 그 기간의 마지막 날로 보고 줄 세운다 */
const lastDay=d=>d.length===10?d:d.length===7?new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).toISOString().slice(0,10):d+'-12-31';
const addMonths=(d,n)=>{const x=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,+d.slice(8,10)));return x.toISOString().slice(0,10)};
const evKey=e=>e.start?lastDay(e.start):'9999';   // 날짜를 전혀 모르는 행사는 맨 뒤(최신순이면 맨 위)
export const evPartial=e=>!e.start||e.start.length<10;   // 시작 날짜가 아직 정해지지 않음
/* 예정: 시작 전 (날짜 미정이면 그 달·해가 끝날 때까지). 진행 중: 종료일까지, 종료일을 모르면 시작일로부터 두 달까지. 그 뒤는 종료 */
export const evState=e=>{const t=today(),s=e.start||'';if(!s||(s.length<10?t<=lastDay(s):t<s))return 'soon';
  return t<=(e.end?lastDay(e.end):addMonths(lastDay(s),2))?'now':'past'};
export const ST=JA?{now:'開催中',soon:'開催予定',past:'終了'}:{now:'진행 중',soon:'예정',past:'종료'};
export const fmt=d=>!d?'':d.length<10?d.split('-').join('.'):d.slice(0,4)+'.'+d.slice(5,7)+'.'+d.slice(8,10);
