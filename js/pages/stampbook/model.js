// 데이터에서 화면에 쓸 값 만들기: 반별 연수지·장소 목록, 방문 수, 행사 상태, 지도 링크
import {CLS} from '../../data/classes.js';
import {EVENTS} from '../../data/events.js';
import {MQ,RAW} from '../../data/trips.js';
import {SPCLS,st} from './state.js';

export const ALLM=CLS.flatMap(c=>c.members.map(m=>[m,c.id]));
export const TRIPS=RAW.map(t=>({...t,mq:MQ[t.id]||'',places:t.places.map(([id,ko,jp,area,ep,note,f])=>({id,ko,jp,area,ep,note,guess:f==='s',trip:t.id}))}));
export const whoOf=p=>ALLM.filter(([m])=>((p.note||'')+(p.ep||'')).includes(m)).map(([m])=>m);
export const normQ=v=>String(v||'').toLowerCase().normalize('NFKC').replace(/\s+/g,'');
export const spotOk=([id,x])=>/^[\w-]+$/.test(id)&&x&&x.ok===true&&SPCLS.includes(x.cls)&&typeof x.name==='string'&&x.name;
export const spotOf=([id,x])=>({id:'s_'+id,ko:String(x.name).slice(0,60),jp:'',area:String(x.area||'').slice(0,100),ep:String(x.src||'').slice(0,80),note:String(x.note||'').slice(0,300),cls:x.cls,spot:true,lat:Number(x.lat),lon:Number(x.lon),by:String(x.nick||'').slice(0,20)});
export const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
export const tripsOf=cid=>{
  const ts=TRIPS.filter(t=>t.cls.includes(cid)).map(t=>({...t,places:t.places.concat(st.S.custom.filter(p=>p.cls===cid&&p.trip===t.id).map(p=>({...p,mine:true})))}));
  const loose=st.S.custom.filter(p=>p.cls===cid&&!ts.some(t=>t.id===p.trip)).map(p=>({...p,mine:true}));
  if(loose.length)ts.push({id:'mine-'+cid,cls:[cid],kind:'mine',dest:'내가 추가한 장소',title:'',date:'',syn:'',mq:'',places:loose});
  const sp=st.SPOTS.filter(p=>p.cls===cid).map(p=>({...p,trip:'spot-'+cid}));
  if(sp.length)ts.push({id:'spot-'+cid,cls:[cid],kind:'spot',dest:'제보로 추가된 장소',title:'',date:'',syn:'',mq:'',info:'연수지 제보함에서 관리자가 승인한 장소예요.',places:sp});
  return ts;
};
export const uniq=ps=>[...new Map(ps.map(p=>[p.id,p])).values()];
export const allPlaces=cid=>uniq(tripsOf(cid).flatMap(t=>t.places));
export const every=()=>uniq(CLS.flatMap(c=>allPlaces(c.id)).concat(TRIPS.filter(t=>!t.cls.length).flatMap(t=>t.places)));
export const cnt=ps=>ps.filter(p=>st.S.visits[p.id]).length;
/* 방문 기록을 최근 날짜부터: [[장소, 연수지], 방문 기록, 장소 id]. 방문 타임라인 화면과 타임라인 이미지가 같이 쓴다 */
export function visitRows(){
  const idx=new Map();TRIPS.forEach(t=>t.places.forEach(p=>idx.set(p.id,[p,t])));st.S.custom.forEach(p=>idx.set(p.id,[{...p,mine:true},TRIPS.find(t=>t.id===p.trip)||{dest:'내가 추가',cls:[p.cls],id:''}]));
  st.SPOTS.forEach(p=>idx.set(p.id,[p,{dest:'제보로 추가된 장소',cls:[p.cls],kind:'spot',id:''}]));
  return Object.entries(st.S.visits).map(([id,v])=>[idx.get(id),v,id]).filter(r=>r[0]).sort((a,b)=>(b[1].d||'').localeCompare(a[1].d||''));
}
export const mapQ=(p,t)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.spot?[p.ko,p.area].filter(Boolean).join(' '):p.mine?[p.ko,p.area].filter(Boolean).join(' '):[p.jp||p.ko,t&&t.mq].filter(Boolean).join(' '));
export const dirQ=(ps,t)=>{const q=ps.map(p=>[p.jp||p.ko,t.mq].filter(Boolean).join(' '));const last=q.pop();return 'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination='+encodeURIComponent(last)+(q.length?'&waypoints='+encodeURIComponent(q.join('|')):'')};
export const evList=()=>{const m=new Map(EVENTS.map(e=>[e.id,{...e}]));Object.entries(st.EXTRA).forEach(([k,v])=>{m.set(k,{...(m.get(k)||{}),...v,id:k,mine:!m.has(k)||m.get(k).mine})});return [...m.values()].filter(e=>!e.hidden&&e.title).sort((a,b)=>(a.start||'').localeCompare(b.start||''))};
export const evState=e=>{const t=today(),end=e.end||e.start;return e.start>t?'soon':(!e.end&&e.start<=t)||end>=t?'now':'past'};
export const ST={now:'진행 중',soon:'예정',past:'종료'};
export const fmt=d=>d?d.slice(0,4)+'.'+d.slice(5,7)+'.'+d.slice(8,10):'';
