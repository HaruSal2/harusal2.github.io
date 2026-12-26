// 외계어: 외계 모드 화면의 한국어를 '영어 문장을 뒤에서부터 쓴 글'로 바꿔 보여 준다.
// 화면에 보이는 글자(텍스트 노드)와 툴팁(title)만 바꾸고, 사람이 쓴 제보 내용과 숫자는 그대로 둔다.
// 한국어로 되돌릴 때는 바꾼 자리마다 기억해 둔 원래 글로 돌려놓는다. aria-label 은 화면 읽기 프로그램용이라 그대로 한국어.
// 일본어 화면이면 일본어 글을 i18n.js 가 기록해 둔 원래 한국어(JA2KO)로 찾아 같은 외계어로 바꾼다 (aria-label 은 그대로 일본어)
import {JA2KO} from '../../core/i18n.js?v=3cd7ce14';

const HANGUL=/[ㄱ-ㅎㅏ-ㅣ가-힣]/;
/* 화면 글 → 번역 열쇠(한국어). 일본어 글은 짝지어 둔 한국어로 */
const keyOf=s=>JA2KO.get(s)??(HANGUL.test(s)?s:undefined);   // 일본어 글에 사람이 쓴 한국어가 끼어도 짝을 먼저 찾는다

/* 프록시마 b 지역 이름 (지도 데이터 maps/pcb.js 의 ko, 지도 위 글자) */
const PLACE={
  '영원한 정오 분지':'Eternal Noon Basin','플레어 사막':'Flare Desert','유리모래 해변':'Glass Sand Beach',
  '붉은 해 전망대':'Red Sun Deck','고기만두 평원':'Meat Dumpling Plains','쌍둥이 별 언덕':'Twin Star Hill',
  '끝나지 않는 노을 호수':'Never-Ending Sunset Lake','네타로 고향 마을':"Netaro's Village",
  '네타로 고향 마을(추정)':"Netaro's Village (probably)",'얼음 밤바다':'Icy Night Sea',
  '지구 방향 안테나 기지':'Earthward Antenna Base','오로라 협곡':'Aurora Canyon',
  '프록시마 b':'Proxima b','일본':'Japan','한국':'Korea',
};
/* 통째로 맞는 문구 → 영어 */
const EN={...PLACE,
  /* 머리·바닥 (alien.js 의 ALIEN 문구 포함) */
  '외계별 여행지 제보지 · 프록시마 켄타우리 b':'Alien Travel Spot Reports · Proxima Centauri b',
  '외계별 여행지 제보지':'Alien Travel Spot Reports',
  '삐리. 여기는 네타로의 고향 프록시마 켄타우리 b, 지구에서 4.24광년. 한쪽은 늘 낮이고 한쪽은 늘 밤이에요. 1년이 11.2일이라 생일이 자주 와요.':
    "Beep. This is Proxima Centauri b, Netaro's hometown, 4.24 light-years from Earth. One side is always day and the other is always night. A year here is just 11.2 days, so birthdays come around a lot.",
  '외계 제보도 누구나 볼 수 있어요. 새로고침하거나 페이지를 나가면 지구로 돌아가요.':"Alien reports are open to everyone too. Refresh or leave this page and you'll be back on Earth.",
  '← 스탬프북으로':'← Back to the stamp book',
  '연수지 제보함 →':'Trip spot reports →','자유 우편함 →':'Free mailbox →','참고 자료 →':'References →',
  'Google로 로그인':'Sign in with Google','로그인됨':'Signed in','관리자로 로그인됨':'Signed in as admin','로그아웃':'Sign out','연결 중…':'Connecting…',
  /* 지도·목록 */
  '🌏 지구로 돌아가기':'🌏 Back to Earth','＋ 외계 여행지 제보하기':'＋ Report an alien travel spot','＋ 장소 추천하기':'＋ Recommend a spot',
  '불러오는 중…':'Loading…','추천 수':'Spots','타임라인':'Timeline','전체 최근 추천 보기':'See all latest spots',
  '아직 지구인의 제보가 없어요. 첫 외계 여행지를 알려 주세요!':'No reports from Earthlings yet. Tell us about the first alien travel spot!',
  '아직 추천이 없어요. 첫 추천을 남겨 주세요!':'No spots yet. Be the first to share one!',
  '방금':'Just now','수정됨':'Edited','익명 주임':'Anonymous Chief','수정':'Edit','삭제':'Delete',
  '좌표: 지구에서 4.24광년':'Coordinates: 4.24 light-years from Earth',
  '따봉':'Thumbs-up','따봉 취소':'Take back thumbs-up','로그인하면 따봉을 누를 수 있어요':'Sign in to give a thumbs-up',
  /* 제보 폼 */
  '외계 여행지 제보하기':'Report an alien travel spot','외계 여행지 제보 고치기':'Edit your alien travel spot',
  '장소 추천하기':'Recommend a spot','추천 수정하기':'Edit your spot',
  '나라':'Country','지역':'Region','장소 이름':'Place name','주소·찾아가는 법':'Address · how to get there','(선택)':'(optional)',
  '추천 포인트':"Why it's great",'사진 1장':'1 photo','올린 사진 지우기':'Remove the uploaded photo','닉네임':'Nickname',
  '(선택, 비우면 ‘익명 주임’)':'(optional; ‘Anonymous Chief’ if left blank)',
  '누구나 볼 수 있는 곳이에요. 개인정보나 다른 사람 얼굴이 나온 사진, 다른 사람이 찍은 사진이나 그린 그림은 올리지 말아 주세요.':"Anyone can see this. Please don't post personal info, photos with other people's faces, or photos and drawings made by someone else.",
  '취소':'Cancel','올리기':'Post','수정하기':'Save','지역을 골라 주세요':'Choose a region','닫기':'Close',
  /* 알림 */
  '프록시마 켄타우리 b에 도착했어요.':'Arrived at Proxima Centauri b.',
  'Google로 로그인하면 추천할 수 있어요.':'Sign in with Google to share a spot.',
  'Google로 로그인하면 따봉을 누를 수 있어요.':'Sign in with Google to give a thumbs-up.',
  '지역을 골라 주세요.':'Please choose a region.','장소 이름을 적어 주세요.':'Please write the place name.',
  '사진을 줄이는 중…':'Shrinking the photo…','수정했어요.':'Edited.','지웠어요.':'Deleted.','추천했어요. 고마워요!':'Shared. Thank you!',
  '추천은 올렸지만 사진은 올리지 못했어요.':"The report is up, but the photo didn't make it.",
  '사진이 너무 커요. 다른 사진을 골라 주세요.':'That photo is too big. Please pick another one.',
  '권한이 없어 처리하지 못했습니다. (보안 규칙 확인 필요)':"No permission, so that didn't go through. (Check the security rules)",
  '아직 추천 장소를 준비하고 있어요. (보안 규칙 적용 전)':'The spot board is still being set up. (Security rules not applied yet)',
  '추천을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.':"Couldn't load the spots. Please try again in a moment.",
  '추천 장소에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.':"Couldn't connect to the spot board. Please try again in a moment.",
};
/* 숫자나 이름이 끼는 문구. U(x): 사람이 쓴 글·오류 코드(뒤집지 않음), P(x): 지역·나라 이름 */
const U=s=>'\u0001'+String(s).replace(/[\u0001\u0002]/g,'')+'\u0002';
const P=s=>PLACE[s]??U(s);
const many=(n,w)=>`${n} ${w}${+n===1?'':'s'}`;
const RULES=[
  [/^(.+) 추천 (\d+)곳 · (\d+)개 지역$/,(c,n,m)=>`${P(c)}: ${many(n,'spot')} in ${many(m,'region')}`],
  [/^(.+) · 추천 (\d+)곳$/,(r,n)=>`${P(r)} · ${many(n,'spot')}`],
  [/^아직 (.+) 추천이 없어요\. 첫 추천을 남겨 주세요!$/,r=>`No spots in ${P(r)} yet. Be the first to share one!`],
  [/^‘(.+)’ 추천을 지울까요\? 되돌릴 수 없어요\.$/,x=>`Delete the spot ‘${U(x)}’? This can't be undone.`],
  [/^처리하지 못했습니다(?: \((.+)\))?\.$/,c=>`That didn't go through${c?` (${U(c)})`:''}.`],
  [/^로그인하지 못했습니다: (.*)$/,c=>`Couldn't sign in: ${U(c)}`],
];

