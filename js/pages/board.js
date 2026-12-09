// 건의·후기함: 세계 지도에 비행기를 띄워 180자 메모, 타임라인, 따봉
import {$,esc} from '../core/dom.js';
import {connect} from '../core/firebase.js';
import {fmtDate} from '../core/format.js';
import {accountUI,errMsg,getNick,setNick,toast} from '../core/ui.js';
import {WORLD} from '../data/maps/world.js';
import {PLANE} from '../features/icons.js';
import {likeHtml,toggleLike} from '../features/likes.js';
import {WORLD_W,graticule,svgPoint,toLL,toXY} from '../features/worldmap.js';

document.querySelectorAll('.key path').forEach(p=>p.setAttribute('d',PLANE));
const KIND={idea:'건의',review:'후기'},MAX=180;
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
    return `<g class="pl ${x.kind==='review'?'review':'idea'}${mine(x)?' mine':''}${show?'':' dim'}" data-id="${esc(x.id)}" transform="translate(${px.toFixed(1)} ${py.toFixed(1)})" tabindex="${show?0:-1}" role="button" aria-label="${KIND[x.kind]||'건의'}: ${esc(x.text.slice(0,30))}"><circle class="hit" r="${13*s}"/><path d="${PLANE}" transform="rotate(${rot(x.id)}) scale(${.9*s})"/></g>`}).join('');
  if(S.pending){const [px,py]=toXY(S.pending.lon,S.pending.lat);$('ghost').innerHTML=`<g class="ghost" transform="translate(${px} ${py})"><path d="${PLANE}" transform="scale(${1.1*s})"/></g>`}else $('ghost').innerHTML='';
}
function drawList(){
  if(S.err){$('list').innerHTML=`<li class="empty">${esc(S.err)}</li>`;return}
  if(!S.items){$('list').innerHTML='<li class="empty">불러오는 중…</li>';return}
  const list=sorted().filter(x=>S.filter==='all'||S.filter===x.kind);
  $('list').innerHTML=list.length?list.map(x=>{const ed=x.edited&&x.edited-x.at>60000;return `<li class="item"><time>${fmtDate(x.at)||'방금'}${ed?'<small>수정됨</small>':''}</time>
    <div><button class="open" type="button" data-open="${esc(x.id)}"><span class="tag k-${x.kind==='review'?'review':'idea'}">${KIND[x.kind]||'건의'}</span><p>${esc(x.text)}</p><p class="who">${esc(x.nick||'익명 주임')}</p></button><div class="acts">${likeHtml(x,S.uid)}</div></div></li>`}).join(''):'<li class="empty">아직 비행기가 없어요. 지도를 눌러 첫 비행기를 띄워 주세요!</li>';
}
function render(){
  document.querySelectorAll('#filter button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===S.filter));
  const n=S.items?S.items.length:0,i=S.items?S.items.filter(x=>x.kind!=='review').length:0;
  $('sum').textContent=S.err?'':S.items?`비행기 ${n}대 · 건의 ${i} · 후기 ${n-i}`:'불러오는 중…';
  $('loginHint').textContent=S.uid?'지도를 누르면 그 자리에 비행기를 띄울 수 있어요.':'Google로 로그인하면 비행기를 띄울 수 있어요.';
  drawPlanes();drawList();
}
addEventListener('resize',()=>{clearTimeout(render._t);render._t=setTimeout(drawPlanes,150)});

function openView(id){
  const x=(S.items||[]).find(v=>v.id===id);if(!x)return;
  $('view').dataset.id=x.id;
  const ed=x.edited&&x.edited-x.at>60000;
  $('viewBody').innerHTML=`<span class="tag k-${x.kind==='review'?'review':'idea'}" id="viewTitle">${KIND[x.kind]||'건의'}</span><p>${esc(x.text)}</p><p class="who">${esc(x.nick||'익명 주임')} · ${fmtDate(x.at)||'방금'}${ed?' (수정됨)':''}</p>`;
  $('viewAct').innerHTML=likeHtml(x,S.uid)+(mine(x)?`<button class="btn ghost" type="button" data-edit="${esc(x.id)}">수정</button>`:'')+(canDel(x)?`<button class="btn danger" type="button" data-del="${esc(x.id)}">삭제</button>`:'')+'<button class="btn" type="button" data-close>닫기</button>';
  if(!$('view').open)$('view').showModal();
}

/* 지도 누르기: 비행기면 메모 보기, 빈 곳이면 새 비행기 */
svg.addEventListener('click',e=>{
  const pl=e.target.closest('.pl');if(pl){openView(pl.dataset.id);return}
  if(!api)return;
  if(!S.uid){toast('Google로 로그인하면 비행기를 띄울 수 있어요.');return}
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
  $('formTitle').textContent=x?'메모 수정하기':'비행기 띄우기';$('saveBtn').textContent=x?'수정하기':'띄우기';
  F.text.value=x?x.text:'';F.nick.value=x?x.nick||'':getNick();F.kind.value=x?(x.kind==='review'?'review':'idea'):'idea';upd();
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}
  F.text.focus();
}
dlg.addEventListener('close',()=>{if(S.pending){S.pending=null;drawPlanes()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close()});

F.addEventListener('submit',async e=>{
  e.preventDefault();if(!S.uid||!api)return;
  const d={kind:F.kind.value==='review'?'review':'idea',text:F.text.value.trim(),nick:F.nick.value.trim()};
  if(!d.text){toast('메모를 적어 주세요.');F.text.focus();return}
  if(d.text.length>MAX){toast(`메모는 ${MAX}자까지예요.`);return}
  const btn=$('saveBtn');btn.disabled=true;
  try{
    if(S.editing){
      await api.update('feedback',S.editing.id,d);
      Object.assign(S.items.find(v=>v.id===S.editing.id),d,{edited:Date.now()});toast('수정했어요.');
    }else{
      const pos=S.pending;if(!pos)throw {code:'no-pos'};
      const id=await api.add('feedback',{...d,lon:pos.lon,lat:pos.lat,uid:S.uid});
      S.items.push({id,...d,lon:pos.lon,lat:pos.lat,uid:S.uid,at:Date.now()});toast('비행기를 띄웠어요. 고마워요!');
    }
    setNick(d.nick);S.pending=null;dlg.close();render();
  }catch(err){toast(err&&err.code==='no-pos'?'지도를 눌러 자리를 먼저 골라 주세요.':errMsg(err))}
  finally{btn.disabled=false}
});

$('viewAct').addEventListener('click',async e=>{
  const l=e.target.closest('[data-like]');if(l){likeOf(l.dataset.like);return}
  const ed=e.target.closest('[data-edit]');if(ed){const x=S.items.find(v=>v.id===ed.dataset.edit);$('view').close();if(x&&mine(x))openForm(x);return}
  const dl=e.target.closest('[data-del]');if(dl){
    const x=S.items.find(v=>v.id===dl.dataset.del);if(!x||!canDel(x))return;
    if(!confirm('이 메모를 지울까요? 되돌릴 수 없어요.'))return;
    try{await api.del('feedback',x.id);S.items=S.items.filter(v=>v.id!==x.id);$('view').close();render();toast('지웠어요.')}
    catch(err){toast(errMsg(err))}
  }
});

render();
try{
  api=await connect();
  const draw=accountUI($('acct'),api,S);draw();
  api.onUser(u=>{S.uid=u?u.uid:null;draw();render()});
  try{S.items=(await api.list('feedback',{order:'at',limit:500})).filter(x=>typeof x.lon==='number'&&typeof x.lat==='number'&&typeof x.text==='string')}
  catch(e){S.err=/permission/.test(e&&e.code||'')?'아직 건의함을 준비하고 있어요. (보안 규칙 적용 전)':'메모를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'}
  render();
}catch(e){S.err='건의함에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';render()}
