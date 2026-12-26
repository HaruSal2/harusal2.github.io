// 연수지 제보함: 세계 지도(일본·한국 확대)에 장소 제보, 타임라인, 따봉, 관리자 승인 → 승인되면 스탬프북 목록에 들어감
import {$,esc} from '../core/dom.js?v=3cd7ce14';
import {connect} from '../core/firebase.js?v=3cd7ce14';
import {fmtDate} from '../core/format.js?v=3cd7ce14';
import {t as L} from '../core/i18n.js?v=3cd7ce14';
import {accountUI,anon,errMsg,getNick,setNick,toast} from '../core/ui.js?v=3cd7ce14';
import {CLS as C0} from '../data/classes.js?v=3cd7ce14';
import {EASIA} from '../data/maps/easia.js?v=3cd7ce14';
import {WORLD} from '../data/maps/world.js?v=3cd7ce14';
import {likeCount,likeHtml,toggleLike} from '../features/likes.js?v=3cd7ce14';
import {WORLD_W,graticule,svgPoint,toLL,toXY} from '../features/worldmap.js?v=3cd7ce14';

const CLS=C0.map(c=>[c.id,c.ko,`var(--${c.id})`]);   // 반 이름은 classes.js (일본어 화면이면 일본어 반 이름)
const OKTAG=x=>x.ok?`<span class="tag s-ok">${L('승인됨','承認済み')}</span>`:`<span class="tag s-wait">${L('승인 대기','承認待ち')}</span>`;
const CN=Object.fromEntries(CLS.map(([k,n])=>[k,n])),CC=Object.fromEntries(CLS.map(([k,,c])=>[k,c]));
const PIN='M0,0C-2.4,-4 -6,-7.6 -6,-12A6,6 0 1 1 6,-12C6,-7.6 2.4,-4 0,0Z';
const S={uid:null,items:null,err:'',st:'all',cls:'all',sort:'new',zoom:'world',editing:null,pending:null};
let api=null;
const K=WORLD.k,TOP=WORLD.latTop;
/* 일본·한국 확대 범위 (경도 121~151, 위도 46.5~25.5) */
const EA=[(121+180)*K,(TOP-46.5)*K,30*K,21*K];
const mine=x=>S.uid&&x.uid===S.uid;
const isAdmin=()=>!!(S.uid&&api&&S.uid===api.admin);
const canEdit=x=>mine(x)&&!x.ok;
const canDel=x=>isAdmin()||(mine(x)&&!x.ok);
const shown=x=>(S.st==='all'||(S.st==='ok')===!!x.ok)&&(S.cls==='all'||S.cls===x.cls);
const sorted=()=>(S.items||[]).slice().sort(S.sort==='like'?(a,b)=>likeCount(b)-likeCount(a)||(b.at||0)-(a.at||0):(a,b)=>(b.at||0)-(a.at||0));
const mapUrl=x=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([x.name,x.area].filter(Boolean).join(' '));

document.querySelectorAll('.key .body').forEach(p=>p.setAttribute('d',PIN));
$('cls').innerHTML+=CLS.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('form').cls.innerHTML=`<option value="">${L('반을 골라 주세요','班を選んでください')}</option>`+CLS.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('clsKey').innerHTML=CLS.map(([k,n,c])=>`<span class="key"><i class="sw" style="--k:${c}"></i>${n}</span>`).join(' ');
$('clsKey').className='key';$('clsKey').style.gap='4px 12px';$('clsKey').style.flexWrap='wrap';

const svg=$('map');
const gratEA=[];for(let lon=125;lon<=150;lon+=5){const x=(lon+180)*K;gratEA.push(`M${x} ${EASIA.box[1]}v${EASIA.box[3]}`)}for(let lat=45;lat>=20;lat-=5){const y=(TOP-lat)*K;gratEA.push(`M${EASIA.box[0]} ${y}h${EASIA.box[2]}`)}
svg.innerHTML=`<g id="wLayer"><path class="grid" d="${graticule()}"/><path class="land" d="${WORLD.d}"/></g><g id="eLayer" hidden><path class="grid" d="${gratEA.join('')}"/><path class="land" d="${EASIA.d}"/></g><g id="pins"></g><g id="ghost"></g>`;