/* 영어 문장을 뒤에서부터 쓴다. 숫자·사람이 쓴 글은 뒤집지 않고 자리만 옮기며, 괄호·따옴표는 거울처럼 바꾼다.
   맨 앞의 ←·＋·🌏, 맨 뒤의 → 는 누를 곳 표시라 제자리에 둔다 */
const MIRROR={'(':')',')':'(','[':']',']':'[','‘':'’','’':'‘','“':'”','”':'“'};
/* 외계어 글꼴에 없는 대문자(J는 빈 글자, V~Z는 없음)는 소문자로 */
const LOWER={J:'j',V:'v',W:'w',X:'x',Y:'y',Z:'z'};
const KEEP=/(\u0001[^\u0002]*\u0002|\d+(?:[.,:]\d+)*)/;
export function backward(s){
  const [,head='',body,tail='']=s.match(/^([←＋🌏]\s*)?([\s\S]*?)(\s*→)?$/u);
  return head+body.split(KEEP).map((p,i)=>i%2?p.replace(/[\u0001\u0002]/g,''):[...p].reverse().map(c=>MIRROR[c]||LOWER[c]||c).join('')).reverse().join('')+tail;
}
/* 한국어(또는 짝이 있는 일본어) 한 덩어리 → 외계어. 모르는 문구면 null (그대로 둠). 앞뒤 공백은 제자리 */
export function toAlien(ko){
  const k0=ko.trim(),k=k0&&keyOf(k0);if(!k||!HANGUL.test(k))return null;
  let en=EN[k];
  if(en==null)for(const [re,f] of RULES){const m=k.match(re);if(m){en=f(...m.slice(1));break}}
  if(en==null)return null;
  const lead=ko.length-ko.trimStart().length;
  return ko.slice(0,lead)+backward(en)+ko.slice(lead+k0.length);
}

