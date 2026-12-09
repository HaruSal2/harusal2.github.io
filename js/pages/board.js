// 건의·후기함: 세계 지도에 비행기를 띄워 180자 메모, 타임라인, 따봉
import {$,esc} from '../core/dom.js';
import {connect} from '../core/firebase.js';
import {fmtDate} from '../core/format.js';
import {t as L} from '../core/i18n.js';
import {accountUI,anon,errMsg,getNick,setNick,toast} from '../core/ui.js';
import {WORLD} from '../data/maps/world.js';
import {PLANE} from '../features/icons.js';
import {likeHtml,toggleLike} from '../features/likes.js';
import {WORLD_W,graticule,svgPoint,toLL,toXY} from '../features/worldmap.js';

document.querySelectorAll('.key path').forEach(p=>p.setAttribute('d',PLANE));
const KIND={idea:L('건의','ご意見'),review:L('후기','感想')},MAX=180;
const S={uid:null,items:null,err:'',filter:'all',editing:null,pending:null};
let api=null;
const rot=id=>{let h=0;for(const ch of String(id))h=(h*31+ch.charCodeAt(0))>>>0;return h%360};
const mine=x=>S.uid&&x.uid===S.uid;
const canDel=x=>mine(x)||(S.uid&&api&&S.uid===api.admin);
const sorted=()=>(S.items||[]).slice().sort((a,b)=>(b.at||0)-(a.at||0));

const svg=$('map');
svg.setAttribute('viewBox',WORLD.viewBox);
svg.innerHTML=`<path class="grid" d="${graticule()}"/><path class="land" d="${WORLD.d}"/><g id="planes"></g><g id="ghost"></g>`;

const scale=()=>{const w=svg.getBoundingClientRect().width||WORLD_W;return Math.max(.8,Math.min(1.6,820/w))};
function drawPlanes(){
  const s=scale(),list=sorted().reverse();
  $('planes').innerHTML=list.map(x=>{const [px,py]=toXY(x.lon,x.lat);const show=S.filter==='all'||S.filter===x.kind;
    return `<g class="pl ${x.kind==='review'?'review':'idea'}${mine(x)?' mine':''}${show?'':' dim'}" data-id="${esc(x.id)}" transform="translate(${px.toFixed(1)} ${py.toFixed(1)})" tabindex="${show?0:-1}" role="button" aria-label="${KIND[x.kind]||KIND.idea}: ${esc(x.text.slice(0,30))}"><circle class="hit" r="${13*s}"/><path d="${PLANE}" transform="rotate(${rot(x.id)}) scale(${.9*s})"/></g>`}).join('');
  if(S.pending){const [px,py]=toXY(S.pending.lon,S.pending.lat);$('ghost').innerHTML=`<g class="ghost" transform="translate(${px} ${py})"><path d="${PLANE}" transform="scale(${1.1*s})"/></g>`}else $('ghost').innerHTML='';
}
function drawList(){
  if(S.err){$('list').innerHTML=`<li class="empty">${esc(S.err)}</li>`;return}
  if(!S.items){$('list').innerHTML=`<li class="empty">${L('불러오는 중…','読み込み中…')}</li>`;return}
  const list=sorted().filter(x=>S.filter==='all'||S.filter===x.kind);
  $('list').innerHTML=list.length?list.map(x=>{const ed=x.edited&&x.edited-x.at>60000;return `<li class="item"><time>${fmtDate(x.at)||L('방금','たった今')}${ed?`<small>${L('수정됨','編集済み')}</small>`:''}</time>
    <div><button class="open" type="button" data-open="${esc(x.id)}"><span class="tag k-${x.kind==='review'?'review':'idea'}">${KIND[x.kind]||KIND.idea}</span><p>${esc(x.text)}</p><p class="who">${esc(x.nick||anon())}</p></button><div class="acts">${likeHtml(x,S.uid)}</div></div></li>`}).join(''):`<li class="empty">${L('아직 비행기가 없어요. 지도를 눌러 첫 비행기를 띄워 주세요!','まだ飛行機がありません。地図を押して、最初の飛行機を飛ばしてください！')}</li>`;
}
function render(){
  document.querySelectorAll('#filter button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===S.filter));
  const n=S.items?S.items.length:0,i=S.items?S.items.filter(x=>x.kind!=='review').length:0;
  $('sum').textContent=S.err?'':S.items?L(`비행기 ${n}대 · 건의 ${i} · 후기 ${n-i}`,`飛行機 ${n}機・ご意見 ${i}・感想 ${n-i}`):L('불러오는 중…','読み込み中…');
  $('loginHint').textContent=S.uid?L('지도를 누르면 그 자리에 비행기를 띄울 수 있어요.','地図を押すと、その場所に飛行機を飛ばせます。'):L('Google로 로그인하면 비행기를 띄울 수 있어요.','Googleでログインすると、飛行機を飛ばせます。');
  drawPlanes();drawList();
}
addEventListener('resize',()=>{clearTimeout(render._t);render._t=setTimeout(drawPlanes,150)});

function openView(id){
  const x=(S.items||[]).find(v=>v.id===id);if(!x)return;
  $('view').dataset.id=x.id;
  const ed=x.edited&&x.edited-x.at>60000;
  $('viewBody').innerHTML=`<span class="tag k-${x.kind==='review'?'review':'idea'}" id="viewTitle">${KIND[x.kind]||KIND.idea}</span><p>${esc(x.text)}</p><p class="who">${esc(x.nick||anon())} · ${fmtDate(x.at)||L('방금','たった今')}${ed?L(' (수정됨)','（編集済み）'):''}</p>`;
  $('viewAct').innerHTML=likeHtml(x,S.uid)+(mine(x)?`<button class="btn ghost" type="button" data-edit="${esc(x.id)}">${L('수정','編集')}</button>`:'')+(canDel(x)?`<button class="btn danger" type="button" data-del="${esc(x.id)}">${L('삭제','削除')}</button>`:'')+`<button class="btn" type="button" data-close>${L('닫기','閉じる')}</button>`;
  if(!$('view').open)$('view').showModal();
}

/* 지도 누르기: 비행기면 메모 보기, 빈 곳이면 새 비행기 */
svg.addEventListener('click',e=>{
  const pl=e.target.closest('.pl');if(pl){openView(pl.dataset.id);return}
  if(!api)return;
  if(!S.uid){toast(L('Google로 로그인하면 비행기를 띄울 수 있어요.','Googleでログインすると、飛行機を飛ばせます。'));return}
  const p=svgPoint(svg,e);
  const [lon,lat]=toLL(p.x,p.y);S.pending={lon:Math.round(lon*100)/100,lat:Math.round(lat*100)/100};drawPlanes();openForm(null);
});
svg.addEventListener('keydown',e=>{const pl=e.target.closest('.pl');if(pl&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openView(pl.dataset.id)}});
const likeOf=id=>{const x=(S.items||[]).find(v=>v.id===id);if(x)toggleLike(api,'feedback',x,S.uid,()=>{drawList();if($('view').open&&$('view').dataset.id===x.id)openView(x.id)})};
$('list').addEventListener('click',e=>{const l=e.target.closest('[data-like]');if(l){likeOf(l.dataset.like);return}const b=e.target.closest('[data-open]');if(b)openView(b.dataset.open)});
$('filter').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){S.filter=b.dataset.f;render()}});

