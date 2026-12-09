// 👥 페어 연수 타임라인 — 화면 (데이터는 pair.js)
// 두 화면: 내 방 목록 → 방 하나(날짜별 타임라인). 만들기·참가·장소 찍기·가져오기·초대·설정은 공용 창(dialog)에서.
// render.js 가 renderPair() 를 부르고, main.js 가 initPair()·pairClick()·pairChange() 를 연결한다.
import {$,esc} from '../../core/dom.js';
import {getNick,setNick} from '../../core/ui.js';
import {CLS,COL,clsVars} from '../../data/classes.js';
import {KIND} from '../../data/trips.js';
import {fmt,normQ,today,tripsOf,visitRows} from './model.js';
import {MAXM,MEMO_MAX,NAME_MAX,NICK_MAX,P,closeRoom,codeOk,createRoom,deleteRoom,ecode,editRoom,findRoom,joinRoom,kick,leaveRoom,loadRooms,newPlaceId,nickOf,normCode,onPairChange,openRoom,pairRows,pendingJoin,placeIndex,remembered,renameMe,setDate,setMemo,setMirror,showCode,stamp,takePendingJoin,unstamp} from './pair.js';
import {st} from './state.js';
import {openImage} from './tlimage.js';
import {openDlg,toast} from './ui.js';

const ERR=e=>{const c=ecode(e);return c==='no-room'?'방이 닫혀서 처리하지 못했어요.':/permission/.test(c)?'권한이 없어 처리하지 못했어요. (보안 규칙이 아직 반영되지 않았을 수 있어요)':/unavailable|network/.test(c)?'인터넷 연결을 확인해 주세요.':'처리하지 못했어요'+(c&&c!=='error'?` (${c})`:'')+'.'};
const WD='일월화수목금토';
const dayN=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
/* 날짜 묶음 이름: '2일차 · 12월 9일 (수)'. 올해가 아니면 연도도 */
export function dayLabel(d,start){
  if(!d)return '날짜 없음';
  const y=+d.slice(0,4),m=+d.slice(5,7),n=+d.slice(8,10);
  return (start&&d>=start?`${dayN(start,d)+1}일차 · `:'')+(y!==+today().slice(0,4)?y+'년 ':'')+`${m}월 ${n}일 (${WD[new Date(y,m-1,n).getDay()]})`;
}
export const period=r=>r.start&&r.end?fmt(r.start)+(r.end!==r.start?' ~ '+fmt(r.end):''):r.start?fmt(r.start)+' ~':r.end?'~ '+fmt(r.end):'기간 미정';
const inPeriod=(d,r)=>!!d&&(!r.start||d>=r.start)&&(!r.end||d<=r.end);
/* 장소 찍기 창의 기본 날짜: 오늘이 방 기간 안이면 오늘, 아니면 기간 끝에 가까운 날 */
const defaultDay=r=>{const t=today();return r.start&&t<r.start?r.start:r.end&&t>r.end?r.end:t};
const dot=c=>`<span class="who" style="--k:${COL[c]||'var(--mute)'}"></span>`;

/* ---------- 연결 ---------- */
let rerender=()=>{},rehead=()=>{},dirty=false,busy=false;
const typing=()=>{const a=document.activeElement;return !!(a&&a.closest&&a.closest('#view .visit'))};
export function initPair({render,renderHead}){
  rerender=render;rehead=renderHead;
  /* 데이터가 바뀌면 다시 그린다. 다른 보기에선 탭 숫자만, 한마디를 쓰는 중이면 다 쓴 뒤에 */
  onPairChange(()=>{
    /* 방이 닫혔는데(내보내짐·삭제) 그 방의 창이 열려 있으면 닫는다 */
    if(!P.room&&$('dlg').open&&$('dlg').querySelector('#pqPick,#pqImport,#pqEdit,#pqNick,#pqInv'))$('dlg').close();
    if(st.view!=='pair'){rehead();return}if(typing()){dirty=true;return}rerender();
  });
  $('view').addEventListener('focusout',()=>{if(!dirty)return;setTimeout(()=>{if(dirty&&!typing()){dirty=false;rerender()}},0)});
  $('dlg').addEventListener('click',dlgClick);
  /* 장소 찾기: 글자를 치면 반 고르기는 풀고 검색 결과로 */
  $('dlg').addEventListener('input',e=>{if(e.target.name!=='q'||!e.target.closest('#pqPick'))return;if(e.target.value.trim())setPickCls('');$('pqList').innerHTML=pickList(e.target.value)});
  $('dlg').addEventListener('submit',dlgSubmit);
}
/* 같은 버튼을 두 번 눌러 두 번 저장되지 않게. 오류는 토스트로 알리고, 됐는지(true/false)를 돌려준다 */
async function run(fn,ok){
  if(busy)return false;busy=true;
  try{const m=await fn();const msg=typeof ok==='function'?ok(m):ok;if(msg)toast(msg,null);return true}
  catch(e){toast(ERR(e),null);return false}
  finally{busy=false}
}