function setZoom(z){
  S.zoom=z;const ea=z==='ea';$('mapwrap').dataset.z=z;
  svg.setAttribute('viewBox',ea?EA.map(v=>v.toFixed(2)).join(' '):WORLD.viewBox);
  $('wLayer').toggleAttribute('hidden',ea);$('eLayer').toggleAttribute('hidden',!ea);
  document.querySelectorAll('#zoom button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.z===z));
  drawPins();
}
/* 화면에서 핀이 늘 비슷한 크기로 보이게 */
const unit=()=>{const w=svg.getBoundingClientRect().width||1000,vw=S.zoom==='ea'?EA[2]:WORLD_W;return vw/w*1.3};
function pinSvg(x,u,cls,extra=''){
  const [px,py]=toXY(x.lon,x.lat);
  return `<g class="pin${cls}" ${extra} style="--k:${CC[x.cls]||'var(--mute)'}" transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${u.toFixed(3)})"><circle class="hit" cy="-10" r="11"/><path class="body" d="${PIN}"/><circle class="dot" cy="-12" r="2.2"/></g>`;
}
function drawPins(){
  const u=unit(),list=(S.items||[]).slice().sort((a,b)=>(a.lat||0)<(b.lat||0)?1:-1);
  $('pins').innerHTML=list.map(x=>{const on=shown(x);return pinSvg(x,u,`${x.ok?'':' wait'}${on?'':' dim'}`,`data-id="${esc(x.id)}" tabindex="${on?0:-1}" role="button" aria-label="${esc(CN[x.cls]||'')} ${esc(x.name)}${x.ok?'':L(' (승인 대기)','（承認待ち）')}"`)}).join('');
  $('ghost').innerHTML=S.pending?pinSvg({...S.pending,cls:''},u*1.15,' ghost'):'';
}
function itemHtml(x){
  const ed=x.edited&&x.edited-x.at>60000;
  return `<li class="item"><time>${fmtDate(x.at)||L('방금','たった今')}${ed?`<small>${L('수정됨','編集済み')}</small>`:''}</time><div>
    <button class="open" type="button" data-open="${esc(x.id)}"><span class="tag k-cls" style="--k:${CC[x.cls]}">${esc(CN[x.cls]||'')}</span>${OKTAG(x)}
      <h3>${esc(x.name)}</h3>${x.src?`<p class="src">${esc(x.src)}</p>`:''}${x.area?`<p class="note">${esc(x.area)}</p>`:''}${x.note?`<p>${esc(x.note)}</p>`:''}</button>
    <p class="meta">${likeHtml(x,S.uid)}<span>${esc(x.nick||anon())}</span><a href="${esc(mapUrl(x))}" target="_blank" rel="noopener">${L('구글 지도에서 보기','Googleマップで見る')}</a>${actHtml(x,true)}</p>
  </div></li>`;
}
function actHtml(x,sm){
  const c=sm?' sm':'';
  return (isAdmin()?`<button class="btn${x.ok?' ghost':''}${c}" type="button" data-ok="${esc(x.id)}">${x.ok?L('승인 취소','承認を取り消す'):L('승인하기','承認する')}</button>`:'')+
    (canEdit(x)?`<button class="btn ghost${c}" type="button" data-edit="${esc(x.id)}">${L('수정','編集')}</button>`:'')+
    (canDel(x)?`<button class="btn danger${c}" type="button" data-del="${esc(x.id)}">${L('삭제','削除')}</button>`:'');
}
function drawList(){
  if(S.err){$('list').innerHTML=`<li class="empty">${esc(S.err)}</li>`;$('sum').textContent='';return}
  if(!S.items){$('list').innerHTML=`<li class="empty">${L('불러오는 중…','読み込み中…')}</li>`;return}
  const all=S.items,ok=all.filter(x=>x.ok).length,list=sorted().filter(shown);
  $('sum').textContent=L(`제보 ${all.length}곳 · 승인됨 ${ok} · 승인 대기 ${all.length-ok}`,`投稿 ${all.length}か所・承認済み ${ok}・承認待ち ${all.length-ok}`)+(list.length!==all.length?L(` · 지금 ${list.length}곳 보는 중`,`・いま${list.length}か所を表示中`):'');
  $('list').innerHTML=list.length?list.map(itemHtml).join(''):`<li class="empty">${all.length?L('조건에 맞는 제보가 없어요.','条件に合う投稿はありません。'):L('아직 제보가 없어요. 지도를 눌러 첫 제보를 남겨 주세요!','まだ投稿がありません。地図を押して、最初の投稿をしてください！')}</li>`;
}
function render(){
  document.querySelectorAll('#status button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===S.st));
  $('loginHint').textContent=S.uid?L('지도를 누르면 그 자리에 제보할 수 있어요.','地図を押すと、その場所を投稿できます。'):L('Google로 로그인하면 제보하고 따봉을 누를 수 있어요.','Googleでログインすると、投稿やいいねができます。');
  drawPins();drawList();
}
addEventListener('resize',()=>{clearTimeout(render._t);render._t=setTimeout(drawPins,150)});

function openView(id){
  const x=(S.items||[]).find(v=>v.id===id);if(!x)return;
  const ed=x.edited&&x.edited-x.at>60000;$('view').dataset.id=x.id;
  $('viewBody').innerHTML=`<span class="tag k-cls" style="--k:${CC[x.cls]}">${esc(CN[x.cls]||'')}</span>${OKTAG(x)}
    <h2 id="viewTitle">${esc(x.name)}</h2>${x.src?`<p class="src">${esc(x.src)}</p>`:''}${x.area?`<p class="note">${esc(x.area)}</p>`:''}${x.note?`<p>${esc(x.note)}</p>`:''}
    <p class="meta"><span>${esc(x.nick||anon())} · ${fmtDate(x.at)||L('방금','たった今')}${ed?L(' (수정됨)','（編集済み）'):''}</span><a href="${esc(mapUrl(x))}" target="_blank" rel="noopener">${L('구글 지도에서 보기','Googleマップで見る')}</a></p>`;
  $('viewAct').innerHTML=likeHtml(x,S.uid)+actHtml(x,false)+`<button class="btn ghost" type="button" data-close>${L('닫기','閉じる')}</button>`;
  if(!$('view').open)$('view').showModal();
}

/* 지도 누르기: 핀이면 보기, 빈 곳이면 새 제보 */
svg.addEventListener('click',e=>{
  const pin=e.target.closest('.pin[data-id]');if(pin){openView(pin.dataset.id);return}
  if(!api)return;
  if(!S.uid){toast(L('Google로 로그인하면 제보할 수 있어요.','Googleでログインすると投稿できます。'));return}
  const p=svgPoint(svg,e);
  const [lon,lat]=toLL(p.x,p.y);S.pending={lon:Math.round(lon*1000)/1000,lat:Math.round(lat*1000)/1000};drawPins();openForm(null);
});
svg.addEventListener('keydown',e=>{const pin=e.target.closest('.pin[data-id]');if(pin&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openView(pin.dataset.id)}});
$('zoom').addEventListener('click',e=>{const b=e.target.closest('[data-z]');if(b)setZoom(b.dataset.z)});
$('status').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){S.st=b.dataset.s;render()}});
$('cls').addEventListener('change',()=>{S.cls=$('cls').value;render()});
$('sort').addEventListener('change',()=>{S.sort=$('sort').value;drawList()});

