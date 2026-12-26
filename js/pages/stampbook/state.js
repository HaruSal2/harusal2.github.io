// 스탬프북의 상태 한곳. 다른 모듈은 st.X 로 읽고 쓴다.
// 이 브라우저 저장(localStorage)과, 로그인했으면 계정(Firestore users/{uid}/items) 저장도 여기서.
import {$} from '../../core/dom.js?v=3cd7ce14';
import {t} from '../../core/i18n.js?v=3cd7ce14';

export const LK='18trip-stampbook-v1';
/* 연수지 제보함에서 관리자가 승인한 장소를 미리 담아 두는 곳(SK)과 반 목록 */
export const SK='18trip-spots-v1',SPCLS=['asa','hiru','yu','yoru','hama'];
export const STY=['ticket','passport'];   // 예전에 고른 'postage'(우표, 없앰)는 저장돼 있어도 무시되고 승차권으로
export const THM=['auto','light','dark'];

/* 화면 상태: S = 방문·직접 추가 장소, EXTRA = 관리자가 고친 행사, FB = Firebase 창구(null 연결 중, false 쓸 수 없음), SPOTS = 승인된 제보 장소
   owner = S 가 누구의 기록인지. 로그인 중엔 계정 기록을 이 브라우저에도 복사해 두고(다음에 열 때 바로 보이게) 계정 uid 를 붙여 둔다.
   null 이면 로그인하지 않고 이 브라우저에만 남긴 기록. 로그아웃하면 계정 기록 복사본은 지운다 (sync.js) */
export const st={S:{visits:{},custom:[]},owner:null,EXTRA:{},FB:null,uid:null,isAdmin:false,PHC:{},cur:'asa',view:'class',filter:'all',who:null,evf:'up',evq:'',evsort:null,undo:null,SPOTS:[],sty:'ticket',thm:'auto',hide:{abroad:false,gone:false}};
try{const s=JSON.parse(localStorage.getItem(LK)||'null');if(s){st.S.visits=s.visits||{};st.S.custom=s.custom||[];st.owner=typeof s.owner==='string'?s.owner:null}}catch(e){}
try{st.SPOTS=(JSON.parse(localStorage.getItem(SK)||'[]')||[]).filter(p=>p&&/^s_[\w-]+$/.test(p.id)&&SPCLS.includes(p.cls))}catch(e){}
try{const v=localStorage.getItem('18trip-stamp-style');if(STY.includes(v))st.sty=v}catch(e){}
try{const v=localStorage.getItem('18trip-theme');if(THM.includes(v))st.thm=v}catch(e){}
/* 목록에서 빼기: abroad = JPN 외 연수지, gone = 지금 못 가는 곳. 이 브라우저에만 저장 (기본은 다 보임) */
export const HIDE='18trip-hide';
try{(localStorage.getItem(HIDE)||'').split(',').forEach(k=>{if(k in st.hide)st.hide[k]=true})}catch(e){}
export const setHide=k=>{if(!(k in st.hide))return;st.hide[k]=!st.hide[k];try{const v=Object.keys(st.hide).filter(x=>st.hide[x]).join(',');if(v)localStorage.setItem(HIDE,v);else localStorage.removeItem(HIDE)}catch(e){}};

/* 저장: 이 브라우저에 먼저, 로그인했으면 계정에도 */
export const saveLocal=()=>{try{localStorage.setItem(LK,JSON.stringify({...st.S,owner:st.owner}))}catch(e){}};
/* 로그아웃: 계정 기록 복사본·사진 캐시를 화면과 이 브라우저에서 지운다 */
export const forgetAccount=()=>{st.S={visits:{},custom:[]};st.owner=null;st.PHC={};st.undo=null;try{localStorage.removeItem(LK)}catch(e){}};
export const put=(key,val)=>{saveLocal();if(st.FB&&st.uid)st.FB.set('users/'+st.uid+'/items/'+key,val).catch(()=>{$('sync').textContent=t('저장에 실패했습니다. 이 브라우저에는 남아 있습니다.','保存できませんでした。このブラウザには残っています。')})};
export const drop=key=>{saveLocal();if(st.FB&&st.uid)st.FB.del('users/'+st.uid+'/items/'+key).catch(()=>{})};
/* 도장 모양·화면 모드 */
export const setSty=v=>{if(!STY.includes(v))return false;st.sty=v;try{localStorage.setItem('18trip-stamp-style',v)}catch(e){}return true};
export const setThm=v=>{if(!THM.includes(v))return false;st.thm=v;const r=document.documentElement;if(v==='auto')delete r.dataset.theme;else r.dataset.theme=v;try{if(v==='auto')localStorage.removeItem('18trip-theme');else localStorage.setItem('18trip-theme',v)}catch(e){}return true};
export const savePrefs=()=>{if(st.FB&&st.uid)st.FB.set('users/'+st.uid+'/items/prefs',{sty:st.sty,thm:st.thm}).catch(()=>{})};
