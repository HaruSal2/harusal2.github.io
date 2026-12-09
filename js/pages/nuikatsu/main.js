// 누이카츠 추천 장소 제보지: 일본·한국 지역별 제보 수 지도와 타임라인, 사진 1장, 따봉. 이스터에그(외계 모드)는 alien.js
import {$,esc} from '../../core/dom.js';
import {connect} from '../../core/firebase.js';
import {fmtDate} from '../../core/format.js';
import {IMGRE,shrink} from '../../core/image.js';
import {accountUI,errMsg,getNick,setNick,toast} from '../../core/ui.js';
import {JP,KR} from '../../data/maps/jk.js';
import {PCB} from '../../data/maps/pcb.js';
import {PLANE} from '../../features/icons.js';
import {likeHtml,toggleLike} from '../../features/likes.js';
import {UFO,setupAlien} from './alien.js';

const MAP={jp:JP,kr:KR,pcb:PCB},ACC={jp:'var(--lime)',kr:'var(--lime)',pcb:'#ff32c8'},NAME={jp:'일본',kr:'한국',pcb:'프록시마 b'};
const RN={};for(const c of ['jp','kr','pcb'])for(const r of MAP[c].regions)RN[c+':'+r.id]=r.ko;
const rname=(c,r)=>RN[c+':'+r]||r;
const S={uid:null,country:location.hash.slice(1)==='kr'?'kr':'jp',sel:null,posts:{},err:{},editing:null,alien:false,bites:0,prev:'jp'};
const PH=new Map();let api=null;
const drawAcct=accountUI($('acct'),null,S);drawAcct();
document.querySelectorAll('.legend i[class]').forEach((el,i)=>el.style.background=`color-mix(in srgb,${ACC[S.country]} ${[35,60,85,100][i]}%,var(--land))`);

const level=n=>n<=0?0:n===1?1:n<=3?2:n<=6?3:4;
const mine=p=>S.uid&&p.uid===S.uid;
const canDel=p=>mine(p)||(S.uid&&api&&S.uid===api.admin);
const mapUrl=p=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([p.name,p.area,rname(p.country,p.region),NAME[p.country]].filter(Boolean).join(' '));

function counts(){const m={};for(const p of S.posts[S.country]||[])m[p.region]=(m[p.region]||0)+1;return m}

/* 이웃 지역 숫자 배지가 겹치면 큰 수부터 자리를 잡고 나머지는 비켜 세움 */
function badges(list,n,R){
  const placed=[],D=R*2.6;
  for(const r of list.slice().sort((a,b)=>n[b.id]-n[a.id])){
    let [x,y]=r.c;
    for(let t=0;t<12;t++){
      const hit=placed.find(([,px,py])=>Math.hypot(x-px,y-py)<D);if(!hit)break;
      let vx=x-hit[1],vy=y-hit[2],d=Math.hypot(vx,vy);if(d<.01){vx=1;vy=.4;d=Math.hypot(vx,vy)}
      x=hit[1]+vx/d*D;y=hit[2]+vy/d*D;
    }
    placed.push([r,x,y]);
  }
  return placed.reverse();
}

