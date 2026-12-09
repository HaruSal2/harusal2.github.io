// 화면을 다루는 작은 도구들 (모든 페이지 공통)
export const $=id=>document.getElementById(id);
/* HTML 에 끼워 넣는 글자는 항상 이걸로 감싼다 */
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 링크는 https 주소만 허용 */
export const safeUrl=u=>/^https:\/\//.test(String(u||''))?String(u):'';
