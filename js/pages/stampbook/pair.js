// 👥 페어 연수 타임라인 — 데이터 쪽 (화면은 pairview.js)
// 같이 여행 간 사람들이 코드 하나로 같은 방에 모여 장소마다 도장을 같이 찍는다. 방은 각자 Google 계정에 묶인다.
//
// Firestore (보안 규칙은 firestore.rules 의 rooms 부분과 짝):
//   rooms/{코드}               {name, owner, members:[uid…최대 6], nicks:{uid:닉네임}, start, end('YYYY-MM-DD' 또는 ''), locked, at}
//   rooms/{코드}/items/{장소id} {ko, jp, area, dest, cls, d, by:[찍은 uid…], memos:{uid:한마디}, at}
// - 코드 = 방 문서 ID. 헷갈리는 0·O·1·I 를 뺀 32글자 중 8자리(약 1조 가지). 화면에는 XXXX-XXXX 로 보여 준다.
// - 내 방 목록은 members 에 내 uid 가 든 방을 그때그때 불러온다. 따로 복사본을 두지 않아서 방이 지워지면 목록에서도 사라진다.
// - 장소마다 문서 하나: 도장(by)은 같이 찍고, 한마디(memos)는 사람마다, 날짜(d)는 함께 쓴다.
//   장소 이름 등은 찍을 때 그대로 적어 둔다. 다른 멤버에게 없는 장소(내가 추가한 곳, 방에서 직접 적은 곳)도 보이게.
import {t} from '../../core/i18n.js?v=3cd7ce14';
import {KIND,TRIPS} from './model.js?v=3cd7ce14';
import {put,st} from './state.js?v=3cd7ce14';

export const MAXM=6,NAME_MAX=30,NICK_MAX=20,MEMO_MAX=200;
const ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CLSS=['asa','hiru','yu','yoru','hama'];
const DAY=/^\d{4}-\d{2}-\d{2}$/,PID=/^[A-Za-z0-9_-]{1,40}$/;

/* ---------- 코드 ---------- */
/* 32글자라 바이트의 아래 5비트를 그대로 쓰면 치우침이 없다 */
export function newCode(){const a=new Uint8Array(8);crypto.getRandomValues(a);return [...a].map(x=>ABC[x&31]).join('')}
export const normCode=v=>String(v||'').toUpperCase().replace(/[^0-9A-Z]/g,'');
export const codeOk=c=>/^[2-9A-HJ-NP-Z]{8}$/.test(c);
export const showCode=c=>c.slice(0,4)+'-'+c.slice(4);

/* ---------- 상태 ---------- */
/* rooms: 내 방 목록(null = 아직 못 불러옴), cur: 연 방 코드, room·items: 연 방 내용,
   err: 마지막 오류 코드, notice: 화면이 한 번 알려 줄 일('gone' = 방이 사라졌거나 내보내짐), mirror: 내 스탬프북에도 찍기 */
export const P={rooms:null,cur:'',room:null,items:[],err:'',notice:'',mirror:true};
const MK='18trip-pair-mirror',RK='18trip-pair-room',JK='18trip-pair-join';
try{P.mirror=localStorage.getItem(MK)!=='0'}catch(e){}
export function setMirror(v){P.mirror=!!v;try{localStorage.setItem(MK,v?'1':'0')}catch(e){}}
/* 새로고침해도 보던 방을 다시 열고(이 탭 안에서, 같은 계정일 때만), 초대 링크로 왔으면 로그인한 뒤 참가 창을 띄운다 */
const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k)||'';if(v)sessionStorage.setItem(k,v);else sessionStorage.removeItem(k)}catch(e){}return ''};
export const remembered=()=>{const [u,c]=ss(RK).split(':');return st.uid&&u===st.uid&&codeOk(c)?c:''};
export const setPendingJoin=c=>{if(codeOk(c))ss(JK,c)};
export const pendingJoin=()=>{const c=ss(JK);return codeOk(c)?c:''};
export const takePendingJoin=()=>{const c=pendingJoin();ss(JK,'');return c};

let changed=()=>{};
export const onPairChange=f=>{changed=f};
export const ecode=e=>(e&&e.code)||'error';

