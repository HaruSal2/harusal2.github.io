// 한국어·일본어. 언어는 페이지를 열 때 한 번 정하고(LANG), 바꿀 때는 고른 언어를 기억하고 새로고침한다.
// 정하는 순서: 이 브라우저에서 고른 언어 → 처음 온 사람은 브라우저 언어가 일본어면 일본어 → 아니면 한국어.
// (각 페이지 head 의 짧은 스크립트도 같은 순서로 <html lang> 을 먼저 정해 둔다. 일본어 글꼴이 제대로 고르게)
// 글 넣는 법:
//   JS   t('한국어','日本語')  — 한국어 화면이면 앞, 일본어 화면이면 뒤
//   HTML data-ja(글자만) · data-ja-html(링크 등 마크업 포함, 코드에 적은 글만) · data-ja-ph(placeholder) · data-ja-aria(aria-label)
//        · data-ja-title(title) · data-ja-alt(alt) · data-ja-content(meta content)
export const LK='18trip-lang';
export const LANG=(()=>{try{const v=localStorage.getItem(LK);if(v==='ko'||v==='ja')return v}catch(e){}return /^ja\b/i.test(navigator.language||'')?'ja':'ko'})();
export const JA=LANG==='ja';

/* 일본어 글 → 원래 한국어. 누이카츠 외계어(한국어 → 거꾸로 쓴 영어)가 일본어 화면도 바꿀 수 있게 t() 와 HTML 이 기록해 둔다 */
export const JA2KO=new Map();
export function t(ko,ja){
  if(!JA)return ko;
  if(typeof ja==='string'&&typeof ko==='string'&&ja!==ko)JA2KO.set(ja.trim(),ko.trim());
  return ja;
}

const ATTR=[['jaPh','placeholder'],['jaAria','aria-label'],['jaTitle','title'],['jaAlt','alt'],['jaContent','content']];
const kebab=k=>k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
/* 페이지에 적힌 글을 일본어로 (일본어 화면일 때만) */
export function applyStatic(root=document){
  if(!JA)return;
  for(const e of root.querySelectorAll('[data-ja]')){JA2KO.set(e.dataset.ja.trim(),e.textContent.trim());e.textContent=e.dataset.ja}
  for(const e of root.querySelectorAll('[data-ja-html]'))e.innerHTML=e.dataset.jaHtml;
  for(const [k,a] of ATTR)for(const e of root.querySelectorAll(`[data-${kebab(k)}]`)){const o=e.getAttribute(a);if(o)JA2KO.set(e.dataset[k].trim(),o.trim());e.setAttribute(a,e.dataset[k])}
}
export function setLang(l){try{localStorage.setItem(LK,l)}catch(e){}location.reload()}

/* 언어 버튼(#siteLang): 지금이 한국어면 '日本語', 일본어면 '한국어'. 글자는 그 언어로 읽히게 lang 도 붙인다 */
export function langButton(){
  const b=document.getElementById('siteLang');if(!b)return;
  b.textContent=JA?'한국어':'日本語';b.lang=JA?'ko':'ja';
  b.setAttribute('aria-label',JA?'한국어로 보기 (韓国語で表示)':'日本語で表示 (일본어로 보기)');
  b.hidden=false;b.addEventListener('click',()=>setLang(JA?'ko':'ja'));
}

/* 페이지 시작: 적힌 글 바꾸기 + 버튼. 일본어 화면은 바꾸는 동안 숨겨 둔 것(i18n-wait)을 푼다 */
document.documentElement.lang=LANG;
applyStatic();
langButton();
document.documentElement.classList.remove('i18n-wait');