const F=$('form'),dlg=$('dlg');
F.note.addEventListener('input',()=>{document.querySelector('[data-count=note]').textContent=`${F.note.value.length} / 300`});
function openForm(x){
  S.editing=x||null;F.reset();
  $('formTitle').textContent=x?L('제보 수정하기','投稿を編集'):L('장소 제보하기','場所を投稿');$('saveBtn').textContent=x?L('수정하기','編集する'):L('제보하기','投稿する');
  const at=x||S.pending;$('pos').textContent=at?L(`찍은 자리: 북위 ${at.lat.toFixed(2)}°, 동경 ${at.lon.toFixed(2)}°`,`選んだ場所：北緯 ${at.lat.toFixed(2)}°、東経 ${at.lon.toFixed(2)}°`)+(x?L(' (자리는 바꿀 수 없어요)','（場所は変えられません）'):''):'';
  F.cls.value=x?x.cls:(S.cls!=='all'?S.cls:'');F.src.value=x?x.src||'':'';F.name.value=x?x.name:'';F.area.value=x?x.area||'':'';F.note.value=x?x.note||'':'';F.nick.value=x?x.nick||'':getNick();
  F.note.dispatchEvent(new Event('input'));
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}
  (x?F.name:F.cls).focus();
}
dlg.addEventListener('close',()=>{if(S.pending){S.pending=null;drawPins()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close()});

F.addEventListener('submit',async e=>{
  e.preventDefault();if(!S.uid||!api)return;
  const d={cls:F.cls.value,src:F.src.value.trim(),name:F.name.value.trim(),area:F.area.value.trim(),note:F.note.value.trim(),nick:F.nick.value.trim()};
  if(!CN[d.cls]){toast(L('반을 골라 주세요.','班を選んでください。'));F.cls.focus();return}
  if(!d.name){toast(L('장소 이름을 적어 주세요.','場所の名前を書いてください。'));F.name.focus();return}
  const btn=$('saveBtn');btn.disabled=true;
  try{
    if(S.editing){
      await api.update('spots',S.editing.id,d);
      Object.assign(S.items.find(v=>v.id===S.editing.id),d,{edited:Date.now()});toast(L('수정했어요.','編集しました。'));
    }else{
      const pos=S.pending;if(!pos)throw {code:'no-pos'};
      const id=await api.add('spots',{...d,lon:pos.lon,lat:pos.lat,uid:S.uid,ok:false});
      S.items.push({id,...d,lon:pos.lon,lat:pos.lat,uid:S.uid,ok:false,likers:[],at:Date.now()});toast(L('제보했어요. 관리자가 확인하면 스탬프북에 올라가요!','投稿しました。管理者が確認すると、スタンプブックに載ります！'));
    }
    setNick(d.nick);S.pending=null;dlg.close();render();
  }catch(err){toast(err&&err.code==='no-pos'?L('지도를 눌러 자리를 먼저 골라 주세요.','先に地図を押して場所を選んでください。'):errMsg(err))}
  finally{btn.disabled=false}
});

/* 따봉·승인·수정·삭제 (타임라인과 보기 창 공통) */
async function act(e){
  const t=e.target.closest('[data-like],[data-ok],[data-edit],[data-del],[data-open]');if(!t)return;
  const id=t.dataset.like||t.dataset.ok||t.dataset.edit||t.dataset.del||t.dataset.open,x=(S.items||[]).find(v=>v.id===id);if(!x)return;
  const redraw=()=>{render();if($('view').open&&$('view').dataset.id===x.id)openView(x.id)};
  if(t.dataset.open){openView(id);return}
  if(t.dataset.like){toggleLike(api,'spots',x,S.uid,redraw);return}
  if(t.dataset.ok){
    if(!isAdmin())return;const v=!x.ok;
    if(!v&&!confirm(L('승인을 취소할까요? 스탬프북 목록에서 빠져요.','承認を取り消しますか？スタンプブックの一覧から外れます。')))return;
    t.disabled=true;
    try{await api.patch('spots',x.id,{ok:v});x.ok=v;redraw();toast(v?L('승인했어요. 스탬프북 목록에 올라갔어요.','承認しました。スタンプブックの一覧に載りました。'):L('승인을 취소했어요.','承認を取り消しました。'))}
    catch(err){t.disabled=false;toast(errMsg(err))}
    return;
  }
  if(t.dataset.edit){if(!canEdit(x))return;$('view').close();openForm(x);return}
  if(t.dataset.del){
    if(!canDel(x))return;
    if(!confirm(L(`‘${x.name}’ 제보를 지울까요? 되돌릴 수 없어요.`,`「${x.name}」の投稿を削除しますか？元に戻せません。`)+(x.ok?L(' 스탬프북 목록에서도 빠져요.',' スタンプブックの一覧からも外れます。'):'')))return;
    try{await api.del('spots',x.id);S.items=S.items.filter(v=>v.id!==x.id);$('view').close();render();toast(L('지웠어요.','削除しました。'))}
    catch(err){toast(errMsg(err))}
  }
}
$('list').addEventListener('click',act);
$('viewAct').addEventListener('click',act);

setZoom('world');render();
try{
  api=await connect();
  const draw=accountUI($('acct'),api,S);draw();
  api.onUser(u=>{S.uid=u?u.uid:null;draw();render()});
  try{S.items=(await api.list('spots',{order:'at',limit:1000})).filter(x=>typeof x.lon==='number'&&typeof x.lat==='number'&&typeof x.name==='string'&&CN[x.cls])}
  catch(e){S.err=/permission/.test(e&&e.code||'')?L('아직 제보함을 준비하고 있어요. (보안 규칙 적용 전)','まだ投稿箱を準備中です。（セキュリティルール適用前）'):L('제보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.','投稿を読み込めませんでした。しばらくしてからもう一度お試しください。')}
  render();
}catch(e){S.err=L('제보함에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.','投稿箱に接続できませんでした。しばらくしてからもう一度お試しください。');render()}
