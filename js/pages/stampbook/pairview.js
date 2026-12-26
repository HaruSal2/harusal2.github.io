// 👥 페어 연수 타임라인 — 화면 (데이터는 pair.js)
// 두 화면: 내 방 목록 → 방 하나(날짜별 타임라인). 만들기·참가·장소 찍기·가져오기·초대·설정은 공용 창(dialog)에서.
// render.js 가 renderPair() 를 부르고, main.js 가 initPair()·pairClick()·pairChange() 를 연결한다.
import {$,esc} from '../../core/dom.js?v=3cd7ce14';
import {JA,t as L} from '../../core/i18n.js?v=3cd7ce14';
import {getNick,setNick} from '../../core/ui.js?v=3cd7ce14';
import {CLS,COL,clsVars} from '../../data/classes.js?v=3cd7ce14';
import {KIND,destIn,fmt,normQ,today,tripsOf,visitRows} from './model.js?v=3cd7ce14';
import {MAXM,MEMO_MAX,NAME_MAX,NICK_MAX,P,closeRoom,codeOk,createRoom,deleteRoom,ecode,editRoom,findRoom,joinRoom,kick,leaveRoom,loadRooms,newPlaceId,nickOf,normCode,onPairChange,openRoom,pairRows,pendingJoin,placeIndex,remembered,renameMe,setDate,setMemo,setMirror,showCode,stamp,takePendingJoin,unstamp} from './pair.js?v=3cd7ce14';
import {st} from './state.js?v=3cd7ce14';
import {openImage} from './tlimage.js?v=3cd7ce14';
import {openDlg,toast} from './ui.js?v=3cd7ce14';

