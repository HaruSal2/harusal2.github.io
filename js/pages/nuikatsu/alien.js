// 이스터에그: 누이카츠 일본 지도 바다에 숨은 고기만두를 세 입 먹으면 프록시마 켄타우리 b '외계별 여행지 제보지'로 바뀐다.
// 새로고침·페이지 이동·뒤로 가기 하면 지구로 돌아옴. 외계 제보는 nuikatsu 컬렉션에 country='pcb' 로 저장
// 외계 모드 화면은 외계어(영어를 뒤에서부터 쓴 글, alienlang.js)로 보이고, '한국어로 바꾸기'(일본어 화면은 '日本語に戻す') 버튼으로 오간다
import {$} from '../../core/dom.js?v=3cd7ce14';
import {t as L} from '../../core/i18n.js?v=3cd7ce14';
import {toast} from '../../core/ui.js?v=3cd7ce14';
import {alienLang} from './alienlang.js?v=3cd7ce14';

/* 제보 수 배지에 비행기 대신 쓰는 UFO */
export const UFO='M-4.2,-2.6C-4.2,-7.4 4.2,-7.4 4.2,-2.6ZM-10,-0.6C-10,-3.6 10,-3.6 10,-0.6C10,2.8 -10,2.8 -10,-0.6Z';
/* 고기만두 자리 (일본 지도 좌표, 보소반도 남동쪽 바다) */
const BUN={x:352,y:306,s:1.05};
/* 외계 모드에서 바꿔 끼우는 문구. 지구 문구는 들어갈 때 화면에서 읽어 EARTH 에 담아 둔다 */
const EARTH={},ALIEN={
  title:L('외계별 여행지 제보지 · 프록시마 켄타우리 b','異星の旅先投稿所・プロキシマ・ケンタウリb'),
  h1:L('외계별 여행지 제보지','異星の旅先投稿所'),
  lead:L('삐리. 여기는 네타로의 고향 프록시마 켄타우리 b, 지구에서 4.24광년. 한쪽은 늘 낮이고 한쪽은 늘 밤이에요. 1년이 11.2일이라 생일이 자주 와요.','ピリ。ここは子タろの故郷、プロキシマ・ケンタウリb。地球から4.24光年。片側はいつも昼で、もう片側はいつも夜です。1年が11.2日なので、誕生日がよく来ます。'),
  newBtn:L('＋ 외계 여행지 제보하기','＋ 異星の旅先を投稿する'),
  foot:L('외계 제보도 누구나 볼 수 있어요. 새로고침하거나 페이지를 나가면 지구로 돌아가요.','異星の投稿も誰でも見られます。再読み込みするかページを離れると、地球に戻ります。')
};
const TXT=()=>({title:document,h1:document.querySelector('.top h1'),lead:document.querySelector('.top p'),newBtn:$('newBtn'),foot:document.querySelector('footer p')});
function loadOrbit(){
  if(document.getElementById('orbitFont'))return;
  const l=document.createElement('link');l.id='orbitFont';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Orbit&display=swap';document.head.appendChild(l);
  document.fonts?.load('16px Fixel036').catch(()=>{});   // 워프하는 동안 외계어 글꼴도 미리 받아 둔다
}