/* 바꾸지 않는 곳: 언어 버튼(늘 읽히는 말), 사이트 언어 버튼, 워프 화면, 비공식 안내(.keep-ko, 늘 읽히게), 사람이 쓴 제보 내용(기본 닉네임 '익명 주임'만 바꿈) */
const SKIP='#langBtn,#siteLang,#warp,.keep-ko,script,style';
const ANON=new Set(['익명 주임','匿名の主任']);
const USER='.post h3,.post p:not(.meta),.post .meta>span:not(.coord)';

/* root 아래 화면 글자를 외계어로 바꾸고, 새로 그려지는 글자도 계속 바꾼다(start). stop 하면 원래 한국어로 */
export function alienLang(root=document.body){
  const ORIG=new WeakMap();   // 텍스트 노드·요소 → [한국어, 외계어]
  let on=false,obs=null,title=null;
  const mine=n=>{const e=n.parentElement;if(!e||e.closest(SKIP))return false;return !e.closest(USER)||ANON.has(n.data.trim())};
  function swap(){
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode();n;n=w.nextNode()){
      if(!n.data.trim()||!mine(n))continue;
      const a=toAlien(n.data);if(a==null)continue;
      ORIG.set(n,[n.data,a]);n.data=a;
    }
    for(const e of root.querySelectorAll('[title]')){
      const t=e.getAttribute('title');if(!t||e.closest(SKIP))continue;
      const a=toAlien(t);if(a==null)continue;
      ORIG.set(e,[t,a]);e.setAttribute('title',a);
    }
    {const a=toAlien(document.title);if(a!=null){title=[document.title,a];document.title=a}}
  }
  function restore(){
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode();n;n=w.nextNode()){const o=ORIG.get(n);if(o&&n.data===o[1])n.data=o[0]}
    for(const e of root.querySelectorAll('[title]')){const o=ORIG.get(e);if(o&&e.getAttribute('title')===o[1])e.setAttribute('title',o[0])}
    if(title&&document.title===title[1])document.title=title[0];
    title=null;
  }
  return {
    get on(){return on},
    /* 화면이 다시 그려져도 그리기 전에(마이크로태스크) 바뀌어서 한국어가 번쩍이지 않는다. 자기가 바꾼 글자엔 한글이 없어 다시 돌지 않음 */
    start(){if(on)return;on=true;swap();obs=new MutationObserver(swap);obs.observe(root,{subtree:true,childList:true,characterData:true})},
    stop(){if(!on)return;on=false;obs.disconnect();obs=null;restore()},
    /* confirm 처럼 화면 밖으로 나가는 문구용 */
    say:t=>on?(toAlien(t)??t):t,
  };
}