const ERR=e=>{const c=ecode(e);return c==='no-room'?L('방이 닫혀서 처리하지 못했어요.','ルームが閉じられたため処理できませんでした。'):/permission/.test(c)?L('권한이 없어 처리하지 못했어요. (보안 규칙이 아직 반영되지 않았을 수 있어요)','権限がないため処理できませんでした。（セキュリティルールがまだ反映されていない可能性があります）'):/unavailable|network/.test(c)?L('인터넷 연결을 확인해 주세요.','インターネット接続を確認してください。'):L('처리하지 못했어요','処理できませんでした')+(c&&c!=='error'?` (${c})`:'')+L('.','。')};
const WD=L('일월화수목금토','日月火水木金土');
const dayN=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
/* 날짜 묶음 이름: '2일차 · 12월 9일 (수)'. 올해가 아니면 연도도 */
export function dayLabel(d,start){
  if(!d)return L('날짜 없음','日付なし');
  const y=+d.slice(0,4),m=+d.slice(5,7),n=+d.slice(8,10);
  const w=WD[new Date(y,m-1,n).getDay()],k=start&&d>=start?dayN(start,d)+1:0,other=y!==+today().slice(0,4);
  return JA?(k?`${k}日目・`:'')+(other?y+'年':'')+`${m}月${n}日（${w}）`:(k?`${k}일차 · `:'')+(other?y+'년 ':'')+`${m}월 ${n}일 (${w})`;
}
export const period=r=>r.start&&r.end?fmt(r.start)+(r.end!==r.start?' ~ '+fmt(r.end):''):r.start?fmt(r.start)+' ~':r.end?'~ '+fmt(r.end):L('기간 미정','期間未定');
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
const NAME=L('페어 연수 타임라인','ペア研修タイムライン');
const HEAD=`<h2><span aria-hidden="true">👥</span> ${NAME}</h2>`;
/* 공식 장소는 보는 사람의 언어로 다시 (방에 적힌 이름은 찍은 사람의 언어라서). 직접 적은 곳은 적힌 그대로 */
let LOC=null;
const loc=x=>{if(!LOC)LOC=new Map(placeIndex().map(p=>[p.id,p]));const p=LOC.get(x.id);return p?{...x,ko:p.ko,jp:p.jp,dest:p.dest,area:p.area}:x};
export function renderPair(){
  const v=$('view');
  LOC=null;   // 내 추가 장소·승인 제보가 바뀌었을 수 있어서 그릴 때마다 새로
  if(P.notice==='gone'){P.notice='';toast(L('방이 사라졌거나 방장이 내보냈어요.','ルームがなくなったか、オーナーに退出させられました。'),null)}
  const intro=`<p class="note pair-intro">${L('같이 여행 간 주임들과 코드 하나로 같은 타임라인을 써요. 방은 Google 계정에 저장돼서 어느 기기에서나 이어서 볼 수 있어요.','一緒に旅行した主任たちと、コードひとつで同じタイムラインを使えます。ルームはGoogleアカウントに保存され、どの端末からでも続けて見られます。')}</p>`;
  if(st.FB===false){v.innerHTML=HEAD+intro+`<p class="empty">${L('로그인 기능을 불러오지 못해 지금은 쓸 수 없어요. 잠시 뒤에 새로고침해 주세요.','ログイン機能を読み込めなかったため、いまは使えません。しばらくしてから再読み込みしてください。')}</p>`;return}
  if(!st.FB){v.innerHTML=HEAD+intro+`<p class="empty">${L('불러오는 중…','読み込み中…')}</p>`;return}
  if(!st.uid){
    const j=pendingJoin();
    const cj=j?`<span class="code">${showCode(j)}</span>`:'';
    v.innerHTML=HEAD+intro+`<div class="empty">${j?L(`초대받은 방(코드 ${cj})에 들어가려면 먼저 로그인해 주세요.`,`招待されたルーム（コード ${cj}）に入るには、先にログインしてください。`):L('Google로 로그인하면 방을 만들거나 코드로 들어갈 수 있어요.','Googleでログインすると、ルームを作ったりコードで参加したりできます。')}<p style="margin:12px 0 0"><button class="btn" type="button" data-pq="login">${L('Google로 로그인','Googleでログイン')}</button></p></div>`;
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
  let h=HEAD+intro+`<p class="tl-tools pair-tools"><button class="btn" type="button" data-pq="new">${L('방 만들기','ルームを作る')}</button> <button class="btn ghost" type="button" data-pq="join">${L('코드로 들어가기','コードで参加')}</button></p>`;
  if(R===null)h+=`<p class="empty">${L('방 목록을 불러오는 중…','ルーム一覧を読み込み中…')}</p>`;
  else if(!R.length)h+=`<p class="empty">${P.err?esc(ERR({code:P.err})):L('아직 들어간 방이 없어요. 방을 만들고 코드를 같이 간 주임에게 보내 보세요.','まだ参加しているルームがありません。ルームを作って、一緒に行った主任にコードを送ってみてください。')}</p>`;
  else h+=`<ul class="rooms">${R.map(r=>`<li><button class="room" type="button" data-room="${esc(r.id)}"><b>${esc(r.name)}</b>
    <span class="note">${esc(period(r))} · ${r.members.length}${L('명','人')}${r.owner===st.uid?L(' · 방장','・オーナー'):''}${r.locked?L(' · 잠김','・締め切り'):''}</span>
    <span class="names">${r.members.map(u=>esc(r.nicks[u])).join(' · ')}</span></button></li>`).join('')}</ul>`;
  v.innerHTML=h;
}

function renderRoom(v){
  const r=P.room;
  const back=`<p class="crumb"><button class="btn ghost" type="button" data-pq="list">← ${L('내 방 목록','ルーム一覧')}</button></p>`;
  if(!r){v.innerHTML=back+HEAD+`<p class="empty">${P.err?esc(ERR({code:P.err})):L('방을 여는 중…','ルームを開いています…')}</p>`;return}
  const me=st.uid,rows=pairRows().map(loc),both=rows.filter(x=>x.by.length>1).length;
  let h=back+`<p class="kicker"><span aria-hidden="true">👥</span> ${NAME}</p><h2>${esc(r.name)}</h2>
  <p class="note">${esc(period(r))} · ${r.members.length}/${MAXM}${L('명','人')}${r.locked?L(' · 새 참가 잠김','・新規参加の締め切り中'):''} · ${L('코드','コード')} <span class="code">${showCode(r.id)}</span></p>
  <ul class="pmem">${r.members.map(u=>`<li${u===me?' class="me"':''}>${esc(r.nicks[u])}${u===r.owner?` <small>${L('방장','オーナー')}</small>`:''}${u===me?` <small>${L('나','自分')}</small>`:''}</li>`).join('')}</ul>
  <p class="tl-tools pair-tools"><button class="btn" type="button" data-pq="pick">${L('장소 찍기','スタンプを押す')}</button> <button class="btn ghost" type="button" data-pq="import">${L('내 기록에서 가져오기','自分の記録から取り込む')}</button> <button class="btn ghost" type="button" data-pq="invite">${L('초대하기','招待する')}</button> <button class="btn ghost" type="button" data-pq="img"${rows.length?'':' disabled'}>${L('타임라인 이미지 내보내기','タイムラインを画像で保存')}</button> <button class="btn ghost" type="button" data-pq="settings">${r.owner===me?L('방 설정','ルーム設定'):L('내 설정','自分の設定')}</button></p>
  <label class="mirror note"><input type="checkbox" data-pq="mirror"${P.mirror?' checked':''}> ${L('방에서 찍을 때 내 스탬프북에도 찍기','ルームで押すとき、自分のスタンプブックにも押す')}</label>`;
  if(P.err)h+=`<p class="warn pair-warn">${esc(ERR({code:P.err}))}</p>`;
  if(!rows.length){v.innerHTML=h+`<p class="empty">${L('아직 찍은 곳이 없어요. ‘장소 찍기’로 첫 도장을 찍어 보세요.','まだスタンプがありません。「スタンプを押す」から最初のスタンプを押してみてください。')}</p>`;return}
  h+=`<p class="note">${L(`${rows.length}곳`,`${rows.length}か所`)}${both?L(` · 같이 찍은 곳 ${both}곳`,`・一緒に押した場所 ${both}か所`):''}</p><ul class="tl pair">`;
  let last=null;
  for(const x of rows){
    const g=dayLabel(x.d,r.start);
    if(g!==last){h+=`<li><h3>${esc(g)}</h3></li>`;last=g}
    const id=esc(x.id),mine=x.by.includes(me);
    const memos=[...x.by,...Object.keys(x.memos)].filter((u,i,a)=>a.indexOf(u)===i&&u!==me&&x.memos[u]);
    h+=`<li class="v pv" style="--k:${COL[x.cls]||'var(--mute)'}" data-pi="${id}"><time>${x.d?esc(x.d.slice(5).replace('-','.')):'—'}</time><div>
      <b>${esc(x.ko)}</b>${x.jp&&x.jp!==x.ko?` <span class="jp note">${esc(x.jp)}</span>`:''}<br>
      <span class="note"><span class="who"></span>${esc(x.dest||L('방에서 직접 적은 장소','ルームで直接入力した場所'))}${x.area?' · '+esc(x.area):''}</span>
      <p class="by" aria-label="${L('찍은 사람','押した人')}">${x.by.map(u=>`<span${u===me?' class="me"':''}>${esc(nickOf(r,u))}</span>`).join('')}</p>
      ${memos.map(u=>`<p class="pm"><b>${esc(nickOf(r,u))}</b> ${esc(x.memos[u])}</p>`).join('')}
      <div class="visit"><label for="pd-${id}">${L('날짜','日付')}</label><input type="date" id="pd-${id}" data-pq="date" value="${esc(x.d)}">
      ${mine?`<input type="text" id="pm-${id}" data-pq="memo" maxlength="${MEMO_MAX}" placeholder="${L('내 한마디','自分のひとこと')}" aria-label="${L('내 한마디','自分のひとこと')}" value="${esc(x.memos[me]||'')}"><button class="btn ghost" type="button" data-pq="unstamp">${L('도장 빼기','スタンプを外す')}</button>`:`<button class="btn" type="button" data-pq="stampme">${L('나도 찍기','自分も押す')}</button>`}</div>
    </div></li>`;
  }
  v.innerHTML=h+'</ul>';
}

/* ---------- 본문 클릭·입력 ---------- */
export function pairClick(e){
  const room=e.target.closest('[data-room]');if(room){openRoom(room.dataset.room);return}
  const b=e.target.closest('button[data-pq]');if(!b)return;
  const k=b.dataset.pq,r=P.room,li=b.closest('[data-pi]'),x=li&&P.items.find(y=>y.id===li.dataset.pi);
  if(k==='login'){if(st.FB)st.FB.signIn().catch(err=>toast(L('로그인하지 못했습니다: ','ログインできませんでした: ')+(err&&err.code||''),null));return}
  if(k==='list'){closeRoom();if(P.rooms===null)loadRooms();rerender();return}
  if(k==='new')return askNew();
  if(k==='join')return askCode('');
  if(!r)return;
  if(k==='pick')return askPick();
  if(k==='import')return askImport();
  if(k==='invite')return showInvite();
  if(k==='settings')return askSettings();
  if(k==='img'){openImage(imageRows(),{kicker:L('18TRIP 스탬프북 · 페어 연수 타임라인','18TRIP スタンプブック・ペア研修タイムライン'),title:r.name,summary:period(r)+' · '+r.members.map(u=>r.nicks[u]).join(', '),group:v=>dayLabel(v.d,r.start),file:'18trip-pair-timeline.png',label:NAME});return}
  if(!x)return;
  const nm=loc(x).ko,MI=mi=>mi?L(' 내 스탬프북에도 찍었어요.',' 自分のスタンプブックにも押しました。'):'';
  if(k==='stampme')return run(()=>stamp(x,x.d),mi=>L(`‘${nm}’에 나도 도장을 찍었어요.`,`「${nm}」に自分もスタンプを押しました。`)+MI(mi));
  if(k==='unstamp'){
    const memo=x.memos[st.uid]||'';
    run(()=>unstamp(x.id),null).then(ok=>ok&&toast(L(`‘${nm}’에서 내 도장을 뺐어요. 내 스탬프북 기록은 그대로예요.`,`「${nm}」から自分のスタンプを外しました。自分のスタンプブックの記録はそのままです。`),()=>run(async()=>{await stamp(x,x.d);if(memo)await setMemo(x.id,memo)},null)));
  }
}
export function pairChange(e){
  const t=e.target,k=t.dataset.pq;if(!k)return;
  if(k==='mirror'){setMirror(t.checked);toast(t.checked?L('이제 방에서 찍으면 내 스탬프북에도 찍어요.','これからはルームで押すと、自分のスタンプブックにも押します。'):L('방에서 찍어도 내 스탬프북은 그대로 둬요.','ルームで押しても、自分のスタンプブックはそのままにします。'),null);return}
  const li=t.closest('[data-pi]');if(!li||!P.room)return;const id=li.dataset.pi;
  if(k==='date')run(()=>setDate(id,t.value),null);
  else if(k==='memo')run(()=>setMemo(id,t.value),null);
}

/* ---------- 창: 만들기·참가 ---------- */
const nickField=(v,label)=>`<label>${label||L('방에서 쓸 내 닉네임','ルームで使うニックネーム')}<input name="nick" required maxlength="${NICK_MAX}" value="${esc(v)}" autocomplete="off"></label>`;
const dates=(a,b)=>`<div class="two"><label>${L('시작일 (선택)','開始日（任意）')}<input type="date" name="start" value="${esc(a)}"></label><label>${L('마지막 날 (선택)','最終日（任意）')}<input type="date" name="end" value="${esc(b)}"></label></div>`;
const CLOSE=()=>`<button class="btn ghost" type="button" data-close="1">${L('닫기','閉じる')}</button>`;
function askNew(){
  openDlg(`<h3>${L('방 만들기','ルームを作る')}</h3><form id="pqNew" class="pform" autocomplete="off">
    <label>${L('방 이름','ルーム名')}<input name="name" required maxlength="${NAME_MAX}" placeholder="${L('예: 고베 2박 3일','例：神戸 2泊3日')}"></label>${dates('','')}${nickField(getNick())}
    <p class="note">${L(`방을 만들면 코드가 나와요. 같이 간 주임에게 코드를 보내면 최대 ${MAXM}명까지 들어올 수 있어요.`,`ルームを作るとコードが発行されます。一緒に行った主任にコードを送ると、最大${MAXM}人まで参加できます。`)}</p></form>`,
    `<button class="btn" type="submit" form="pqNew">${L('만들기','作成')}</button>`+CLOSE());
}
function askCode(pre){
  openDlg(`<h3>${L('코드로 들어가기','コードで参加')}</h3><form id="pqFind" class="pform" autocomplete="off">
    <label>${L('방 코드 (8자리)','ルームのコード（8文字）')}<input name="code" class="code" required maxlength="12" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" value="${esc(pre)}"></label>
    <p class="note" id="pqMsg" role="status"></p></form>`,
    `<button class="btn" type="submit" form="pqFind">${L('확인','確認')}</button>`+CLOSE());
}
/* 코드로 방을 찾아 들어갈 수 있는지 보고, 되면 미리보기 + 닉네임 창 */
async function askJoin(c){
  if(busy)return;
  if(!$('dlg').open||!$('pqFind'))askCode(showCode(c));
  const msg=t=>{const m=$('pqMsg');if(m)m.textContent=t};
  if(!codeOk(c)){msg(L('코드는 숫자와 영문 대문자 8자리예요. (0·O·1·I 는 쓰지 않아요)','コードは数字と英大文字の8文字です。（0・O・1・I は使いません）'));return}
  msg(L('방을 찾는 중…','ルームを探しています…'));busy=true;let r;
  try{r=await findRoom(c)}catch(e){busy=false;msg(ERR(e));return}
  busy=false;
  if(!r){msg(L('그런 방이 없어요. 코드를 다시 확인해 주세요.','そのルームは見つかりません。コードをもう一度確認してください。'));return}
  if(r.members.includes(st.uid)){$('dlg').close();openRoom(c);return}
  if(r.locked){msg(L('방장이 새 참가를 잠가 둔 방이에요.','オーナーが新規参加を締め切っているルームです。'));return}
  if(r.members.length>=MAXM){msg(L(`이미 ${MAXM}명이 모두 들어간 방이에요.`,`すでに${MAXM}人全員が参加しているルームです。`));return}
  openDlg(`<h3>${L(`‘${esc(r.name)}’에 들어갈까요?`,`「${esc(r.name)}」に参加しますか？`)}</h3><p class="note">${esc(period(r))} · ${r.members.length}/${MAXM}${L('명','人')} · ${L('방장','オーナー')} ${esc(r.nicks[r.owner]||'')}</p>
    <ul class="pmem">${r.members.map(u=>`<li>${esc(r.nicks[u])}</li>`).join('')}</ul>
    <form id="pqJoin" class="pform" autocomplete="off" data-code="${esc(c)}">${nickField(getNick())}
    <p class="note">${L('들어가면 이 방 멤버끼리 서로의 닉네임, 도장, 한마디를 볼 수 있어요.','参加すると、このルームのメンバー同士でニックネーム・スタンプ・ひとことが見られます。')}</p></form>`,
    `<button class="btn" type="submit" form="pqJoin">${L('참가','参加')}</button>`+CLOSE());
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
  const row=(p,sub)=>{const on=mine.has(p.id);return `<li><button type="button" data-pick="${esc(p.id)}"${on?' disabled':''}>${dot(p.cls)}<b>${esc(p.ko)}</b> <span class="note">${esc(sub??p.dest)}</span>${on?` <small>${L('찍음','押した')}</small>`:''}</button></li>`};
  if(!n&&pickCls)return tripsOf(pickCls).map((t,_,ts)=>{const ps=t.places.map(p=>by.get(p.id)).filter(Boolean);
    return ps.length?`<li class="pick-h pick-trip">${esc(destIn(t,ts))}${KIND[t.kind]?' · '+KIND[t.kind]:''}</li>`+ps.map(p=>row(p,p.area)).join(''):''}).join('')||`<li class="note pick-h">${L('이 반에는 장소가 없어요.','この班には場所がありません。')}</li>`;
  let list,head='';
  if(n)list=idx.filter(p=>normQ(p.ko+' '+p.jp+' '+p.dest+' '+p.area).includes(n)).slice(0,40);
  else{list=visitRows().map(([,,id])=>by.get(id)).filter(Boolean).slice(0,15);head=list.length?`<li class="note pick-h">${L('내 스탬프북에서 최근에 찍은 곳 · 반을 누르면 반별 목록','自分のスタンプブックで最近押した場所・班を押すと班ごとの一覧')}</li>`:''}
  if(!list.length)return `<li class="note pick-h">${n?L('맞는 장소가 없어요. 아래에서 직접 적어 찍을 수 있어요.','合う場所がありません。下で直接入力して押せます。'):L('반을 누르거나 장소·연수지 이름으로 찾아보세요.','班を押すか、場所・研修地の名前で探してください。')}</li>`;
  return head+list.map(p=>row(p)).join('');
}
function askPick(){
  justIn=new Set();pickCls='';
  openDlg(`<h3>${L('장소 찍기','スタンプを押す')}</h3><form id="pqPick" class="pform" autocomplete="off">
    <label>${L('날짜','日付')}<input type="date" name="d" value="${esc(defaultDay(P.room))}"></label>
    <div class="pick-cls" role="group" aria-label="${L('반별로 보기','班ごとに見る')}">${CLS.map(c=>`<button type="button" class="chip" data-pc="${c.id}" style="${clsVars(c.id)}" aria-pressed="false">${esc(c.ko)}</button>`).join('')}</div>
    <input type="search" name="q" placeholder="${L('장소·연수지 이름으로 찾기','場所・研修地の名前で探す')}" aria-label="${L('장소 찾기','場所を探す')}" autofocus>
    <ul class="pick" id="pqList">${pickList('')}</ul>
    <details><summary>${L('목록에 없는 장소 직접 적기','一覧にない場所を直接入力')}</summary><div class="pform" style="margin-top:8px">
      <input name="ko" maxlength="60" placeholder="${L('장소 이름','場所の名前')}" aria-label="${L('장소 이름','場所の名前')}"><input name="area" maxlength="100" placeholder="${L('지역 (선택)','地域（任意）')}" aria-label="${L('지역','地域')}">
      <button class="btn" type="submit">${L('이 장소 찍기','この場所に押す')}</button></div></details>
    <p class="note">${P.mirror?L('공식 장소는 내 스탬프북에도 같이 찍혀요. (방에서 끌 수 있어요)','公式の場所は自分のスタンプブックにも押されます。（ルームでオフにできます）'):L('내 스탬프북에는 찍지 않아요.','自分のスタンプブックには押しません。')}</p></form>`,CLOSE());
}
function stampPick(pl,d){
  run(async()=>{const mi=await stamp(pl,d);justIn.add(pl.id);const q=document.querySelector('#pqPick [name=q]');if($('pqList'))$('pqList').innerHTML=pickList(q?q.value:'');return mi},
    mi=>L(`‘${pl.ko}’ 도장을 찍었어요.`,`「${pl.ko}」にスタンプを押しました。`)+(mi?L(' 내 스탬프북에도 찍었어요.',' 自分のスタンプブックにも押しました。'):''));
}

/* ---------- 창: 내 기록에서 가져오기 ---------- */
function askImport(){
  const r=P.room,by=new Map(placeIndex().map(p=>[p.id,p]));
  const mine=new Set(P.items.filter(x=>x.by.includes(st.uid)).map(x=>x.id));
  const all=visitRows().filter(([,,id])=>by.has(id)&&!mine.has(id));
  const rows=r.start||r.end?all.filter(([,v])=>inPeriod(v.d,r)):all;
  const per=r.start||r.end,H3=`<h3>${L('내 기록에서 가져오기','自分の記録から取り込む')}</h3>`;
  if(!rows.length){openDlg(H3+`<p class="empty">${per?L(`방 기간(${esc(period(r))})에 내 스탬프북에서 찍은 곳 중에 가져올 곳이 없어요.`,`ルームの期間（${esc(period(r))}）に自分のスタンプブックで押した場所のうち、取り込める場所はありません。`):L('내 스탬프북에서 찍은 곳 중에 가져올 곳이 없어요.','自分のスタンプブックで押した場所のうち、取り込める場所はありません。')}${all.length&&rows!==all?L(' 방 설정에서 기간을 고치면 다른 날 기록도 가져올 수 있어요.',' ルーム設定で期間を直すと、ほかの日の記録も取り込めます。'):''}</p>`,CLOSE());return}
  const pre=!!(r.start||r.end);
  openDlg(H3+`<p class="note">${per?L(`방 기간(${esc(period(r))})에 내 스탬프북에서 찍은 곳이에요.`,`ルームの期間（${esc(period(r))}）に自分のスタンプブックで押した場所です。`):L('내 스탬프북에서 찍은 곳이에요.','自分のスタンプブックで押した場所です。')} ${L('고른 곳을 내 기록의 날짜 그대로 이 방에 찍어요. 메모와 사진은 가져오지 않아요.','選んだ場所を、自分の記録の日付のままこのルームに押します。メモと写真は取り込みません。')}</p>
    <form id="pqImport"><ul class="pick checks">${rows.map(([,v,id])=>{const p=by.get(id);return `<li><label><input type="checkbox" name="pid" value="${esc(id)}"${pre?' checked':''}>${dot(p.cls)}<b>${esc(p.ko)}</b> <span class="note">${esc(fmt(v.d)||L('날짜 없음','日付なし'))}</span></label></li>`}).join('')}</ul></form>`,
    `<button class="btn" type="submit" form="pqImport">${L('가져오기','取り込む')}</button>`+CLOSE());
}

/* ---------- 창: 초대 ---------- */
function inviteText(r){const u=`${location.origin+location.pathname}#join=${r.id}`;return L(`18TRIP 스탬프북 👥 페어 연수 타임라인 ‘${r.name}’에 초대해요.\n코드: ${showCode(r.id)}\n${u}`,`18TRIP スタンプブック 👥 ペア研修タイムライン「${r.name}」に招待します。\nコード：${showCode(r.id)}\n${u}`)}
function showInvite(){
  const r=P.room;
  openDlg(`<h3>${L('초대하기','招待する')}</h3><p class="bigcode code">${showCode(r.id)}</p>
    <p class="note">${L('같이 간 주임에게 코드나 초대 문구를 보내 주세요. 링크를 열고 로그인하면 바로 참가 창이 떠요. 코드를 아는 사람은 누구나 들어올 수 있으니, 다 모이면 방 설정에서 잠가 두는 걸 추천해요.','一緒に行った主任に、コードか招待文を送ってください。リンクを開いてログインすると、すぐに参加画面が出ます。コードを知っている人は誰でも参加できるので、全員そろったらルーム設定で締め切るのがおすすめです。')}${r.locked?` <b>${L('지금은 잠겨 있어서 새로 들어올 수 없어요.','いまは締め切っているため、新しく参加できません。')}</b>`:''}</p>
    <textarea id="pqInv" readonly rows="3" aria-label="${L('초대 문구','招待文')}">${esc(inviteText(r))}</textarea>`,
    `<button class="btn" type="button" data-pq="copyinv">${L('초대 문구 복사','招待文をコピー')}</button><button class="btn ghost" type="button" data-pq="copycode">${L('코드만 복사','コードだけコピー')}</button>`+CLOSE());
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast(L('복사되었습니다.','コピーしました。'),null,'lime')}
  catch(e){const t=$('pqInv');if(t){t.focus();t.select()}toast(L('복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.','コピーできませんでした。文章を長押しして直接コピーしてください。'),null)}
}