function drawMap(){
  const m=MAP[S.country],n=counts(),svg=$('map');
  svg.setAttribute('viewBox',m.viewBox);document.body.style.setProperty('--acc',ACC[S.country]);
  const [,, w]=m.viewBox.split(' ').map(Number),R=w/46;
  svg.innerHTML=(m.deco||'')+m.regions.map(r=>{const k=n[r.id]||0;return `<path class="rg" d="${r.d}"${r.b?` style="--base:${r.b}"`:''} data-r="${r.id}" data-n="${level(k)}" tabindex="0" role="button" aria-pressed="${S.sel===r.id}" aria-label="${esc(r.ko)}, 제보 ${k}곳"><title>${esc(r.ko)} · 제보 ${k}곳</title></path>`}).join('')+(m.over||'')+
    badges(m.regions.filter(r=>n[r.id]),n,R).map(([r,x,y])=>{const t=n[r.id]>99?'99+':String(n[r.id]),ph=R*1.2,pw=R*(.75+.55*t.length),px=R*.55,py=-R*1.35;
      return `<g class="bd" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path class="bp" d="${S.country==='pcb'?UFO:PLANE}" transform="${S.country==='pcb'?'':'rotate(45) '}scale(${(R/9.5).toFixed(3)})"/><rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="${(ph/2).toFixed(1)}"/><text x="${(px+pw/2).toFixed(1)}" y="${(py+ph*.72).toFixed(1)}" style="font-size:${(R*.95).toFixed(1)}px">${t}</text></g>`}).join('')+(S.country==='jp'?bunSvg():'');
  const list=m.regions.filter(r=>n[r.id]).sort((a,b)=>n[b.id]-n[a.id]);
  $('chips').innerHTML=list.length?list.map(r=>`<button type="button" data-r="${r.id}" aria-pressed="${S.sel===r.id}">${esc(r.ko)}<small>${n[r.id]}</small></button>`).join(''):'';
  document.querySelectorAll('.legend i[class]').forEach((el,i)=>el.style.background=`color-mix(in srgb,${ACC[S.country]} ${[35,60,85,100][i]}%,var(--land))`);
}

function postHtml(p){
  const ed=p.edited&&p.edited-p.at>60000;
  return `<li class="post" id="p-${esc(p.id)}">
    <div class="when"><time>${fmtDate(p.at)||'방금'}</time>${ed?'<small>수정됨</small>':''}</div>
    <div><span class="tag rgn">${esc(rname(p.country,p.region))}</span>
      <h3>${esc(p.name)}</h3>
      ${p.area?`<p class="note">${esc(p.area)}</p>`:''}
      ${p.note?`<p>${esc(p.note)}</p>`:''}
      ${p.hasPhoto?`<button class="ph" type="button" data-ph="${esc(p.id)}" aria-label="${esc(p.name)} 사진 크게 보기"><img alt="" data-img="${esc(p.id)}"></button>`:''}
      <p class="meta">${likeHtml(p,S.uid)}<span>${esc(p.nick||'익명 주임')}</span>${p.country==='pcb'?'<span class="coord">좌표: 지구에서 4.24광년</span>':`<a href="${esc(mapUrl(p))}" target="_blank" rel="noopener">지도에서 보기</a>`}
        ${mine(p)?`<button class="btn ghost sm" type="button" data-edit="${esc(p.id)}">수정</button>`:''}
        ${canDel(p)?`<button class="btn danger sm" type="button" data-del="${esc(p.id)}">삭제</button>`:''}</p>
    </div></li>`;
}

function drawList(){
  const all=(S.posts[S.country]||[]).slice().sort((a,b)=>(b.at||0)-(a.at||0));
  const shown=S.sel?all.filter(p=>p.region===S.sel):all.slice(0,12);
  $('sideTitle').textContent=S.sel?`${rname(S.country,S.sel)} · 제보 ${shown.length}곳`:`${NAME[S.country]} 최근 제보`;
  $('allBtn').hidden=!S.sel;
  if(S.err[S.country]){$('tl').innerHTML=`<li class="empty">${esc(S.err[S.country])}</li>`;return}
  if(!S.posts[S.country]){$('tl').innerHTML='<li class="empty">불러오는 중…</li>';return}
  $('tl').innerHTML=shown.length?shown.map(postHtml).join(''):`<li class="empty">${S.sel?`아직 ${esc(rname(S.country,S.sel))} 제보가 없어요. 첫 제보를 남겨 주세요!`:S.country==='pcb'?'아직 지구인의 제보가 없어요. 첫 외계 여행지를 알려 주세요!':'아직 제보가 없어요. 첫 제보를 남겨 주세요!'}</li>`;
  loadPhotos(shown.filter(p=>p.hasPhoto));
}

async function loadPhotos(list){
  for(const p of list){
    let img=PH.get(p.id);
    if(img===undefined){try{const d=await api.get('nuikatsu_photo',p.id);img=d&&IMGRE.test(d.img||'')?d.img:null}catch(e){img=null}PH.set(p.id,img)}
    const el=document.querySelector(`img[data-img="${CSS.escape(p.id)}"]`);
    if(el){if(img)el.src=img;else el.closest('.ph').remove()}
  }
}