/* ---------- 화면 ---------- */
const HEAD=`<h2><span aria-hidden="true">👥</span> 페어 연수 타임라인</h2>`;
export function renderPair(){
  const v=$('view');
  if(P.notice==='gone'){P.notice='';toast('방이 사라졌거나 방장이 내보냈어요.',null)}
  const intro=`<p class="note pair-intro">같이 여행 간 주임들과 코드 하나로 같은 타임라인을 써요. 방은 Google 계정에 저장돼서 어느 기기에서나 이어서 볼 수 있어요.</p>`;
  if(st.FB===false){v.innerHTML=HEAD+intro+'<p class="empty">로그인 기능을 불러오지 못해 지금은 쓸 수 없어요. 잠시 뒤에 새로고침해 주세요.</p>';return}
  if(!st.FB){v.innerHTML=HEAD+intro+'<p class="empty">불러오는 중…</p>';return}
  if(!st.uid){
    const j=pendingJoin();
    v.innerHTML=HEAD+intro+`<div class="empty">${j?`초대받은 방(코드 <span class="code">${showCode(j)}</span>)에 들어가려면 먼저 로그인해 주세요.`:'Google로 로그인하면 방을 만들거나 코드로 들어갈 수 있어요.'}<p style="margin:12px 0 0"><button class="btn" type="button" data-pq="login">Google로 로그인</button></p></div>`;
    return;
  }
  /* 그리는 중에 상태를 바꾸지 않도록, 열 방·참가 창은 그린 다음에 */
  if(!P.cur&&remembered())setTimeout(()=>{if(st.view==='pair'&&!P.cur&&remembered())openRoom(remembered())},0);
  if(pendingJoin())setTimeout(()=>{const c=takePendingJoin();if(c)askJoin(c)},0);
  if(P.cur)return renderRoom(v);
  renderList(v,intro);
}

function renderList(v,intro){
  const R=P.rooms;
  let h=HEAD+intro+`<p class="tl-tools pair-tools"><button class="btn" type="button" data-pq="new">방 만들기</button> <button class="btn ghost" type="button" data-pq="join">코드로 들어가기</button></p>`;
  if(R===null)h+='<p class="empty">방 목록을 불러오는 중…</p>';
  else if(!R.length)h+=`<p class="empty">${P.err?esc(ERR({code:P.err})):'아직 들어간 방이 없어요. 방을 만들고 코드를 같이 간 주임에게 보내 보세요.'}</p>`;
  else h+=`<ul class="rooms">${R.map(r=>`<li><button class="room" type="button" data-room="${esc(r.id)}"><b>${esc(r.name)}</b>
    <span class="note">${esc(period(r))} · ${r.members.length}명${r.owner===st.uid?' · 방장':''}${r.locked?' · 잠김':''}</span>
    <span class="names">${r.members.map(u=>esc(r.nicks[u])).join(' · ')}</span></button></li>`).join('')}</ul>`;
  v.innerHTML=h;
}