/* ---------- 받은 문서 다듬기 (모양이 틀려도 화면이 깨지지 않게) ---------- */
const ms=v=>v&&typeof v.toMillis==='function'?v.toMillis():typeof v==='number'?v:0;
const s=(v,n)=>String(v??'').slice(0,n);
const d8=v=>DAY.test(String(v||''))?String(v):'';
export function roomOf(id,x){
  if(!codeOk(id)||!x||typeof x!=='object')return null;
  const members=(Array.isArray(x.members)?x.members:[]).filter(u=>typeof u==='string'&&u).slice(0,MAXM);
  const nk=x.nicks&&typeof x.nicks==='object'?x.nicks:{};
  return {id,name:s(x.name,NAME_MAX)||t('이름 없는 방','名前のないルーム'),owner:s(x.owner,128),members,nicks:Object.fromEntries(members.map(u=>[u,s(nk[u],NICK_MAX)||t('주임','主任')])),
    start:d8(x.start),end:d8(x.end),locked:!!x.locked,at:ms(x.at)};
}
export function itemOf(id,x){
  if(!PID.test(id)||!x||typeof x!=='object')return null;
  const by=[...new Set((Array.isArray(x.by)?x.by:[]).filter(u=>typeof u==='string'&&u))].slice(0,20);
  const memos={};for(const [u,m] of Object.entries(x.memos&&typeof x.memos==='object'?x.memos:{}).slice(0,20))if(typeof m==='string'&&m.trim())memos[u]=m.slice(0,MEMO_MAX);
  return {id,ko:s(x.ko,60)||t('이름 없는 장소','名前のない場所'),jp:s(x.jp,60),area:s(x.area,100),dest:s(x.dest,60),cls:CLSS.includes(x.cls)?x.cls:'',d:d8(x.d),by,memos,at:ms(x.at)};
}
/* 타임라인 순서: 날짜 → 찍은 시각 → 이름. 날짜 없는 곳은 맨 뒤 */
export const pairRows=()=>P.items.slice().sort((a,b)=>(a.d?0:1)-(b.d?0:1)||a.d.localeCompare(b.d)||a.at-b.at||a.ko.localeCompare(b.ko,'ko'));
export const nickOf=(r,u)=>(r&&r.nicks[u])||t('나간 주임','退出した主任');

/* ---------- 찍을 수 있는 장소 ---------- */
const sub=(dest,kind)=>s((dest||'')+(kind&&KIND[kind]?' · '+KIND[kind]:''),60);
/* 공식 연수지·성지, 내가 추가한 장소, 승인된 제보 장소를 방에 적을 모양으로. 색(cls)은 방문 타임라인과 같은 기준 */
export function placeIndex(){
  const m=new Map();
  for(const t of TRIPS){const dest=sub(t.dest,t.kind),cls=(t.cls&&t.cls[0])||'hama';for(const p of t.places)if(!m.has(p.id))m.set(p.id,{id:p.id,ko:p.ko,jp:p.jp||'',area:p.area||'',dest,cls})}
  for(const p of st.S.custom){const t=TRIPS.find(x=>x.id===p.trip);m.set(p.id,{id:p.id,ko:p.ko,jp:'',area:p.area||'',dest:t?sub(t.dest,'mine'):KIND.mine,cls:CLSS.includes(p.cls)?p.cls:''})}
  for(const p of st.SPOTS)m.set(p.id,{id:p.id,ko:p.ko,jp:'',area:p.area||'',dest:KIND.spot,cls:p.cls});
  return [...m.values()].filter(p=>PID.test(p.id)&&p.ko);
}
/* 방에서 직접 적은 장소의 ID ('r' + 시각 + 임의 4글자) */
export const newPlaceId=()=>'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- Firestore ---------- */
const F=()=>st.FB,me=()=>st.uid;
const roomPath=c=>'rooms/'+c,itemPath=(c,id)=>'rooms/'+c+'/items/'+id;
const need=()=>{if(!F()||!F().has||!me())throw {code:'unauthenticated'}};
const needRoom=()=>{need();if(!P.cur||!P.room)throw {code:'no-room'}};   // 방이 닫힌 뒤(내보내짐·삭제) 남은 창에서 누른 경우