function render(){
  document.querySelectorAll('#country button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===S.country));
  const all=S.posts[S.country];
  $('sum').textContent=S.err[S.country]?'':all?`${NAME[S.country]} 제보 ${all.length}곳 · ${Object.keys(counts()).length}개 지역`:'불러오는 중…';
  drawMap();drawList();
}

async function load(c){
  if(S.posts[c]||!api)return;
  try{S.posts[c]=await api.list('nuikatsu',{where:['country',c]});delete S.err[c]}
  catch(e){S.err[c]=/permission/.test(e&&e.code||'')?'아직 제보지를 준비하고 있어요. (보안 규칙 적용 전)':'제보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'}
  if(c===S.country)render();
}

function select(r){S.sel=S.sel===r?null:r;render();if(S.sel&&matchMedia('(max-width:900px)').matches)$('sideTitle').scrollIntoView({behavior:'smooth',block:'start'})}

$('map').addEventListener('click',e=>{if(e.target.closest('.bun')){bite();return}const p=e.target.closest('.rg');if(p)select(p.dataset.r)});
$('map').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;if(e.target.closest('.bun')){e.preventDefault();bite();return}const p=e.target.closest('.rg');if(p){e.preventDefault();select(p.dataset.r)}});
$('chips').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b)select(b.dataset.r)});
$('allBtn').addEventListener('click',()=>{S.sel=null;render()});
$('country').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b||b.dataset.c===S.country)return;S.country=b.dataset.c;S.sel=null;history.replaceState(null,'','#'+S.country);render();load(S.country)});

/* ---------- 제보 폼 ---------- */
const F=$('form'),dlg=$('dlg');

/* 이스터에그(외계 모드)는 alien.js. 지도 그리기·폼에서 쓰는 함수만 받아 온다 */
const {bunSvg,bite,setCountryOpts,say}=setupAlien({S,F,render,load,drawMap});

function fillRegions(c,keep){F.region.innerHTML='<option value="">지역을 골라 주세요</option>'+MAP[c].regions.map(r=>`<option value="${r.id}">${esc(r.ko)}</option>`).join('');if(keep)F.region.value=keep}
F.country.addEventListener('change',()=>fillRegions(F.country.value));
F.note.addEventListener('input',()=>{document.querySelector('[data-count=note]').textContent=`${F.note.value.length} / 300`});
F.photo.addEventListener('change',()=>{const f=F.photo.files[0];$('phPrev').innerHTML=f?`<img alt="고른 사진 미리보기" src="${URL.createObjectURL(f)}">`:''});
function openForm(p){
  if(!S.uid){toast('Google로 로그인하면 제보할 수 있어요.');$('acct').querySelector('button')?.focus();return}
  S.editing=p||null;F.reset();$('phPrev').innerHTML='';
  $('formTitle').textContent=p?'제보 수정하기':'장소 제보하기';$('saveBtn').textContent=p?'수정하기':'올리기';
  const c=p?p.country:S.country;setCountryOpts(c==='pcb');F.country.value=c;fillRegions(c,p?p.region:S.sel||'');
  $('formTitle').textContent=c==='pcb'?(p?'외계 여행지 제보 고치기':'외계 여행지 제보하기'):$('formTitle').textContent;
  F.name.value=p?p.name:'';F.area.value=p?p.area||'':'';F.note.value=p?p.note||'':'';F.nick.value=p?p.nick||'':getNick();
  F.note.dispatchEvent(new Event('input'));
  $('rmWrap').hidden=!(p&&p.hasPhoto);
  if(p&&p.hasPhoto&&PH.get(p.id))$('phPrev').innerHTML=`<img alt="지금 올라가 있는 사진" src="${PH.get(p.id)}">`;
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}
  F.name.focus();
}
$('newBtn').addEventListener('click',()=>openForm());
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close()});