/* ---------- 창: 설정 ---------- */
function askSettings(){
  const r=P.room,me=st.uid;
  if(r.owner===me){
    const others=r.members.filter(u=>u!==me);
    openDlg(`<h3>${L('방 설정','ルーム設定')}</h3><form id="pqEdit" class="pform" autocomplete="off">
      <label>${L('방 이름','ルーム名')}<input name="name" required maxlength="${NAME_MAX}" value="${esc(r.name)}"></label>${dates(r.start,r.end)}${nickField(r.nicks[me],L('내 닉네임','ニックネーム'))}
      <label class="check"><input type="checkbox" name="locked"${r.locked?' checked':''}> ${L('새 참가 잠그기 (코드가 있어도 못 들어와요)','新規参加を締め切る（コードがあっても参加できません）')}</label>
      <button class="btn" type="submit">${L('저장','保存')}</button></form>
      ${others.length?`<h4>${L('멤버 내보내기','メンバーを退出させる')}</h4><ul class="pmem kick">${others.map(u=>`<li>${esc(r.nicks[u])} <button class="btn ghost" type="button" data-kick="${esc(u)}">${L('내보내기','退出させる')}</button></li>`).join('')}</ul><p class="note">${L('내보낸 멤버가 찍은 도장과 한마디는 ‘나간 주임’으로 남아요.','退出させたメンバーのスタンプとひとことは「退出した主任」として残ります。')}</p>`:''}
      <h4>${L('방 삭제','ルームを削除')}</h4><p class="note">${L('방과 타임라인이 모든 멤버에게서 사라지고 되돌릴 수 없어요. 각자의 스탬프북 기록은 그대로예요. 방장은 방을 나가는 대신 지울 수 있어요.','ルームとタイムラインが全メンバーから消え、元に戻せません。それぞれのスタンプブックの記録はそのままです。オーナーは退出する代わりにルームを削除できます。')}</p>
      <p><button class="btn ghost danger" type="button" data-pq="delete">${L('방 삭제','ルームを削除')}</button></p>`,CLOSE());
  }else{
    openDlg(`<h3>${L('내 설정','自分の設定')}</h3><form id="pqNick" class="pform" autocomplete="off">${nickField(r.nicks[me],L('내 닉네임','ニックネーム'))}<button class="btn" type="submit">${L('저장','保存')}</button></form>
      <h4>${L('방 나가기','ルームから退出')}</h4><p class="note">${L('나가면 이 방이 내 목록에서 사라지고, 다시 들어오려면 코드가 필요해요.','退出するとこのルームが一覧から消え、もう一度参加するにはコードが必要です。')}</p>
      <label class="check"><input type="checkbox" id="pqWipe"> ${L('내가 찍은 도장과 한마디도 지우기 (안 고르면 ‘나간 주임’으로 남아요)','自分のスタンプとひとことも消す（選ばないと「退出した主任」として残ります）')}</label>
      <p><button class="btn ghost danger" type="button" data-pq="leave">${L('방 나가기','ルームから退出')}</button></p>`,CLOSE());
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
  if(kb&&P.room){const u=kb.dataset.kick,n=P.room.nicks[u]||'';if(!confirm(L(`${n}님을 이 방에서 내보낼까요?`,`${n}さんをこのルームから退出させますか？`)))return;$('dlg').close();run(()=>kick(u),L(`${n}님을 내보냈어요.`,`${n}さんを退出させました。`));return}
  const b=e.target.closest('button[data-pq]');if(!b)return;const r=P.room;
  if(b.dataset.pq==='copyinv'&&r)copy(inviteText(r));
  else if(b.dataset.pq==='copycode'&&r)copy(showCode(r.id));
  else if(b.dataset.pq==='delete'&&r){
    if(!confirm(L(`‘${r.name}’ 방을 지울까요? 모든 멤버의 타임라인에서 사라지고 되돌릴 수 없어요.`,`「${r.name}」を削除しますか？全メンバーのタイムラインから消え、元に戻せません。`)))return;
    const name=r.name;$('dlg').close();run(deleteRoom,L(`‘${name}’ 방을 지웠어요.`,`「${name}」を削除しました。`)).then(rerender);
  }else if(b.dataset.pq==='leave'&&r){
    const wipe=!!($('pqWipe')&&$('pqWipe').checked),name=r.name;
    if(!confirm(L(`‘${name}’ 방에서 나갈까요?`,`「${name}」から退出しますか？`)+(wipe?L(' 내가 찍은 도장과 한마디도 지워요.',' 自分のスタンプとひとことも消します。'):'')))return;
    $('dlg').close();run(()=>leaveRoom(wipe),L(`‘${name}’ 방에서 나왔어요.`,`「${name}」から退出しました。`)).then(rerender);
  }
}
const val=(f,k)=>(f[k]&&f[k].value||'').trim();
function dlgSubmit(e){
  const f=e.target,id=f.getAttribute('id')||'';if(!/^pq/.test(id))return;e.preventDefault();   // f.id 는 이름이 id 인 칸에 가려질 수 있어서
  const bad=(t)=>{toast(t,null);return true};
  const datesBad=()=>{const a=val(f,'start'),b=val(f,'end');return a&&b&&b<a&&bad(L('마지막 날이 시작일보다 빨라요.','最終日が開始日より前になっています。'))};
  if(id==='pqNew'){
    const name=val(f,'name'),nick=val(f,'nick');if(!name||!nick||datesBad())return;
    setNick(nick);
    run(async()=>{const c=await createRoom({name,start:val(f,'start'),end:val(f,'end'),nick});$('dlg').close();openRoom(c);await loadRooms();return c},null)
      .then(ok=>{if(ok&&P.cur){toast(L(`‘${name}’ 방을 만들었어요.`,`「${name}」を作りました。`),null);waitRoom(showInvite)}});
  }else if(id==='pqFind'){
    askJoin(normCode(val(f,'code')));
  }else if(id==='pqJoin'){
    const c=f.dataset.code,nick=val(f,'nick');if(!codeOk(c)||!nick)return;
    setNick(nick);
    run(async()=>{await joinRoom(c,nick);$('dlg').close();openRoom(c);await loadRooms()},L('방에 들어왔어요. 같이 도장을 찍어 보세요.','ルームに参加しました。一緒にスタンプを押してみてください。'));
  }else if(id==='pqPick'){
    const ko=val(f,'ko');if(!ko)return;   // 검색 칸에서 Enter 는 무시
    stampPick({id:newPlaceId(),ko,jp:'',area:val(f,'area'),dest:'',cls:''},f.d.value);f.ko.value='';f.area.value='';
  }else if(id==='pqImport'){
    const ids=[...f.querySelectorAll('[name=pid]:checked')].map(x=>x.value);if(!ids.length)return bad(L('가져올 곳을 골라 주세요.','取り込む場所を選んでください。'));
    const by=new Map(placeIndex().map(p=>[p.id,p]));
    run(async()=>{let n=0;for(const i of ids){const p=by.get(i),v=st.S.visits[i];if(p&&v){await stamp(p,v.d);n++}}$('dlg').close();return n},n=>L(`${n}곳을 가져왔어요.`,`${n}か所を取り込みました。`));
  }else if(id==='pqEdit'){
    const r=P.room;if(!r)return;const name=val(f,'name'),nick=val(f,'nick');if(!name||!nick||datesBad())return;
    const p={},now={name,start:val(f,'start'),end:val(f,'end'),locked:f.locked.checked,nick};
    for(const k of ['name','start','end','locked'])if(now[k]!==r[k])p[k]=now[k];
    if(nick!==r.nicks[st.uid])p.nick=nick;
    if(!Object.keys(p).length){$('dlg').close();return}
    run(async()=>{await editRoom(p);$('dlg').close()},L('방 설정을 저장했어요.','ルーム設定を保存しました。'));
  }else if(id==='pqNick'){
    const nick=val(f,'nick');if(!nick)return;
    run(async()=>{await renameMe(nick);$('dlg').close()},L('닉네임을 바꿨어요.','ニックネームを変えました。'));
  }
}
/* 방을 연 직후 방 문서가 도착하면 한 번 (예: 만들자마자 초대 창) */
function waitRoom(fn,n=0){if(P.room)fn();else if(P.cur&&n<40)setTimeout(()=>waitRoom(fn,n+1),50)}

/* 타임라인 이미지에 넣을 줄: [[장소, 연수지 모양], 기록 모양] (방문 타임라인 이미지와 같은 그리기) */
function imageRows(){
  const r=P.room;
  return pairRows().map(loc).map(x=>[[{ko:x.ko,jp:x.jp&&x.jp!==x.ko?x.jp:''},{dest:x.dest||L('방에서 직접 적은 장소','ルームで直接入力した場所'),cls:[x.cls||'none']}],   // 반이 없는 곳은 회색 점
    {d:x.d,lines:[L('찍은 주임: ','押した主任: ')+x.by.map(u=>nickOf(r,u)).join(', ')].concat(Object.entries(x.memos).map(([u,m])=>nickOf(r,u)+': '+m))}]);
}
