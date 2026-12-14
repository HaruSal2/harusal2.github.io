// 화면 그리기. 상태(st)를 보고 HTML 을 만들어 넣기만 하고, 이벤트 연결은 main.js 에서
import {$,esc,safeUrl} from '../../core/dom.js';
import {JA,t as L} from '../../core/i18n.js';
import {CLS,CO,COL,CT,clsVars,nameOf} from '../../data/classes.js';
import {CAT,DAYS,KIND,ST,TRIPS,allPlaces,cnt,dirQ,evList,evState,every,fmt,mapQ,normQ,overlap,shownPlace,shownTrip,tripsOf,visitRows,whoOf} from './model.js';
import {P} from './pair.js';
import {renderPair} from './pairview.js';
import {stampHtml} from './stamps.js';
import {st} from './state.js';

/* 사진: 장소마다 최대 MAXPH장. 목록에는 작은 미리보기(t)만 두고 원본은 계정의 photos 에 따로 */
export const MAXPH=2,IMGRE=/^data:image\/(jpeg|webp);base64,/;
export function photoHtml(v){
  return (v.ph||[]).filter(x=>x&&typeof x==='object'&&/^[\w-]+$/.test(x.id)&&IMGRE.test(x.t)).map(x=>`<button type="button" data-act="photo" data-ph="${x.id}" aria-label="${L('사진 크게 보기','写真を大きく表示')}"><img src="${x.t}" alt=""></button>`).join('');
}
export function placeHtml(p,t){
  const v=st.S.visits[p.id],id=esc(p.id);
  const ep=p.spot?`<span class="tag t-spot">${L('제보','投稿')}${p.by?' · '+esc(p.by):''}</span>${p.ep?`<span class="tag t-ep">${esc(p.ep)}</span>`:''}`:p.mine?`<span class="tag t-guess">${L('내가 추가','自分で追加')}</span>`:p.ep==='tour'?`<span class="tag t-tour">${L('공식 투어 코스','公式ツアーのコース')}</span>`:p.ep?`<span class="tag t-ep">${esc(p.ep)}</span>`:'';
  return `<li class="pl${v?' on':''}" data-id="${id}">
  <button class="chk" data-act="toggle" aria-pressed="${!!v}" aria-label="${esc(p.ko)} ${v?L('방문 취소','訪問を取り消す'):L('방문 체크','訪問をチェック')}">${v?L('방문','訪問'):''}</button>
  <div><h4>${esc(p.ko)}${p.jp&&p.jp!==p.ko?`<span class="jp">${esc(p.jp)}</span>`:''}</h4>
  <div>${ep}${p.gone?`<span class="tag t-gone">${esc(p.gone)}</span>`:''}${p.guess?`<span class="tag t-guess">${L('배경 추정','背景の推定')}</span>`:''}${p.area?`<span class="note">${esc(p.area)}</span>`:''}<a class="map" href="${mapQ(p,t)}" target="_blank" rel="noopener">${L('지도','地図')}</a></div>
  ${p.note?`<p>${esc(p.note)}</p>`:''}
  ${v?`<div class="visit"><label for="d-${id}">${L('방문일','訪問日')}</label><input type="date" id="d-${id}" data-act="date" value="${esc(v.d)}"><input type="text" id="m-${id}" data-act="memo" placeholder="${L('메모 (같이 간 사람, 찍은 구도…)','メモ（一緒に行った人、撮った構図…）')}" value="${esc(v.m)}" maxlength="200" aria-label="${L('메모','メモ')}"></div>
  <div class="ph">${photoHtml(v)}${st.uid?((v.ph||[]).length<MAXPH?`<label class="up">${L('사진 추가','写真を追加')} (${(v.ph||[]).length}/${MAXPH})<input type="file" accept="image/*" multiple data-act="upload"></label>`:`<span class="note">${L(`사진은 장소마다 ${MAXPH}장까지 올릴 수 있어요`,`写真は1か所につき${MAXPH}枚までです`)}</span>`):`<span class="note">${L('로그인하면 사진을 붙일 수 있어요','ログインすると写真を付けられます')}</span>`}</div>`:''}
  ${p.mine?`<div class="visit"><button class="btn ghost" data-act="del">${L('장소 삭제','場所を削除')}</button></div>`:''}
  </div></li>`;
}
export function tripHtml(t,list,skipEmpty){
  if(skipEmpty&&!list.length)return '';
  const evs=evList().filter(e=>(e.trips||[]).includes(t.id));
  let body='';
  if(!list.length)body='';
  else if(DAYS[t.id]){
    const used=new Set();
    body=DAYS[t.id].map(([label,ids])=>{const ps=ids.map(i=>list.find(p=>p.id===i)).filter(Boolean);ps.forEach(p=>used.add(p.id));if(!ps.length)return '';
      return `<div class="day"><b>${esc(label)}</b>${ps.length>1?`<a href="${dirQ(ps,t)}" target="_blank" rel="noopener">${L('이 코스 지도로 보기','このコースを地図で見る')}</a>`:''}</div><ul class="places">${ps.map(p=>placeHtml(p,t)).join('')}</ul>`}).join('');
    const rest=list.filter(p=>!used.has(p.id));
    if(rest.length)body+=`<div class="day"><b>${L('그 밖의 장소','そのほかの場所')}</b></div><ul class="places">${rest.map(p=>placeHtml(p,t)).join('')}</ul>`;
  }else body=`<ul class="places">${list.map(p=>placeHtml(p,t)).join('')}</ul>`;
  return `<section class="trip" id="t-${t.id}"><header>
    <span class="kind k-${t.kind}">${KIND[t.kind]}</span>${t.date?`<span class="note">${esc(t.date)}</span>`:''}
    <h3>${esc(t.dest)}${t.title?`<span class="jp">${esc(t.title)}</span>`:''}</h3>
    ${t.pair?`<p class="meta">${L('페어','ペア')} <span${JA?' class="jp"':''}>${esc(t.pair.split(' · ').map(nameOf).join(' · '))}</span></p>`:''}
    ${t.info?`<p class="meta">${esc(t.info)}</p>`:''}
    ${t.guess?`<p class="warn">${esc(t.guess)}</p>`:''}
    ${cardsHtml(t)}
    ${evs.length?`<p class="rel">${L('관련 오프라인 행사','関連リアルイベント')}: ${evs.map(e=>`<a href="#events" data-ev="${esc(e.id)}">${esc(evName(e))}</a> (${ST[evState(e)]})`).join(', ')}</p>`:''}
  </header>${body}</section>`;
}