function renderRoom(v){
  const r=P.room;
  const back='<p class="crumb"><button class="btn ghost" type="button" data-pq="list">← 내 방 목록</button></p>';
  if(!r){v.innerHTML=back+HEAD+`<p class="empty">${P.err?esc(ERR({code:P.err})):'방을 여는 중…'}</p>`;return}
  const me=st.uid,rows=pairRows(),both=rows.filter(x=>x.by.length>1).length;
  let h=back+`<p class="kicker"><span aria-hidden="true">👥</span> 페어 연수 타임라인</p><h2>${esc(r.name)}</h2>
  <p class="note">${esc(period(r))} · ${r.members.length}/${MAXM}명${r.locked?' · 새 참가 잠김':''} · 코드 <span class="code">${showCode(r.id)}</span></p>
  <ul class="pmem">${r.members.map(u=>`<li${u===me?' class="me"':''}>${esc(r.nicks[u])}${u===r.owner?' <small>방장</small>':''}${u===me?' <small>나</small>':''}</li>`).join('')}</ul>
  <p class="tl-tools pair-tools"><button class="btn" type="button" data-pq="pick">장소 찍기</button> <button class="btn ghost" type="button" data-pq="import">내 기록에서 가져오기</button> <button class="btn ghost" type="button" data-pq="invite">초대하기</button> <button class="btn ghost" type="button" data-pq="img"${rows.length?'':' disabled'}>타임라인 이미지 내보내기</button> <button class="btn ghost" type="button" data-pq="settings">${r.owner===me?'방 설정':'내 설정'}</button></p>
  <label class="mirror note"><input type="checkbox" data-pq="mirror"${P.mirror?' checked':''}> 방에서 찍을 때 내 스탬프북에도 찍기</label>`;
  if(P.err)h+=`<p class="warn pair-warn">${esc(ERR({code:P.err}))}</p>`;
  if(!rows.length){v.innerHTML=h+'<p class="empty">아직 찍은 곳이 없어요. ‘장소 찍기’로 첫 도장을 찍어 보세요.</p>';return}
  h+=`<p class="note">${rows.length}곳${both?` · 같이 찍은 곳 ${both}곳`:''}</p><ul class="tl pair">`;
  let last=null;
  for(const x of rows){
    const g=dayLabel(x.d,r.start);
    if(g!==last){h+=`<li><h3>${esc(g)}</h3></li>`;last=g}
    const id=esc(x.id),mine=x.by.includes(me);
    const memos=[...x.by,...Object.keys(x.memos)].filter((u,i,a)=>a.indexOf(u)===i&&u!==me&&x.memos[u]);
    h+=`<li class="v pv" style="--k:${COL[x.cls]||'var(--mute)'}" data-pi="${id}"><time>${x.d?esc(x.d.slice(5).replace('-','.')):'—'}</time><div>
      <b>${esc(x.ko)}</b>${x.jp&&x.jp!==x.ko?` <span class="jp note">${esc(x.jp)}</span>`:''}<br>
      <span class="note"><span class="who"></span>${esc(x.dest||'방에서 직접 적은 장소')}${x.area?' · '+esc(x.area):''}</span>
      <p class="by" aria-label="찍은 사람">${x.by.map(u=>`<span${u===me?' class="me"':''}>${esc(nickOf(r,u))}</span>`).join('')}</p>
      ${memos.map(u=>`<p class="pm"><b>${esc(nickOf(r,u))}</b> ${esc(x.memos[u])}</p>`).join('')}
      <div class="visit"><label for="pd-${id}">날짜</label><input type="date" id="pd-${id}" data-pq="date" value="${esc(x.d)}">
      ${mine?`<input type="text" id="pm-${id}" data-pq="memo" maxlength="${MEMO_MAX}" placeholder="내 한마디" aria-label="내 한마디" value="${esc(x.memos[me]||'')}"><button class="btn ghost" type="button" data-pq="unstamp">도장 빼기</button>`:'<button class="btn" type="button" data-pq="stampme">나도 찍기</button>'}</div>
    </div></li>`;
  }
  v.innerHTML=h+'</ul>';
}