F.addEventListener('submit',async e=>{
  e.preventDefault();if(!S.uid||!api)return;
  const d={country:F.country.value,region:F.region.value,name:F.name.value.trim(),area:F.area.value.trim(),note:F.note.value.trim(),nick:F.nick.value.trim()};
  if(!MAP[d.country].regions.some(r=>r.id===d.region)){toast('지역을 골라 주세요.');F.region.focus();return}
  if(!d.name){toast('장소 이름을 적어 주세요.');F.name.focus();return}
  const btn=$('saveBtn');btn.disabled=true;
  try{
    let img=null;const file=F.photo.files[0];
    if(file){toast('사진을 줄이는 중…');img=await shrink(file,640,.7);if(img.length>350000)img=await shrink(file,480,.6);if(img.length>350000)throw {code:'too-big'}}
    const old=S.editing;
    if(old){
      const hasPhoto=img?true:(F.rm.checked?false:!!old.hasPhoto);
      if(img)await api.set('nuikatsu_photo',old.id,{img,uid:S.uid});
      else if(F.rm.checked&&old.hasPhoto)await api.del('nuikatsu_photo',old.id);
      await api.update('nuikatsu',old.id,{...d,hasPhoto});
      PH.set(old.id,img||(hasPhoto?PH.get(old.id):null));
      const now=Date.now();
      for(const c of ['jp','kr','pcb'])if(S.posts[c])S.posts[c]=S.posts[c].filter(p=>p.id!==old.id);
      if(S.posts[d.country])S.posts[d.country].push({...old,...d,hasPhoto,edited:now});
      toast('수정했어요.');
    }else{
      const id=await api.add('nuikatsu',{...d,uid:S.uid,hasPhoto:!!img});
      let hasPhoto=!!img;
      if(img){try{await api.set('nuikatsu_photo',id,{img,uid:S.uid});PH.set(id,img)}catch(err){hasPhoto=false;await api.update('nuikatsu',id,{hasPhoto:false}).catch(()=>{});toast('제보는 올렸지만 사진은 올리지 못했어요.')}}
      if(S.posts[d.country])S.posts[d.country].push({id,...d,uid:S.uid,hasPhoto,at:Date.now()});
      if(hasPhoto||!img)toast('제보했어요. 고마워요!');
    }
    setNick(d.nick);dlg.close();
    S.country=d.country;S.sel=d.region;history.replaceState(null,'','#'+S.country);render();load(S.country);
  }catch(err){toast(err&&err.code==='too-big'?'사진이 너무 커요. 다른 사진을 골라 주세요.':errMsg(err))}
  finally{btn.disabled=false}
});

$('tl').addEventListener('click',async e=>{
  const lk=e.target.closest('[data-like]');if(lk){const p=(S.posts[S.country]||[]).find(x=>x.id===lk.dataset.like);if(p)toggleLike(api,'nuikatsu',p,S.uid,drawList);return}
  const ph=e.target.closest('[data-ph]');if(ph){const img=PH.get(ph.dataset.ph);if(img){$('bigImg').src=img;$('photoDlg').showModal()}return}
  const all=[...(S.posts.jp||[]),...(S.posts.kr||[]),...(S.posts.pcb||[])];
  const ed=e.target.closest('[data-edit]');if(ed){const p=all.find(x=>x.id===ed.dataset.edit);if(p&&mine(p))openForm(p);return}
  const dl=e.target.closest('[data-del]');if(dl){
    const p=all.find(x=>x.id===dl.dataset.del);if(!p||!canDel(p))return;
    if(!confirm(say(`‘${p.name}’ 제보를 지울까요? 되돌릴 수 없어요.`)))return;
    try{if(p.hasPhoto)await api.del('nuikatsu_photo',p.id).catch(()=>{});await api.del('nuikatsu',p.id);
      S.posts[p.country]=S.posts[p.country].filter(x=>x.id!==p.id);PH.delete(p.id);render();toast('지웠어요.')}
    catch(err){toast(errMsg(err))}
  }
});

render();
try{
  api=await connect();
  const draw=accountUI($('acct'),api,S);draw();
  api.onUser(u=>{S.uid=u?u.uid:null;draw();render()});
  load(S.country);
}catch(e){S.err[S.country]='제보지에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';render()}