/* 이벤트 종류와 카드 주인 (trips.js 의 cards). 반 이벤트는 보상·리크루트 카드, 페어 연수는 SR 둘·R 둘 */
const nm=a=>a.map(x=>esc(nameOf(x))).join(JA?'、':', ');
const rare=(r,a)=>a.length?`<span class="rr">${r}</span> ${nm(a)}`:'';
const cardRow=(lab,[ssr,sr,...rs])=>`<span class="cl"><b>${lab}</b> ${[rare('SSR',[ssr]),rare('SR',[sr]),rare('R',rs)].filter(Boolean).join(' · ')}</span>`;
function cardsHtml(t){
  const c=t.cards;if(!c)return '';
  if(c.pair)return `<p class="cards"><span class="tag t-evk">${L('페어 연수 이벤트','ペア研修イベント')}</span> ${rare('SR',c.pair.slice(0,2))} · ${rare('R',c.pair.slice(2))}</p>`;
  return `<p class="cards"><span class="tag t-evk">${L('피처 이벤트(하코)','区長フィーチャーイベント（箱）')}</span>${cardRow(L('보상','報酬'),c.rew)}${cardRow(L('리크루트','リクルート'),c.rec)}</p>`;
}

/* 행사 이름: 한국어 화면은 한국어 이름(없으면 공식 이름), 일본어 화면은 공식 일본어 이름. 관리 편집은 한국어 화면에서만 */
const evName=e=>JA?e.title:(e.ko||e.title);

/* 목록에서 빼기를 켰으면 개수 아래에 무엇을 뺐는지 적는다 */
const hideNote=()=>{const h=[st.hide.abroad&&L('JPN 외 연수지','JPN外の研修地'),st.hide.gone&&L('지금 못 가는 곳','今は行けない場所')].filter(Boolean);
  return h.length?`<p class="note" style="margin:4px 0 0">${L('목록에서 뺀 것: '+h.join(', '),'一覧から外しています：'+h.join('、'))}</p>`:''};