/* page: 누이카츠 페이지가 넘겨주는 상태와 함수 {S, F(제보 폼), render, load, drawMap} */
export function setupAlien({S,F,render,load,drawMap}){
  const xeno=alienLang();
  /* 외계어 ↔ 한국어(일본어 화면이면 일본어). 버튼 글은 늘 읽히는 말로 둔다 */
  function setLang(alien){
    if(alien)xeno.start();else xeno.stop();
    document.body.classList.toggle('xeno',alien);   // 외계어 글꼴은 외계어일 때만
    $('langBtn').textContent=alien?L('한국어로 바꾸기','日本語に戻す'):L('👽 외계어로 바꾸기','👽 宇宙人語にする');
  }
  function bunSvg(){
    const bites=[[8.5,-3.5,4.2],[-8.5,-4.5,4],[1,-9.5,4]].slice(0,S.bites).map(([x,y,r])=>`<circle class="bun-bite" cx="${x}" cy="${y}" r="${r}"/>`).join('');
    return `<g class="bun" transform="translate(${BUN.x} ${BUN.y}) scale(${BUN.s})" tabindex="0" role="button" aria-label="${L('바다에 떠 있는 고기만두','海に浮かぶ肉まん')}"><title>${L('…고기만두?','…肉まん？')}</title>
      <path class="bun-s" d="M-3,-13c-2,-2 2,-4 0,-6"/><path class="bun-s" d="M3,-12c-2,-2 2,-4 0,-6"/>
      <path class="bun-b" d="M-11,4C-11,-4 -6,-9 0,-9C6,-9 11,-4 11,4C11,7 7,8 0,8C-7,8 -11,7 -11,4Z"/>
      <path class="bun-p" d="M0,-9L-3.5,-3.5M0,-9L3.5,-3.5M0,-9L0,-2.5M0,-9L-6.5,-2M0,-9L6.5,-2"/>${bites}</g>`;
  }
  function bite(){
    if(S.alien)return;
    S.bites++;
    if(S.bites>=3){S.bites=0;warp(true);return}
    drawMap();
    toast(S.bites===1?L('냠.','もぐ。'):L('냠냠… 어디선가 삐리삐리 전파가 잡혀요.','もぐもぐ… どこからかピリピリと電波が届きます。'));
    $('map').querySelector('.bun')?.focus();
  }
  function setCountryOpts(pcb){
    const sel=F.country,has=[...sel.options].some(o=>o.value==='pcb');
    if(pcb&&!has)sel.add(new Option(L('프록시마 b','プロキシマb'),'pcb'));
    if(!pcb&&has)sel.querySelector('option[value=pcb]').remove();
    sel.closest('label').hidden=pcb;
  }
  function setMode(alien){
    if(!alien){xeno.stop();document.body.classList.remove('xeno')}   // 외계어였으면 원래 말로 먼저 돌려놓고 지구 문구로
    const t=TXT();
    if(alien){for(const k in t)EARTH[k]=k==='title'?document.title:t[k].textContent;S.prev=S.country}
    for(const k in t){const v=alien?ALIEN[k]:EARTH[k];if(v==null)continue;if(k==='title')document.title=v;else t[k].textContent=v}
    S.alien=alien;S.country=alien?'pcb':(S.prev||'jp');S.sel=null;
    document.body.classList.toggle('alien',alien);
    render();load(S.country);
    if(alien)setLang(true);   // 들어갈 때는 늘 외계어부터
    scrollTo({top:0,behavior:'instant'});
    (alien?$('homeBtn'):$('newBtn')).focus();
  }
  function warp(alien){
    const w=$('warp'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    if(alien)loadOrbit();
    $('warpMsg').textContent=alien?L('삐리삐리… 4.24광년 너머로 전송 중','ピリピリ… 4.24光年の彼方へ転送中'):L('지구로 귀환 중… 고기만두는 다 먹었어요','地球へ帰還中… 肉まんは食べきりました');
    w.classList.toggle('home',!alien);
    if(still){setMode(alien);toast(alien?L('프록시마 켄타우리 b에 도착했어요.','プロキシマ・ケンタウリbに到着しました。'):L('지구에 돌아왔어요.','地球に戻りました。'));return}
    w.classList.add('on');
    setTimeout(()=>setMode(alien),700);
    setTimeout(()=>{w.classList.remove('on');toast(alien?L('프록시마 켄타우리 b에 도착했어요.','プロキシマ・ケンタウリbに到着しました。'):L('지구에 돌아왔어요.','地球に戻りました。'))},1500);
  }
  $('homeBtn').addEventListener('click',()=>warp(false));
  $('langBtn').addEventListener('click',()=>setLang(!xeno.on));
  /* 뒤로 가기로 돌아와도 지구에서 다시 시작 */
  addEventListener('pageshow',e=>{if(e.persisted&&S.alien)setMode(false)});
  return {bunSvg,bite,setCountryOpts,say:xeno.say};
}