/* ---------- 본문 클릭·입력 ---------- */
export function pairClick(e){
  const room=e.target.closest('[data-room]');if(room){openRoom(room.dataset.room);return}
  const b=e.target.closest('button[data-pq]');if(!b)return;
  const k=b.dataset.pq,r=P.room,li=b.closest('[data-pi]'),x=li&&P.items.find(y=>y.id===li.dataset.pi);
  if(k==='login'){if(st.FB)st.FB.signIn().catch(err=>toast('로그인하지 못했습니다: '+(err&&err.code||''),null));return}
  if(k==='list'){closeRoom();if(P.rooms===null)loadRooms();rerender();return}
  if(k==='new')return askNew();
  if(k==='join')return askCode('');
  if(!r)return;
  if(k==='pick')return askPick();
  if(k==='import')return askImport();
  if(k==='invite')return showInvite();
  if(k==='settings')return askSettings();
  if(k==='img'){openImage(imageRows(),{kicker:'18TRIP 스탬프북 · 페어 연수 타임라인',title:r.name,summary:period(r)+' · '+r.members.map(u=>r.nicks[u]).join(', '),group:v=>dayLabel(v.d,r.start),file:'18trip-pair-timeline.png',label:'페어 연수 타임라인'});return}
  if(!x)return;
  if(k==='stampme')return run(()=>stamp(x,x.d),mi=>`‘${x.ko}’에 나도 도장을 찍었어요.${mi?' 내 스탬프북에도 찍었어요.':''}`);
  if(k==='unstamp'){
    const memo=x.memos[st.uid]||'';
    run(()=>unstamp(x.id),null).then(ok=>ok&&toast(`‘${x.ko}’에서 내 도장을 뺐어요. 내 스탬프북 기록은 그대로예요.`,()=>run(async()=>{await stamp(x,x.d);if(memo)await setMemo(x.id,memo)},null)));
  }
}
export function pairChange(e){
  const t=e.target,k=t.dataset.pq;if(!k)return;
  if(k==='mirror'){setMirror(t.checked);toast(t.checked?'이제 방에서 찍으면 내 스탬프북에도 찍어요.':'방에서 찍어도 내 스탬프북은 그대로 둬요.',null);return}
  const li=t.closest('[data-pi]');if(!li||!P.room)return;const id=li.dataset.pi;
  if(k==='date')run(()=>setDate(id,t.value),null);
  else if(k==='memo')run(()=>setMemo(id,t.value),null);
}

/* ---------- 창: 만들기·참가 ---------- */
const nickField=(v,label)=>`<label>${label||'방에서 쓸 내 닉네임'}<input name="nick" required maxlength="${NICK_MAX}" value="${esc(v)}" autocomplete="off"></label>`;
const dates=(a,b)=>`<div class="two"><label>시작일 (선택)<input type="date" name="start" value="${esc(a)}"></label><label>마지막 날 (선택)<input type="date" name="end" value="${esc(b)}"></label></div>`;
function askNew(){
  openDlg(`<h3>방 만들기</h3><form id="pqNew" class="pform" autocomplete="off">
    <label>방 이름<input name="name" required maxlength="${NAME_MAX}" placeholder="예: 고베 2박 3일"></label>${dates('','')}${nickField(getNick())}
    <p class="note">방을 만들면 코드가 나와요. 같이 간 주임에게 코드를 보내면 최대 ${MAXM}명까지 들어올 수 있어요.</p></form>`,
    `<button class="btn" type="submit" form="pqNew">만들기</button><button class="btn ghost" type="button" data-close="1">닫기</button>`);
}
function askCode(pre){
  openDlg(`<h3>코드로 들어가기</h3><form id="pqFind" class="pform" autocomplete="off">
    <label>방 코드 (8자리)<input name="code" class="code" required maxlength="12" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" value="${esc(pre)}"></label>
    <p class="note" id="pqMsg" role="status"></p></form>`,
    `<button class="btn" type="submit" form="pqFind">확인</button><button class="btn ghost" type="button" data-close="1">닫기</button>`);
}
/* 코드로 방을 찾아 들어갈 수 있는지 보고, 되면 미리보기 + 닉네임 창 */
async function askJoin(c){
  if(busy)return;
  if(!$('dlg').open||!$('pqFind'))askCode(showCode(c));
  const msg=t=>{const m=$('pqMsg');if(m)m.textContent=t};
  if(!codeOk(c)){msg('코드는 숫자와 영문 대문자 8자리예요. (0·O·1·I 는 쓰지 않아요)');return}
  msg('방을 찾는 중…');busy=true;let r;
  try{r=await findRoom(c)}catch(e){busy=false;msg(ERR(e));return}
  busy=false;
  if(!r){msg('그런 방이 없어요. 코드를 다시 확인해 주세요.');return}
  if(r.members.includes(st.uid)){$('dlg').close();openRoom(c);return}
  if(r.locked){msg('방장이 새 참가를 잠가 둔 방이에요.');return}
  if(r.members.length>=MAXM){msg(`이미 ${MAXM}명이 모두 들어간 방이에요.`);return}
  openDlg(`<h3>‘${esc(r.name)}’에 들어갈까요?</h3><p class="note">${esc(period(r))} · ${r.members.length}/${MAXM}명 · 방장 ${esc(r.nicks[r.owner]||'')}</p>
    <ul class="pmem">${r.members.map(u=>`<li>${esc(r.nicks[u])}</li>`).join('')}</ul>
    <form id="pqJoin" class="pform" autocomplete="off" data-code="${esc(c)}">${nickField(getNick())}
    <p class="note">들어가면 이 방 멤버끼리 서로의 닉네임, 도장, 한마디를 볼 수 있어요.</p></form>`,
    `<button class="btn" type="submit" form="pqJoin">참가</button><button class="btn ghost" type="button" data-close="1">닫기</button>`);
}