export function renderHead(){
  const ev=every();
  $('total').innerHTML=`${cnt(ev)} / ${ev.length}<small>${L('곳 방문','か所訪問')}</small>`;
  $('stamps').innerHTML=CLS.slice(0,4).map(x=>`<button class="stamp" style="${clsVars(x.id)}" data-cls="${x.id}" aria-current="${st.view==='class'&&x.id===st.cur}" aria-label="${L(`${x.ko} 장소 ${allPlaces(x.id).length}곳 중 ${cnt(allPlaces(x.id))}곳 방문`,`${x.ko} ${allPlaces(x.id).length}か所中 ${cnt(allPlaces(x.id))}か所訪問`)}">${stampHtml(x)}</button>`).join('');
  $('stamps').dataset.style=st.sty;
  const o=overlap(),dn=$('dupNote');dn.hidden=!o.shared;
  if(o.shared)dn.textContent=L(`반이 다른 둘이 같이 간 페어 연수 장소 ${o.shared}곳은 두 반 카드에 다 들어가 있어요. 그래서 반 카드와 요코하마·기타 성지 숫자를 모두 더하면 ${o.sum}곳이고, 위의 전체 숫자는 같은 곳을 한 번만 센 ${o.n}곳이에요.`,
    `班の違う2人が一緒に行ったペア研修の場所${o.shared}か所は、両方の班のカードに入っています。そのため班のカードと横浜・その他の聖地の数を全部足すと${o.sum}か所、上の全体の数は同じ場所を1回だけ数えた${o.n}か所です。`);
  document.querySelectorAll('#sty [data-sty]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sty===st.sty));
  document.querySelectorAll('#thm [data-thm]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.thm===st.thm));
  document.querySelectorAll('#hide [data-hide]').forEach(b=>b.setAttribute('aria-pressed',!!st.hide[b.dataset.hide]));
  const hp=allPlaces('hama'),now=evList().filter(e=>evState(e)==='now').length,nv=visitRows().length;   // 지금 목록에 없는 장소(지운 연수지)의 옛 기록은 세지 않는다
  $('tabs').innerHTML=[['hama',`${L('요코하마·기타 성지','横浜・その他の聖地')} <small>${cnt(hp)}/${hp.length}</small>`],['timeline',`${L('방문 타임라인','訪問タイムライン')} <small>${nv}</small>`],['pair',`<span aria-hidden="true">👥</span> ${L('페어 연수 타임라인','ペア研修タイムライン')}${st.uid&&P.rooms&&P.rooms.length?` <small>${P.rooms.length}</small>`:''}`],['events',`${L('오프라인 행사','リアルイベント')}${now?` <span class="dot" aria-hidden="true"></span><small>${L('진행 중','開催中')} ${now}</small>`:''}`],['card',L('순례 카드 만들기','巡礼カードを作る')]].map(([k,l])=>`<button class="tab" data-tab="${k}" aria-current="${st.view===k||(k==='hama'&&st.view==='class'&&st.cur==='hama')}">${l}</button>`).join('')+`<a class="tab ext" href="spots.html">${L('연수지 제보함','研修地の投稿箱')} ↗</a><a class="tab ext" href="nuikatsu.html">${L('누이카츠 추천 장소','ぬい活おすすめスポット')} ↗</a><a class="tab ext" href="board.html">${L('자유 우편함','なんでもポスト')} ↗</a>`;
}

export function render(){
  renderHead();
  const c=CLS.find(x=>x.id===st.cur)||CLS[0];
  const solo=st.view==='timeline'||st.view==='events'||st.view==='pair';
  $('grid').classList.toggle('solo',solo);$('page').classList.toggle('solo',solo);
  $('add').hidden=solo||st.view==='chara';
  const pg=$('page').style;pg.setProperty('--c',solo?'var(--ink)':COL[c.id]);pg.setProperty('--ct',solo?'var(--ink)':CT[c.id]);pg.setProperty('--co',solo?'var(--on)':CO[c.id]);$('page').style.borderTopColor=!solo&&c.id==='hama'?'var(--lime)':'';
  if(st.view==='timeline')return renderTimeline();
  if(st.view==='pair'){$('info').innerHTML='';$('filters').innerHTML='';return renderPair()}
  if(st.view==='events')return renderEvents();
  const ts=tripsOf(c.id),ps=allPlaces(c.id);
  $('info').innerHTML=`<div class="badge">${c.ko}${c.id!=='hama'?`${JA?'':` <span class="jp">${c.jp}</span>`} · ${c.unit}`:''}</div>
    <h2>${c.id==='hama'?L('요코하마·기타 성지','横浜・その他の聖地'):L(c.ko+' 연수지',c.ko+'の研修地')}</h2>
    <div class="bar" aria-hidden="true"><i style="width:${ps.length?cnt(ps)/ps.length*100:0}%"></i></div>
    <p class="note">${L(`장소 ${ps.length}곳 중 ${cnt(ps)}곳 방문`,`${ps.length}か所中 ${cnt(ps)}か所訪問`)}</p>${hideNote()}
    ${c.members.length?`<p class="note" style="margin:10px 0 0">${L('멤버를 누르면 그 캐릭터의 연수지와 카드 배경만 모아 봅니다.','メンバーを押すと、そのキャラクターの研修地とカードの背景だけをまとめて見られます。')}</p><div class="members">${c.members.map(m=>`<button class="mem" data-who="${m}" aria-pressed="${st.who===m}">${esc(nameOf(m))}</button>`).join('')}</div>`:''}
    <div class="card"><h3>${L('목록','一覧')}</h3><ul class="idx">${ts.map(t=>{const k=cnt(t.places),n=t.places.length;return `<li><a href="#${c.id}" data-go="t-${t.id}" class="${n&&k===n?'full':''}"><b>${esc(t.dest)}</b><small>${KIND[t.kind]}${n?' · '+k+'/'+n:''}</small></a></li>`}).join('')}</ul></div>`;
  if(st.view==='chara')return renderChara(c);
  const A=[['all',L('전체','すべて')],['todo',L('안 가 본 곳','未訪問')]];
  const F=c.id==='hama'?A:A.concat([['main',KIND.main],['event',KIND.event],['pair',KIND.pair]]);
  $('filters').innerHTML=F.map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${st.filter===k}">${l}</button>`).join('');
  const shown=ts.filter(t=>st.filter==='all'||st.filter==='todo'||t.kind===st.filter);
  let html=shown.map(t=>tripHtml(t,st.filter==='todo'?t.places.filter(p=>!st.S.visits[p.id]):t.places,st.filter==='todo')).join('');
  if(c.id!=='hama'&&st.filter==='all'){const unk=TRIPS.filter(t=>!t.cls.length&&shownTrip(t)).map(t=>({...t,places:t.places.filter(shownPlace)}));if(unk.length)html+=`<h3 style="margin:36px 0 6px">${L('반을 확인하지 못한 연수지','班が分からない研修地')}</h3><p class="note" style="margin:0 0 14px">${L('페어가 밝혀지면 해당 반으로 옮기겠습니다. 여기서도 체크는 됩니다.','ペアが分かったらその班に移します。ここでもチェックできます。')}</p>`+unk.map(t=>tripHtml(t,t.places,false)).join('')}
  $('view').innerHTML=html||`<p class="empty">${st.filter==='todo'?L('여기 장소는 모두 다녀왔어요.','ここの場所はすべて訪れました。'):L('해당하는 연수지가 없습니다.','該当する研修地がありません。')}</p>`;
  const sel=$('f-trip'),keep=sel.value;
  sel.innerHTML=TRIPS.filter(t=>t.cls.includes(c.id)).map(t=>`<option value="${t.id}">${esc(t.dest)} · ${KIND[t.kind]}</option>`).join('')+`<option value="">${L('기타 (연수지 미정)','その他（研修地未定）')}</option>`;
  if([...sel.options].some(o=>o.value===keep))sel.value=keep;
}

export function renderChara(c){
  $('filters').innerHTML=`<button class="chip" data-back="1">← ${L(`${c.ko} 전체 보기`,`${c.ko}をすべて見る`)}</button>`;
  const mine=TRIPS.filter(t=>shownTrip(t)&&((t.cls.includes(c.id)&&t.kind!=='pair')||(t.kind==='pair'&&(t.pair||'').includes(st.who)))).map(t=>({...t,places:t.places.filter(shownPlace)}));
  const cards=TRIPS.filter(shownTrip).flatMap(t=>t.places.filter(shownPlace).map(p=>[p,t])).filter(([p])=>whoOf(p).includes(st.who));
  const who=nameOf(st.who),ga=/[가-힣]$/.test(who)&&(who.charCodeAt(who.length-1)-0xAC00)%28?'이':'가';   // 한국어 이름 끝 받침에 맞춘 조사
  $('view').innerHTML=`<h2${JA?' class="jp"':''} style="margin-bottom:6px">${esc(who)}</h2><p class="note" style="margin:0 0 20px">${L(`연수지 ${mine.length}곳 · 카드·장면 배경 ${cards.length}곳`,`研修地 ${mine.length}か所・カードや場面の背景 ${cards.length}か所`)}</p>`+
    (cards.length?`<section class="trip"><header><span class="kind k-kv">${L('카드·장면 배경','カード・場面の背景')}</span><h3>${L(`${esc(who)}${ga} 직접 나온 배경`,`${esc(who)}が登場する背景`)}</h3></header><ul class="places">${cards.map(([p,t])=>placeHtml(p,t)).join('')}</ul></section>`:'')+
    mine.map(t=>tripHtml({...t,places:t.places},t.places,false)).join('');
}

export function renderTimeline(){
  $('info').innerHTML='';$('filters').innerHTML='';
  const rows=visitRows();
  const H=`<h2>${L('방문 타임라인','訪問タイムライン')}</h2>`;
  if(!rows.length){$('view').innerHTML=H+`<p class="empty" style="margin-top:16px">${L('아직 방문 기록이 없어요. 장소의 동그라미를 누르면 여기에 날짜순으로 쌓입니다.','まだ訪問の記録がありません。場所の丸を押すと、ここに日付順で並びます。')}</p>`;return}
  const dated=rows.filter(r=>r[1].d),first=esc(fmt(dated.length?dated[dated.length-1][1].d:'')||L('날짜 없음','日付なし'));   // 날짜 없는 곳은 맨 뒤라서 날짜 있는 것 중 가장 이른 날
  let last='',h=H+'<p class="note">'+L(rows.length+'곳 방문 · 첫 방문 '+first,rows.length+'か所訪問・初訪問 '+first)+`</p><p class="tl-tools"><button class="btn" type="button" data-tlimg="1">${L('타임라인 이미지 내보내기','タイムラインを画像で保存')}</button></p><ul class="tl">`;
  /* 같은 날 간 곳은 한 묶음: 날짜는 그날 첫 줄에만 (그날 몇 곳인지 함께), 나머지 줄은 날짜를 숨기고 붙여 그린다 */
  const nDay=d=>rows.filter(r=>(r[1].d||'')===d).length;
  let lastD=null;
  for(const [[p,t],v,id] of rows){
    const ym=v.d?L(v.d.slice(0,4)+'년 '+Number(v.d.slice(5,7))+'월',v.d.slice(0,4)+'年'+Number(v.d.slice(5,7))+'月'):L('날짜 없음','日付なし');
    if(ym!==last){h+=`<li><h3>${esc(ym)}</h3></li>`;last=ym;lastD=null}
    const k=(t.cls&&t.cls[0])||'hama',d=v.d||'',same=d===lastD,n=same?0:nDay(d),day=esc(d?d.slice(5).replace('-','.'):'—');lastD=d;
    h+=`<li class="v${same?' same':''}" style="--k:${COL[k]||'var(--mute)'}"><time${d?` datetime="${esc(d)}"`:''}>${same?`<span class="vh">${day}</span>`:day+(n>1?`<small>${L(n+'곳',n+'か所')}</small>`:'')}</time><div><b>${esc(p.ko)}</b> <span class="jp note">${esc(p.jp&&p.jp!==p.ko?p.jp:'')}</span><br><span class="note"><span class="who"></span>${esc(t.dest||'')}${t.kind?' · '+KIND[t.kind]:''}</span>${v.m?`<p style="margin:4px 0 0">${esc(v.m)}</p>`:''}<div class="ph" data-tl="${esc(id)}">${photoHtml(v)}</div></div></li>`;
  }
  $('view').innerHTML=h+'</ul>';
}

export function renderEvents(){
  $('info').innerHTML='';
  const F=[['up',L('진행 중·예정','開催中・予定')],['past',L('지난 행사','終わったイベント')],['all',L('전체','すべて')]];
  if(!$('evq'))$('filters').innerHTML=F.map(([k,l])=>`<button class="chip" data-evf="${k}" aria-pressed="${st.evf===k}">${l}</button>`).join('')+
    `<span class="evtools"><input type="search" id="evq" placeholder="${L('행사명으로 검색','イベント名で検索')}" aria-label="${L('행사명으로 검색','イベント名で検索')}" autocomplete="off" value="${esc(st.evq)}"><select id="evsort" aria-label="${L('정렬','並べ替え')}"><option value="new">${L('최신순','新しい順')}</option><option value="old">${L('오래된순','古い順')}</option></select></span>`;
  document.querySelectorAll('#filters [data-evf]').forEach(b=>b.setAttribute('aria-pressed',st.evf===b.dataset.evf));
  const order=st.evsort||'new';$('evsort').value=order;   // 기본은 최신순 (고르면 그걸로)
  const q=normQ(st.evq),hit=e=>!q||normQ((e.ko||'')+' '+(e.title||'')).includes(q);
  const pool=evList().filter(hit),list=pool.filter(e=>st.evf==='all'||(st.evf==='past'?evState(e)==='past':evState(e)!=='past'));
  if(order==='new')list.reverse();
  const elsewhere=q&&!list.length&&pool.length&&st.evf!=='all'?pool.length:0;
  const tr=id=>TRIPS.find(t=>t.id===id);
  $('view').innerHTML=`<h2>${L('오프라인 행사','リアルイベント')}</h2><p class="note" style="margin:6px 0 28px">${L('팬미팅, 라이브, 콜라보 카페, 여행 투어 같은 실제 행사입니다. 공식 사이트 기준이고, 아래에서 직접 추가·수정할 수 있습니다.','ファンミーティング、ライブ、コラボカフェ、旅行ツアーなどの実際のイベントです。公式サイトをもとにしています。')}</p>`+
   (list.length?list.map(e=>{const s=evState(e),u=safeUrl(e.url);return `<article class="ev" id="ev-${esc(e.id)}"><div class="when">${esc(fmt(e.start))}${e.end&&e.end!==e.start?`<small>~ ${esc(fmt(e.end))}</small>`:e.end?'':`<small>${L('종료일 미확인','終了日未確認')}</small>`}</div>
     <div><span class="st st-${s}">${ST[s]}</span><span class="cat">${esc(CAT[e.cat]||e.cat||'')}${e.mine?L(' · 직접 추가','・追加されたイベント'):''}</span>
     <h4>${esc(evName(e))}</h4>${!JA&&e.ko?`<p class="jp note">${esc(e.title)}</p>`:''}
     ${e.venue?`<p>${esc(e.venue)}</p>`:''}${e.note?`<p class="note">${esc(e.note)}</p>`:''}
     <p class="rel">${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${L('안내 페이지','案内ページ')}</a>`:''}${(e.trips||[]).map(tr).filter(Boolean).map(t=>` · <a href="#${t.cls[0]}" data-go2="t-${t.id}">${L(`${esc(t.dest)} 성지 보기`,`${esc(t.dest)}の聖地を見る`)}</a>`).join('')}
     ${st.isAdmin&&!JA?` · <button class="btn ghost" style="min-height:36px;padding:0 10px" data-evedit="${esc(e.id)}">수정</button>`:''}</p></div></article>`}).join(''):`<p class="empty" style="margin-top:16px">${q?`${L(`‘${esc(st.evq.trim())}’에 맞는 행사가 없습니다.`,`「${esc(st.evq.trim())}」に合うイベントはありません。`)}${elsewhere?` <button class="btn ghost" style="min-height:36px;padding:0 10px" data-evall="1">${L(`전체에서 ${elsewhere}건 보기`,`すべてから${elsewhere}件を見る`)}</button>`:''}`:st.evf==='up'?L('지금 진행 중이거나 예정된 행사가 없습니다.','いま開催中・開催予定のイベントはありません。'):L('행사가 없습니다.','イベントはありません。')}</p>`)+
   (st.isAdmin&&!JA?`<form class="add card" id="evform" autocomplete="off" style="margin-top:24px"><h3>행사 추가·수정</h3>
     <input type="hidden" name="id"><input name="title" class="wide" placeholder="행사 이름" required maxlength="120">
     <select name="cat" aria-label="분류">${Object.entries(CAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
     <input name="venue" placeholder="장소" maxlength="120">
     <label class="note">시작일 <input type="date" name="start" required></label><label class="note">종료일 <input type="date" name="end"></label>
     <input name="note" class="wide" placeholder="메모 (출연자 등)" maxlength="200"><input name="url" class="wide" placeholder="안내 페이지 주소 (https://…)" maxlength="300">
     <button class="btn wide" type="submit">저장</button><button class="btn ghost wide" type="button" data-evdel="1" hidden>이 행사 숨기기</button>
     <p class="note wide" style="margin:0">추가한 행사는 이 페이지를 공유받은 사람에게도 보입니다.</p></form>`:'');
}
