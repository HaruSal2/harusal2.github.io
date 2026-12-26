// 공용 창(dialog)과 되돌리기 가능한 토스트
import {$} from '../../core/dom.js?v=3cd7ce14';
import {st} from './state.js?v=3cd7ce14';
import {t} from '../../core/i18n.js?v=3cd7ce14';

/* 아이폰·아이패드: 다운로드(download 링크)는 사진첩이 아니라 '파일' 앱으로 들어가서 찾기 어렵다.
   그래서 이미지를 꾹 눌러 '사진 앱에 저장'하라고 안내하고, 다운로드는 '파일로 저장'으로 작게 남긴다 */
export const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||((navigator.platform==='MacIntel'||/Macintosh/.test(navigator.userAgent))&&navigator.maxTouchPoints>1);   // 아이패드는 맥처럼 보이지만 터치가 된다
export const saveHint=()=>IOS?`<p class="savehint">${t('사진첩에 저장하려면 아래 이미지를 <b>꾹 눌러</b> <b>사진 앱에 저장</b>을 눌러 주세요.','写真アプリに保存するには、下の画像を<b>長押し</b>して<b>「“写真”に保存」</b>を選んでください。')}</p>`:'';
export const saveLink=(href,file,id='')=>`<a class="btn${IOS?' ghost':''}"${id?` id="${id}"`:''} href="${href}" download="${file}">${IOS?t('파일로 저장','ファイルに保存'):t('이미지 저장','画像を保存')}</a>`;

export function openDlg(body,act){$('dlg-body').innerHTML=body;$('dlg-act').innerHTML=act;try{$('dlg').showModal()}catch(e){$('dlg').setAttribute('open','')}}

/* fn 을 주면 '되돌리기' 버튼이 붙는다. 창이 열려 있으면 창 안에 띄워서 가려지지 않게 */
export function toast(msg,fn,cls){st.undo=fn;const t=$('toast'),d=document.querySelector('dialog[open]');if(t.parentNode!==(d||document.body))(d||document.body).appendChild(t);t.className='toast show'+(cls?' '+cls:'');$('toast-t').textContent=msg;$('toast-undo').style.display=fn?'':'none';clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('show'),cls==='lime'?2200:5000)}
export const smooth=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
