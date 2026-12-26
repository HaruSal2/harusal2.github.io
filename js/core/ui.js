// 연수지 제보함·누이카츠 추천 장소·우편함이 같이 쓰는 화면 조각: 토스트, 계정 표시, 오류 문구, 닉네임 기억
import {$} from './dom.js?v=3cd7ce14';
import {t as L} from './i18n.js?v=3cd7ce14';

export function toast(msg){
  let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}
  t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),3200);
}

/* 상단 계정 표시: 로그인 버튼 또는 로그아웃 버튼 */
export function accountUI(el,api,state){
  const draw=()=>{
    if(!api){el.innerHTML=`<span class="note">${L('연결 중…','接続中…')}</span>`;return}
    el.innerHTML=state.uid?`<span class="note">${state.uid===api.admin?L('관리자로 로그인됨','管理者でログイン中'):L('로그인됨','ログイン中')}</span><button class="btn ghost sm" type="button" data-auth="out">${L('로그아웃','ログアウト')}</button>`:`<button class="btn sm" type="button" data-auth="in">${L('Google로 로그인','Googleでログイン')}</button>`;
  };
  el.addEventListener('click',e=>{const b=e.target.closest('[data-auth]');if(!b||!api)return;(b.dataset.auth==='in'?api.signIn():api.signOut())
    .catch(err=>{const c=err&&err.code||'';toast(L('로그인하지 못했습니다: '+c,'ログインできませんでした: '+c))})});
  return draw;
}

/* 권한이 없을 때(보안 규칙이 아직 적용 전일 때 등) 보여줄 문구 */
export const errMsg=e=>{const c=(e&&e.code)||'';const x=c?` (${c})`:'';return /permission/.test(c)?L('권한이 없어 처리하지 못했습니다. (보안 규칙 확인 필요)','権限がないため処理できませんでした。（セキュリティルールの確認が必要）'):L(`처리하지 못했습니다${x}.`,`処理できませんでした${x}。`)};
/* 닉네임을 비워 두면 보이는 이름 */
export const anon=()=>L('익명 주임','匿名の主任');

/* 닉네임은 이 브라우저에 기억해 두고 다음 글쓰기 때 채워 줌 */
export const NICK_KEY='18trip-nick';
export const getNick=()=>{try{return localStorage.getItem(NICK_KEY)||''}catch(e){return ''}};
export const setNick=v=>{try{localStorage.setItem(NICK_KEY,v)}catch(e){}};