/* ---------- 창: 장소 찍기 ---------- */
let justIn=new Set(),pickCls='';   // 방금 찍어서 아직 타임라인에 안 들어온 곳('찍음' 표시용), 반별로 보는 중인 반
function setPickCls(c){pickCls=c;document.querySelectorAll('#pqPick [data-pc]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pc===c))}
/* 목록: 검색어가 있으면 검색 결과, 반을 골랐으면 그 반의 연수지별 장소, 아니면 내 스탬프북에서 최근에 찍은 곳 */
function pickList(q){
  const r=P.room;if(!r)return '';
  const mine=new Set(P.items.filter(x=>x.by.includes(st.uid)).map(x=>x.id).concat([...justIn]));
  const idx=placeIndex(),by=new Map(idx.map(p=>[p.id,p])),n=normQ(q);
  /* 오른쪽 작은 글씨: 반별 목록에선 연수지가 머리에 있으니 지역, 나머지는 연수지 */
  const row=(p,sub)=>{const on=mine.has(p.id);return `<li><button type="button" data-pick="${esc(p.id)}"${on?' disabled':''}>${dot(p.cls)}<b>${esc(p.ko)}</b> <span class="note">${esc(sub??p.dest)}</span>${on?' <small>찍음</small>':''}</button></li>`};
  if(!n&&pickCls)return tripsOf(pickCls).map(t=>{const ps=t.places.map(p=>by.get(p.id)).filter(Boolean);
    return ps.length?`<li class="pick-h pick-trip">${esc(t.dest)}${KIND[t.kind]?' · '+KIND[t.kind]:''}</li>`+ps.map(p=>row(p,p.area)).join(''):''}).join('')||'<li class="note pick-h">이 반에는 장소가 없어요.</li>';
  let list,head='';
  if(n)list=idx.filter(p=>normQ(p.ko+' '+p.jp+' '+p.dest+' '+p.area).includes(n)).slice(0,40);
  else{list=visitRows().map(([,,id])=>by.get(id)).filter(Boolean).slice(0,15);head=list.length?'<li class="note pick-h">내 스탬프북에서 최근에 찍은 곳 · 반을 누르면 반별 목록</li>':''}
  if(!list.length)return `<li class="note pick-h">${n?'맞는 장소가 없어요. 아래에서 직접 적어 찍을 수 있어요.':'반을 누르거나 장소·연수지 이름으로 찾아보세요.'}</li>`;
  return head+list.map(p=>row(p)).join('');
}
function askPick(){
  justIn=new Set();pickCls='';
  openDlg(`<h3>장소 찍기</h3><form id="pqPick" class="pform" autocomplete="off">
    <label>날짜<input type="date" name="d" value="${esc(defaultDay(P.room))}"></label>
    <div class="pick-cls" role="group" aria-label="반별로 보기">${CLS.map(c=>`<button type="button" class="chip" data-pc="${c.id}" style="${clsVars(c.id)}" aria-pressed="false">${esc(c.ko)}</button>`).join('')}</div>
    <input type="search" name="q" placeholder="장소·연수지 이름으로 찾기" aria-label="장소 찾기" autofocus>
    <ul class="pick" id="pqList">${pickList('')}</ul>
    <details><summary>목록에 없는 장소 직접 적기</summary><div class="pform" style="margin-top:8px">
      <input name="ko" maxlength="60" placeholder="장소 이름" aria-label="장소 이름"><input name="area" maxlength="100" placeholder="지역 (선택)" aria-label="지역">
      <button class="btn" type="submit">이 장소 찍기</button></div></details>
    <p class="note">${P.mirror?'공식 장소는 내 스탬프북에도 같이 찍혀요. (방에서 끌 수 있어요)':'내 스탬프북에는 찍지 않아요.'}</p></form>`,
    `<button class="btn ghost" type="button" data-close="1">닫기</button>`);
}
function stampPick(pl,d){
  run(async()=>{const mi=await stamp(pl,d);justIn.add(pl.id);const q=document.querySelector('#pqPick [name=q]');if($('pqList'))$('pqList').innerHTML=pickList(q?q.value:'');return mi},
    mi=>`‘${pl.ko}’ 도장을 찍었어요.${mi?' 내 스탬프북에도 찍었어요.':''}`);
}

/* ---------- 창: 내 기록에서 가져오기 ---------- */
function askImport(){
  const r=P.room,by=new Map(placeIndex().map(p=>[p.id,p]));
  const mine=new Set(P.items.filter(x=>x.by.includes(st.uid)).map(x=>x.id));
  const all=visitRows().filter(([,,id])=>by.has(id)&&!mine.has(id));
  const rows=r.start||r.end?all.filter(([,v])=>inPeriod(v.d,r)):all;
  const why=r.start||r.end?`방 기간(${esc(period(r))})에 내 스탬프북에서 찍은 곳`:'내 스탬프북에서 찍은 곳';
  if(!rows.length){openDlg(`<h3>내 기록에서 가져오기</h3><p class="empty">${why} 중에 가져올 곳이 없어요.${all.length&&rows!==all?' 방 설정에서 기간을 고치면 다른 날 기록도 가져올 수 있어요.':''}</p>`,'<button class="btn ghost" type="button" data-close="1">닫기</button>');return}
  const pre=!!(r.start||r.end);
  openDlg(`<h3>내 기록에서 가져오기</h3><p class="note">${why}이에요. 고른 곳을 내 기록의 날짜 그대로 이 방에 찍어요. 메모와 사진은 가져오지 않아요.</p>
    <form id="pqImport"><ul class="pick checks">${rows.map(([,v,id])=>{const p=by.get(id);return `<li><label><input type="checkbox" name="pid" value="${esc(id)}"${pre?' checked':''}>${dot(p.cls)}<b>${esc(p.ko)}</b> <span class="note">${esc(fmt(v.d)||'날짜 없음')}</span></label></li>`}).join('')}</ul></form>`,
    `<button class="btn" type="submit" form="pqImport">가져오기</button><button class="btn ghost" type="button" data-close="1">닫기</button>`);
}

/* ---------- 창: 초대 ---------- */
function inviteText(r){return `18TRIP 스탬프북 👥 페어 연수 타임라인 ‘${r.name}’에 초대해요.\n코드: ${showCode(r.id)}\n${location.origin+location.pathname}#join=${r.id}`}
function showInvite(){
  const r=P.room;
  openDlg(`<h3>초대하기</h3><p class="bigcode code">${showCode(r.id)}</p>
    <p class="note">같이 간 주임에게 코드나 초대 문구를 보내 주세요. 링크를 열고 로그인하면 바로 참가 창이 떠요.
    코드를 아는 사람은 누구나 들어올 수 있으니, 다 모이면 방 설정에서 잠가 두는 걸 추천해요.${r.locked?' <b>지금은 잠겨 있어서 새로 들어올 수 없어요.</b>':''}</p>
    <textarea id="pqInv" readonly rows="3" aria-label="초대 문구">${esc(inviteText(r))}</textarea>`,
    `<button class="btn" type="button" data-pq="copyinv">초대 문구 복사</button><button class="btn ghost" type="button" data-pq="copycode">코드만 복사</button><button class="btn ghost" type="button" data-close="1">닫기</button>`);
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('복사되었습니다.',null,'lime')}
  catch(e){const t=$('pqInv');if(t){t.focus();t.select()}toast('복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.',null)}
}

/* ---------- 창: 설정 ---------- */
function askSettings(){
  const r=P.room,me=st.uid;
  if(r.owner===me){
    const others=r.members.filter(u=>u!==me);
    openDlg(`<h3>방 설정</h3><form id="pqEdit" class="pform" autocomplete="off">
      <label>방 이름<input name="name" required maxlength="${NAME_MAX}" value="${esc(r.name)}"></label>${dates(r.start,r.end)}${nickField(r.nicks[me],'내 닉네임')}
      <label class="check"><input type="checkbox" name="locked"${r.locked?' checked':''}> 새 참가 잠그기 (코드가 있어도 못 들어와요)</label>
      <button class="btn" type="submit">저장</button></form>
      ${others.length?`<h4>멤버 내보내기</h4><ul class="pmem kick">${others.map(u=>`<li>${esc(r.nicks[u])} <button class="btn ghost" type="button" data-kick="${esc(u)}">내보내기</button></li>`).join('')}</ul><p class="note">내보낸 멤버가 찍은 도장과 한마디는 ‘나간 주임’으로 남아요.</p>`:''}
      <h4>방 삭제</h4><p class="note">방과 타임라인이 모든 멤버에게서 사라지고 되돌릴 수 없어요. 각자의 스탬프북 기록은 그대로예요. 방장은 방을 나가는 대신 지울 수 있어요.</p>
      <p><button class="btn ghost danger" type="button" data-pq="delete">방 삭제</button></p>`,
      `<button class="btn ghost" type="button" data-close="1">닫기</button>`);
  }else{
    openDlg(`<h3>내 설정</h3><form id="pqNick" class="pform" autocomplete="off">${nickField(r.nicks[me],'내 닉네임')}<button class="btn" type="submit">저장</button></form>
      <h4>방 나가기</h4><p class="note">나가면 이 방이 내 목록에서 사라지고, 다시 들어오려면 코드가 필요해요.</p>
      <label class="check"><input type="checkbox" id="pqWipe"> 내가 찍은 도장과 한마디도 지우기 (안 고르면 ‘나간 주임’으로 남아요)</label>
      <p><button class="btn ghost danger" type="button" data-pq="leave">방 나가기</button></p>`,
      `<button class="btn ghost" type="button" data-close="1">닫기</button>`);
  }
}

/* ---------- 창 안의 버튼·폼 ---------- */
function dlgClick(e){
  /* 반 버튼: 누르면 그 반 목록, 한 번 더 누르면 처음(최근 찍은 곳)으로. 검색어는 비운다 */
  const pc=e.target.closest('[data-pc]');
  if(pc&&$('pqPick')){setPickCls(pickCls===pc.dataset.pc?'':pc.dataset.pc);$('pqPick').q.value='';const l=$('pqList');l.innerHTML=pickList('');l.scrollTop=0;return}
  const pk=e.target.closest('[data-pick]');
  if(pk&&$('pqPick')){const pl=placeIndex().find(p=>p.id===pk.dataset.pick);if(pl)stampPick(pl,$('pqPick').d.value);return}
  const kb=e.target.closest('[data-kick]');
  if(kb&&P.room){const u=kb.dataset.kick,n=P.room.nicks[u]||'';if(!confirm(`${n}님을 이 방에서 내보낼까요?`))return;$('dlg').close();run(()=>kick(u),`${n}님을 내보냈어요.`);return}
  const b=e.target.closest('button[data-pq]');if(!b)return;const r=P.room;
  if(b.dataset.pq==='copyinv'&&r)copy(inviteText(r));
  else if(b.dataset.pq==='copycode'&&r)copy(showCode(r.id));
  else if(b.dataset.pq==='delete'&&r){
    if(!confirm(`‘${r.name}’ 방을 지울까요? 모든 멤버의 타임라인에서 사라지고 되돌릴 수 없어요.`))return;
    const name=r.name;$('dlg').close();run(deleteRoom,`‘${name}’ 방을 지웠어요.`).then(rerender);
  }else if(b.dataset.pq==='leave'&&r){
    const wipe=!!($('pqWipe')&&$('pqWipe').checked),name=r.name;
    if(!confirm(`‘${name}’ 방에서 나갈까요?${wipe?' 내가 찍은 도장과 한마디도 지워요.':''}`))return;
    $('dlg').close();run(()=>leaveRoom(wipe),`‘${name}’ 방에서 나왔어요.`).then(rerender);
  }
}
const val=(f,k)=>(f[k]&&f[k].value||'').trim();
function dlgSubmit(e){
  const f=e.target,id=f.getAttribute('id')||'';if(!/^pq/.test(id))return;e.preventDefault();   // f.id 는 이름이 id 인 칸에 가려질 수 있어서
  const bad=(t)=>{toast(t,null);return true};
  const datesBad=()=>{const a=val(f,'start'),b=val(f,'end');return a&&b&&b<a&&bad('마지막 날이 시작일보다 빨라요.')};
  if(id==='pqNew'){
    const name=val(f,'name'),nick=val(f,'nick');if(!name||!nick||datesBad())return;
    setNick(nick);
    run(async()=>{const c=await createRoom({name,start:val(f,'start'),end:val(f,'end'),nick});$('dlg').close();openRoom(c);await loadRooms();return c},null)
      .then(ok=>{if(ok&&P.cur){toast(`‘${name}’ 방을 만들었어요.`,null);waitRoom(showInvite)}});
  }else if(id==='pqFind'){
    askJoin(normCode(val(f,'code')));
  }else if(id==='pqJoin'){
    const c=f.dataset.code,nick=val(f,'nick');if(!codeOk(c)||!nick)return;
    setNick(nick);
    run(async()=>{await joinRoom(c,nick);$('dlg').close();openRoom(c);await loadRooms()},'방에 들어왔어요. 같이 도장을 찍어 보세요.');
  }else if(id==='pqPick'){
    const ko=val(f,'ko');if(!ko)return;   // 검색 칸에서 Enter 는 무시
    stampPick({id:newPlaceId(),ko,jp:'',area:val(f,'area'),dest:'',cls:''},f.d.value);f.ko.value='';f.area.value='';
  }else if(id==='pqImport'){
    const ids=[...f.querySelectorAll('[name=pid]:checked')].map(x=>x.value);if(!ids.length)return bad('가져올 곳을 골라 주세요.');
    const by=new Map(placeIndex().map(p=>[p.id,p]));
    run(async()=>{let n=0;for(const i of ids){const p=by.get(i),v=st.S.visits[i];if(p&&v){await stamp(p,v.d);n++}}$('dlg').close();return n},n=>`${n}곳을 가져왔어요.`);
  }else if(id==='pqEdit'){
    const r=P.room;if(!r)return;const name=val(f,'name'),nick=val(f,'nick');if(!name||!nick||datesBad())return;
    const p={},now={name,start:val(f,'start'),end:val(f,'end'),locked:f.locked.checked,nick};
    for(const k of ['name','start','end','locked'])if(now[k]!==r[k])p[k]=now[k];
    if(nick!==r.nicks[st.uid])p.nick=nick;
    if(!Object.keys(p).length){$('dlg').close();return}
    run(async()=>{await editRoom(p);$('dlg').close()},'방 설정을 저장했어요.');
  }else if(id==='pqNick'){
    const nick=val(f,'nick');if(!nick)return;
    run(async()=>{await renameMe(nick);$('dlg').close()},'닉네임을 바꿨어요.');
  }
}
/* 방을 연 직후 방 문서가 도착하면 한 번 (예: 만들자마자 초대 창) */
function waitRoom(fn,n=0){if(P.room)fn();else if(P.cur&&n<40)setTimeout(()=>waitRoom(fn,n+1),50)}

/* 타임라인 이미지에 넣을 줄: [[장소, 연수지 모양], 기록 모양] (방문 타임라인 이미지와 같은 그리기) */
function imageRows(){
  const r=P.room;
  return pairRows().map(x=>[[{ko:x.ko,jp:x.jp&&x.jp!==x.ko?x.jp:''},{dest:x.dest||'방에서 직접 적은 장소',cls:[x.cls||'none']}],   // 반이 없는 곳은 회색 점
    {d:x.d,lines:['찍은 주임: '+x.by.map(u=>nickOf(r,u)).join(', ')].concat(Object.entries(x.memos).map(([u,m])=>nickOf(r,u)+': '+m))}]);
}