/* 내 방 목록. 시작일이 늦은 방부터, 기간이 없으면 만든 순서 */
export async function loadRooms(){
  const uid=me();
  if(!F()||!F().has||!uid){P.rooms=null;changed();return}
  try{
    const docs=await F().has('rooms','members',uid);if(uid!==me())return;
    P.rooms=docs.map(([id,x])=>roomOf(id,x)).filter(r=>r&&r.members.includes(uid)).sort((a,b)=>b.start.localeCompare(a.start)||b.at-a.at);P.err='';
  }catch(e){if(uid!==me())return;P.rooms=[];P.err=ecode(e)}
  changed();
}

/* 방 만들기. 코드가 이미 쓰이고 있으면 다시 뽑는다 (규칙도 남의 방 덮어쓰기를 막는다) */
export async function createRoom({name,start,end,nick}){
  need();const uid=me();
  for(let i=0;i<5;i++){
    const c=newCode();
    if(await F().get(roomPath(c)))continue;
    await F().set(roomPath(c),{name:s(name,NAME_MAX),owner:uid,members:[uid],nicks:{[uid]:s(nick,NICK_MAX)},start:d8(start),end:d8(end),locked:false,at:F().ops.now()});
    return c;
  }
  throw {code:'code-taken'};
}
export async function findRoom(c){need();const x=await F().get(roomPath(c));return x?roomOf(c,x):null}
export async function joinRoom(c,nick){need();await F().update(roomPath(c),{members:F().ops.union(me()),['nicks.'+me()]:s(nick,NICK_MAX)})}

/* 방 열기: 방 문서와 타임라인을 지켜보다가, 방이 지워지거나 내가 빠지면 닫는다 */
let unR=null,unI=null;
export function openRoom(c){
  if(!codeOk(c)||!F()||!F().watchDoc||!me())return;
  if(P.cur===c&&unR)return;
  closeRoom(true);
  const uid=me();P.cur=c;P.room=null;P.items=[];P.err='';ss(RK,uid+':'+c);
  unR=F().watchDoc(roomPath(c),x=>{
    if(P.cur!==c)return;
    const r=x&&roomOf(c,x);
    if(!r||!r.members.includes(uid)){closeRoom();P.notice='gone';loadRooms();return}
    P.room=r;changed();
  },e=>{if(P.cur!==c)return;closeRoom();P.err=ecode(e);changed()});
  unI=F().watch(roomPath(c)+'/items',docs=>{if(P.cur!==c)return;P.items=docs.map(([id,x])=>itemOf(id,x)).filter(Boolean);changed()},
    e=>{if(P.cur!==c)return;P.err=ecode(e);changed()});   // 멤버가 아니게 되면 여기로도 온다. 정리는 방 문서 쪽에서
  changed();
}
/* keep: 새로고침 때 다시 열 방을 기억해 둔 채로 닫기 (로그인 바뀔 때 등) */
export function closeRoom(keep){
  if(unR)unR();if(unI)unI();unR=unI=null;
  P.cur='';P.room=null;P.items=[];if(!keep)ss(RK,'');
}
/* 로그인 바뀜 (sync.js 에서 부른다) */
export function pairUser(uid){
  closeRoom(!!uid);P.rooms=null;P.err='';
  if(uid)loadRooms();else changed();
}

/* 방에서 찍으면 내 스탬프북에도 (켜 둔 경우). 이미 찍은 곳은 날짜·메모를 건드리지 않고,
   내 스탬프북에 없는 장소(다른 멤버가 추가한 곳, 방에서 직접 적은 곳)는 건너뛴다. 찍었으면 true */
function mirror(id,d){
  if(!P.mirror||st.S.visits[id]||!placeIndex().some(p=>p.id===id))return false;
  st.S.visits[id]={d:d8(d),m:'',ph:[]};put('v_'+id,st.S.visits[id]);return true;
}

/* 도장 찍기. 처음 찍는 곳이면 문서를 만들고, 이미 있으면 내 도장만 더한다.
   두 사람이 같은 순간 같은 곳을 처음 찍으면 늦은 쪽 만들기가 규칙에 막히므로 그때 더하기로 다시. 돌려주는 값: 내 스탬프북에도 찍었는지 */
