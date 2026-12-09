// 계정 연결: 로그인 표시, 계정 기록 동기화, 사진 올리기, 승인된 제보 장소·관리자 행사 불러오기
import {$,esc,safeUrl} from '../../core/dom.js';
import {shrink} from '../../core/image.js';
import {spotOf,spotOk} from './model.js';
import {pairUser} from './pair.js';
import {MAXPH,render,renderHead} from './render.js';
import {SK,put,saveLocal,savePrefs,setSty,setThm,st} from './state.js';
import {toast} from './ui.js';

export async function upload(input,id){
  const v=st.S.visits[id];if(!v||!st.FB||!st.uid)return;const left=MAXPH-(v.ph||[]).length,picked=[...input.files];input.value='';
  if(left<=0){toast(`사진은 장소마다 ${MAXPH}장까지 올릴 수 있어요.`,null);return}
  const files=picked.slice(0,left);if(!files.length)return;
  toast('사진을 올리는 중…',null);
  for(const f of files){
    try{
      let full=await shrink(f,640,.7);if(full.length>900000)full=await shrink(f,480,.6);
      const th=await shrink(f,160,.7),pid='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      await st.FB.set('users/'+st.uid+'/photos/'+pid,{full,place:id,at:Date.now()});st.PHC[pid]=full;
      v.ph=(v.ph||[]).concat({id:pid,t:th});
    }catch(err){toast('사진을 올리지 못했습니다.',null)}
  }
  put('v_'+id,v);render();toast(picked.length>files.length?`사진은 장소마다 ${MAXPH}장까지라 ${files.length}장만 저장했습니다.`:'사진을 저장했습니다.',null);
}

export function acct(){
  const a=$('acct');if(!st.FB){a.innerHTML='';return}
  a.innerHTML=st.uid?`${st.FB.photo?`<img src="${esc(st.FB.photo)}" alt="" referrerpolicy="no-referrer">`:''}<span>${esc(st.FB.name||'로그인됨')}</span><button class="btn ghost" type="button" data-auth="out">로그아웃</button>`:`<button class="btn" type="button" data-auth="in" style="--c:var(--ink)">Google로 로그인</button>`;
}
let unsub=null;
export function attach(api){
  st.FB=api;acct();
  if(st.FB.query)st.FB.query('spots','ok',true).then(docs=>{st.SPOTS=docs.filter(spotOk).map(spotOf);try{localStorage.setItem(SK,JSON.stringify(st.SPOTS))}catch(e){}render()}).catch(()=>{});
  st.FB.watch('events',docs=>{const m={};docs.forEach(([id,x])=>{m[id]={title:String(x.title||''),ko:String(x.ko||''),cat:String(x.cat||''),venue:String(x.venue||''),start:String(x.start||''),end:String(x.end||''),note:String(x.note||''),url:safeUrl(x.url),hidden:!!x.hidden}});st.EXTRA=m;if(st.view==='events'&&!(document.activeElement&&document.activeElement.closest('#evform')))render();else renderHead()});
  st.FB.onUser(u=>{
    if(unsub){unsub();unsub=null}
    st.uid=u?u.uid:null;st.isAdmin=!!(u&&st.FB.admin&&u.uid===st.FB.admin);acct();
    pairUser(st.uid);   // 내 페어 연수 방 목록 다시 불러오기 (로그아웃이면 닫기)
    if(!st.uid){$('sync').textContent='로그인하지 않으면 체크 기록은 이 브라우저에만 저장됩니다. Google로 로그인하면 계정에 저장돼 어느 기기에서나 이어서 쓸 수 있습니다.';render();return}
    let first=true;
    unsub=st.FB.watch('users/'+st.uid+'/items',docs=>{
      if(first&&!docs.some(([id])=>id!=='prefs')&&(Object.keys(st.S.visits).length||st.S.custom.length)){
        first=false;Object.entries(st.S.visits).forEach(([k,v])=>st.FB.set('users/'+st.uid+'/items/v_'+k,{d:v.d||'',m:v.m||'',ph:(v.ph||[]).filter(x=>x&&typeof x==='object')}).catch(()=>{}));st.S.custom.forEach(p=>st.FB.set('users/'+st.uid+'/items/c_'+p.id,p).catch(()=>{}));savePrefs();
        toast('이 브라우저의 기록을 계정으로 옮겼습니다.',null);return;
      }
      first=false;const v={},cu=[];
      docs.forEach(([id,x])=>{if(id.startsWith('v_'))v[id.slice(2)]={d:String(x.d||''),m:String(x.m||''),ph:Array.isArray(x.ph)?x.ph.filter(p=>p&&typeof p==='object').slice(0,30):[]};else if(id.startsWith('c_'))cu.push({id:id.slice(2),cls:String(x.cls||''),trip:String(x.trip||''),ko:String(x.ko||''),jp:'',area:String(x.area||''),note:String(x.note||'')})});
      const pf=docs.find(([id])=>id==='prefs');
      if(pf){setSty(String(pf[1].sty||''));if(pf[1].thm)setThm(String(pf[1].thm))}else savePrefs();
      st.S.visits=v;st.S.custom=cu;saveLocal();
      $('sync').textContent=`로그인됨 (${st.FB.name||'내 계정'}). 체크 기록과 사진은 계정에 저장되고 나만 볼 수 있습니다.${st.isAdmin?' 관리자 계정이라 오프라인 행사를 추가·수정할 수 있습니다.':' 계정 ID: '+st.uid}`;
      if(!document.activeElement||!document.activeElement.closest('.visit,#add,#evform'))render();
    },err=>{$('sync').textContent='계정 기록을 불러오지 못했습니다 ('+(err&&err.code||'오류')+'). 이 브라우저에만 저장합니다.'});
  });
}