const F=$('form'),dlg=$('dlg');
const upd=()=>{const n=F.text.value.length,c=document.querySelector('[data-count=text]');c.textContent=`${n} / ${MAX}`;c.classList.toggle('over',n>MAX)};
F.text.addEventListener('input',upd);
function openForm(x){
  S.editing=x||null;F.reset();
  $('formTitle').textContent=x?L('메모 수정하기','メモを編集'):L('비행기 띄우기','飛行機を飛ばす');$('saveBtn').textContent=x?L('수정하기','編集する'):L('띄우기','飛ばす');
  F.text.value=x?x.text:'';F.nick.value=x?x.nick||'':getNick();F.kind.value=x?(x.kind==='review'?'review':'idea'):'idea';upd();
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}
  F.text.focus();
}
dlg.addEventListener('close',()=>{if(S.pending){S.pending=null;drawPlanes()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close()});

F.addEventListener('submit',async e=>{
  e.preventDefault();if(!S.uid||!api)return;
  const d={kind:F.kind.value==='review'?'review':'idea',text:F.text.value.trim(),nick:F.nick.value.trim()};
  if(!d.text){toast(L('메모를 적어 주세요.','メモを書いてください。'));F.text.focus();return}
  if(d.text.length>MAX){toast(L(`메모는 ${MAX}자까지예요.`,`メモは${MAX}文字までです。`));return}
  const btn=$('saveBtn');btn.disabled=true;
  try{
    if(S.editing){
      await api.update('feedback',S.editing.id,d);
      Object.assign(S.items.find(v=>v.id===S.editing.id),d,{edited:Date.now()});toast(L('수정했어요.','編集しました。'));
    }else{
      const pos=S.pending;if(!pos)throw {code:'no-pos'};
      const id=await api.add('feedback',{...d,lon:pos.lon,lat:pos.lat,uid:S.uid});
      S.items.push({id,...d,lon:pos.lon,lat:pos.lat,uid:S.uid,at:Date.now()});toast(L('비행기를 띄웠어요. 고마워요!','飛行機を飛ばしました。ありがとうございます！'));
    }
    setNick(d.nick);S.pending=null;dlg.close();render();
  }catch(err){toast(err&&err.code==='no-pos'?L('지도를 눌러 자리를 먼저 골라 주세요.','先に地図を押して場所を選んでください。'):errMsg(err))}
  finally{btn.disabled=false}
});

$('viewAct').addEventListener('click',async e=>{
  const l=e.target.closest('[data-like]');if(l){likeOf(l.dataset.like);return}
  const ed=e.target.closest('[data-edit]');if(ed){const x=S.items.find(v=>v.id===ed.dataset.edit);$('view').close();if(x&&mine(x))openForm(x);return}
  const dl=e.target.closest('[data-del]');if(dl){
    const x=S.items.find(v=>v.id===dl.dataset.del);if(!x||!canDel(x))return;
    if(!confirm(L('이 메모를 지울까요? 되돌릴 수 없어요.','このメモを削除しますか？元に戻せません。')))return;
    try{await api.del('feedback',x.id);S.items=S.items.filter(v=>v.id!==x.id);$('view').close();render();toast(L('지웠어요.','削除しました。'))}
    catch(err){toast(errMsg(err))}
  }
});

render();
try{
  api=await connect();
  const draw=accountUI($('acct'),api,S);draw();
  api.onUser(u=>{S.uid=u?u.uid:null;draw();render()});
  try{S.items=(await api.list('feedback',{order:'at',limit:500})).filter(x=>typeof x.lon==='number'&&typeof x.lat==='number'&&typeof x.text==='string')}
  catch(e){S.err=/permission/.test(e&&e.code||'')?L('아직 건의함을 준비하고 있어요. (보안 규칙 적용 전)','まだボックスを準備中です。（セキュリティルール適用前）'):L('메모를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.','メモを読み込めませんでした。しばらくしてからもう一度お試しください。')}
  render();
}catch(e){S.err=L('건의함에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.','ボックスに接続できませんでした。しばらくしてからもう一度お試しください。');render()}