export async function stamp(pl,d){
  needRoom();const c=P.cur,uid=me();
  const ref=itemPath(c,pl.id),ex=P.items.find(x=>x.id===pl.id);
  if(ex&&ex.by.includes(uid))return false;
  const add=()=>F().update(ref,{by:F().ops.union(uid)});
  if(ex)await add();
  else{
    try{await F().set(ref,{ko:s(pl.ko,60),jp:s(pl.jp,60),area:s(pl.area,100),dest:s(pl.dest,60),cls:CLSS.includes(pl.cls)?pl.cls:'',d:d8(d),by:[uid],memos:{},at:F().ops.now()})}
    catch(e){if(ecode(e)!=='permission-denied')throw e;await add()}
  }
  return mirror(pl.id,ex?ex.d:d);
}
/* 내 도장 빼기 (내 한마디도 같이). 나 혼자 찍은 곳이면 문서를 지운다. 내 스탬프북 기록은 그대로 */
export async function unstamp(id){
  needRoom();const c=P.cur,uid=me(),ex=P.items.find(x=>x.id===id);if(!ex||!ex.by.includes(uid))return;
  const del=()=>F().del(itemPath(c,id));
  if(ex.by.length===1)return del();
  try{await F().update(itemPath(c,id),{by:F().ops.remove(uid),['memos.'+uid]:F().ops.del()})}
  catch(e){if(ecode(e)!=='permission-denied')throw e;await del()}   // 그사이 다른 멤버가 빼서 나만 남았으면 지우기로
}
export async function setDate(id,d){needRoom();await F().update(itemPath(P.cur,id),{d:d8(d)})}
export async function setMemo(id,m){needRoom();const v=String(m||'').slice(0,MEMO_MAX);await F().update(itemPath(P.cur,id),{['memos.'+me()]:v.trim()?v:F().ops.del()})}

/* 방장: 이름·기간·잠금·내 닉네임 (바뀐 칸만 넘긴다) */
export async function editRoom(patch){
  needRoom();const o={};
  if('name' in patch)o.name=s(patch.name,NAME_MAX);
  if('start' in patch)o.start=d8(patch.start);
  if('end' in patch)o.end=d8(patch.end);
  if('locked' in patch)o.locked=!!patch.locked;
  if('nick' in patch)o['nicks.'+me()]=s(patch.nick,NICK_MAX);
  if(Object.keys(o).length)await F().update(roomPath(P.cur),o);
}
export async function renameMe(nick){needRoom();await F().update(roomPath(P.cur),{['nicks.'+me()]:s(nick,NICK_MAX)})}
export async function kick(uid){needRoom();if(!P.room||P.room.owner!==me()||uid===me())return;await F().update(roomPath(P.cur),{members:F().ops.remove(uid),['nicks.'+uid]:F().ops.del()})}

/* 나가기 (방장은 못 나가고 방을 지운다). wipe: 내 도장·한마디도 지우기. 지우는 건 멤버일 때만 되므로 먼저 하고 나서 빠진다 */
export async function leaveRoom(wipe){
  need();const c=P.cur,uid=me(),r=P.room;if(!c||!r||r.owner===uid)return;
  if(wipe)for(const x of P.items.filter(x=>x.by.includes(uid)))await unstamp(x.id);
  closeRoom();   // 먼저 닫아야 '내보내졌어요' 알림이 뜨지 않는다
  try{await F().update(roomPath(c),{members:F().ops.remove(uid),['nicks.'+uid]:F().ops.del()})}
  catch(e){openRoom(c);throw e}
  await loadRooms();
}
/* 방 삭제 (방장). 타임라인을 다 지우고 방 문서를 지운다. 남은 문서가 있어도 방이 없으면 아무도 못 읽는다 */
export async function deleteRoom(){
  need();const c=P.cur,r=P.room;if(!c||!r||r.owner!==me())return;
  const ids=P.items.map(x=>x.id);
  closeRoom();
  try{await Promise.all(ids.map(id=>F().del(itemPath(c,id))));await F().del(roomPath(c))}
  catch(e){openRoom(c);throw e}
  await loadRooms();
}
