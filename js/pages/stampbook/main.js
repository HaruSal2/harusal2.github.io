// 스탬프북 시작점: 클릭·입력을 연결하고 첫 화면을 그린 뒤 계정을 붙인다
import {$,esc,safeUrl} from '../../core/dom.js?v=3cd7ce14';
import {connectStampbook} from '../../core/firebase.js?v=3cd7ce14';
import {t as L} from '../../core/i18n.js?v=3cd7ce14';
import {CLS} from '../../data/classes.js?v=3cd7ce14';
import {EVENTS} from '../../data/events.js?v=3cd7ce14';
import {openCard,setCardSty,shareText} from './card.js?v=3cd7ce14';
import {openTimelineImage} from './tlimage.js?v=3cd7ce14';
import {evList,today} from './model.js?v=3cd7ce14';
import {normCode,setPendingJoin} from './pair.js?v=3cd7ce14';
import {initPair,pairChange,pairClick} from './pairview.js?v=3cd7ce14';
import {IMGRE,render,renderEvents,renderHead} from './render.js?v=3cd7ce14';
import {drop,put,savePrefs,setHide,setSty,setThm,st} from './state.js?v=3cd7ce14';
import {attach,upload} from './sync.js?v=3cd7ce14';
import {openDlg,smooth,toast} from './ui.js?v=3cd7ce14';

$('dlg').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(e.target===$('dlg')||(b&&b.dataset.close)){$('dlg').close();return}
  if(!b)return;
  if(b.dataset.csty){setCardSty(b.dataset.csty);return}
  if(b.dataset.copy){try{await navigator.clipboard.writeText(shareText());toast(L('복사되었습니다.','コピーしました。'),null,'lime')}catch(err){toast(L('복사하지 못했습니다.','コピーできませんでした。'),null)}}
  if(b.dataset.phdel){const [pid,ph]=b.dataset.phdel.split('|');const v=st.S.visits[pid];if(v){v.ph=(v.ph||[]).filter(x=>x.id!==ph);put('v_'+pid,v);if(st.FB&&st.uid)st.FB.del('users/'+st.uid+'/photos/'+ph).catch(()=>{});delete st.PHC[ph];$('dlg').close();render();toast(L('사진을 지웠습니다.','写真を削除しました。'),null)}}
});
$('dlg').addEventListener('close',()=>{const t=$('toast');if(t.parentNode!==document.body)document.body.appendChild(t)});
$('toast-undo').addEventListener('click',()=>{if(st.undo)st.undo();st.undo=null;$('toast').classList.remove('show')});
function go(h){
  /* 초대 링크(#join=코드): 코드를 기억해 두고 주소에서는 지운다 (주소창을 그대로 공유해도 코드가 새지 않게) */
  if(h.startsWith('join=')){setPendingJoin(normCode(h.slice(5)));history.replaceState(null,'',location.pathname+location.search+'#pair');h='pair'}
  if(h==='timeline'||h==='events'||h==='pair'){st.view=h}
  else{st.view='class';st.who=null;st.cur=CLS.some(c=>c.id===h)?h:'asa'}
  st.filter='all';render();
}
$('sty').addEventListener('click',e=>{const b=e.target.closest('[data-sty]');if(!b)return;setSty(b.dataset.sty);savePrefs();renderHead()});
$('thm').addEventListener('click',e=>{const b=e.target.closest('[data-thm]');if(!b)return;setThm(b.dataset.thm);savePrefs();renderHead()});
$('hide').addEventListener('click',e=>{const b=e.target.closest('[data-hide]');if(!b)return;setHide(b.dataset.hide);render()});   // 목록·개수를 다시 그린다 (render 가 renderHead 도 부름)
$('stamps').addEventListener('click',e=>{const b=e.target.closest('.stamp');if(!b)return;if(location.hash.slice(1)===b.dataset.cls)go(b.dataset.cls);else location.hash=b.dataset.cls;$('page').scrollIntoView({behavior:smooth()})});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('.tab');if(!b||!b.dataset.tab)return;const k=b.dataset.tab;if(k==='card'){openCard();return}if(location.hash.slice(1)===k)go(k);else location.hash=k;$('page').scrollIntoView({behavior:smooth()})});
addEventListener('hashchange',()=>go(location.hash.slice(1)));
$('info').addEventListener('click',e=>{
  const m=e.target.closest('[data-who]');if(m){st.who=st.who===m.dataset.who?null:m.dataset.who;st.view=st.who?'chara':'class';render();$('view').scrollIntoView({behavior:smooth()});return}
  const a=e.target.closest('[data-go]');if(!a)return;e.preventDefault();if(st.view!=='class'||st.filter!=='all'){st.view='class';st.who=null;st.filter='all';render()}const t=$(a.dataset.go);if(t)t.scrollIntoView({behavior:smooth()});
});
$('filters').addEventListener('input',e=>{if(e.target.id==='evq'){st.evq=e.target.value;renderEvents()}});
$('filters').addEventListener('change',e=>{if(e.target.id==='evsort'){st.evsort=e.target.value;renderEvents()}});
$('filters').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;if(b.dataset.back){st.view='class';st.who=null;render();return}if(b.dataset.evf){st.evf=b.dataset.evf;render();return}st.filter=b.dataset.f;render()});
$('view').addEventListener('click',e=>{
  if(st.view==='pair'){pairClick(e);return}
  if(e.target.closest('[data-tlimg]')){openTimelineImage();return}
  if(e.target.closest('[data-evall]')){st.evf='all';render();return}
  const ev=e.target.closest('[data-ev]');if(ev){e.preventDefault();location.hash='events';setTimeout(()=>{const x=$('ev-'+ev.dataset.ev);if(x)x.scrollIntoView({behavior:smooth()})},50);return}
  const g2=e.target.closest('[data-go2]');if(g2){e.preventDefault();const cls=g2.getAttribute('href').slice(1);location.hash=cls;setTimeout(()=>{const x=$(g2.dataset.go2);if(x)x.scrollIntoView({behavior:smooth()})},50);return}
  const ed=e.target.closest('[data-evedit]');if(ed){const x=evList().find(z=>z.id===ed.dataset.evedit),f=$('evform');if(!x||!f)return;['id','title','cat','venue','start','end','note','url'].forEach(k=>{if(f[k])f[k].value=k==='title'?(x.ko||x.title):(x[k]||'')});f.querySelector('[data-evdel]').hidden=false;f.scrollIntoView({behavior:smooth()});return}
  const dl=e.target.closest('[data-evdel]');if(dl){const f=$('evform'),id=f.id.value;if(!id||!st.FB)return;st.FB.set('events/'+id,{hidden:true}).then(()=>{document.activeElement&&document.activeElement.blur();if(st.view==='events')render()}).then(()=>toast('행사를 숨겼습니다.',()=>st.FB.del('events/'+id).catch(()=>{}))).catch(()=>toast('행사를 고칠 권한이 없습니다.',null));return}
  const b=e.target.closest('[data-act]');if(!b||b.tagName==='INPUT'&&b.dataset.act!=='upload')return;
  const li=b.closest('.pl'),id=li?li.dataset.id:'';
  if(b.dataset.act==='photo'){const pid=li?li.dataset.id:b.closest('[data-tl]').dataset.tl,ph=b.dataset.ph;openDlg(`<img id="bigph" src="${b.querySelector('img').src}" alt="${L('방문 사진','訪問の写真')}">`,`${st.uid?`<button class="btn ghost" data-phdel="${esc(pid)}|${ph}">${L('사진 지우기','写真を削除')}</button>`:''}<button class="btn" data-close="1">${L('닫기','閉じる')}</button>`);
    (st.PHC[ph]?Promise.resolve(st.PHC[ph]):st.FB&&st.uid?st.FB.get('users/'+st.uid+'/photos/'+ph).then(x=>x&&x.full):Promise.resolve(null)).then(full=>{if(full&&IMGRE.test(full)){st.PHC[ph]=full;const im=$('bigph');if(im)im.src=full}}).catch(()=>{});return}
  if(b.dataset.act==='toggle'){
    const old=st.S.visits[id];
    if(old){delete st.S.visits[id];drop('v_'+id);render();toast(L('방문 체크를 지웠습니다.','訪問チェックを外しました。'),()=>{st.S.visits[id]=old;put('v_'+id,old);render()})}
    else{st.S.visits[id]={d:today(),m:'',ph:[]};put('v_'+id,st.S.visits[id]);render();document.querySelectorAll(`.pl[data-id="${CSS.escape(id)}"]`).forEach(x=>x.classList.add('pop'))}
  }else if(b.dataset.act==='del'){
    const i=st.S.custom.findIndex(p=>p.id===id);if(i<0)return;const p=st.S.custom[i],v=st.S.visits[id];
    st.S.custom.splice(i,1);delete st.S.visits[id];drop('c_'+id);if(v)drop('v_'+id);render();
    toast(L(`‘${p.ko}’을(를) 삭제했습니다.`,`「${p.ko}」を削除しました。`),()=>{st.S.custom.push(p);put('c_'+id,p);if(v){st.S.visits[id]=v;put('v_'+id,v)}render()});
  }
});
$('view').addEventListener('change',e=>{
  if(st.view==='pair'){pairChange(e);return}
  const t=e.target;if(!t.dataset.act)return;const li=t.closest('.pl');if(!li)return;const id=li.dataset.id,v=st.S.visits[id];if(!v)return;
  if(t.dataset.act==='upload'){upload(t,id);return}
  if(t.dataset.act==='date')v.d=t.value;else v.m=t.value.slice(0,200);
  put('v_'+id,v);
});
$('view').addEventListener('submit',e=>{
  if(!e.target.matches('#evform'))return;e.preventDefault();const f=e.target;
  const id=f.id.value||'u'+Date.now().toString(36),base=EVENTS.find(x=>x.id===id);
  const doc={title:f.title.value.trim(),ko:base?f.title.value.trim():'',cat:f.cat.value,venue:f.venue.value.trim(),start:f.start.value||(base&&base.start.length<10?base.start:''),end:f.end.value||(base&&base.end.length<10?base.end:''),note:f.note.value.trim(),url:safeUrl(f.url.value.trim())};
  if(base)doc.title=base.title;   // 날짜 칸에 못 넣는 미정 날짜(YYYY-MM·YYYY)는 비워 두면 원래 값 그대로
  st.FB.set('events/'+id,doc).then(()=>{toast('행사를 저장했습니다.',null);f.reset();f.id.value='';document.activeElement&&document.activeElement.blur();if(st.view==='events')render()}).catch(()=>toast('행사를 고칠 권한이 없습니다.',null));
});
$('add').addEventListener('submit',e=>{
  e.preventDefault();const f=e.target,ko=f.name.value.trim();if(!ko)return;
  const p={id:'u'+Date.now().toString(36),cls:st.cur,trip:f.trip.value,ko,jp:'',area:f.area.value.trim(),note:f.note.value.trim()};
  st.S.custom.push(p);put('c_'+p.id,p);f.name.value='';f.area.value='';f.note.value='';st.filter='all';render();toast(L(`‘${ko}’을(를) 추가했습니다.`,`「${ko}」を追加しました。`),null);
});

initPair({render,renderHead});
go(location.hash.slice(1));
document.documentElement.classList.remove('booting');
$('acct').addEventListener('click',e=>{const b=e.target.closest('[data-auth]');if(!b||!st.FB)return;(b.dataset.auth==='in'?st.FB.signIn():st.FB.signOut()).catch(err=>toast(L('로그인하지 못했습니다: ','ログインできませんでした: ')+(err&&err.code||''),null))});
/* Firebase 붙이기. 테스트에서는 window.__fb 에 가짜를 미리 넣어 둔다 */
if(window.__fb)attach(window.__fb);
else connectStampbook().then(api=>{if(api){window.__fb=api;attach(api)}else noFB()}).catch(noFB);
/* 연결 실패·설정 없음: 로그인 없이 이 브라우저 저장만으로 계속. 페어 연수 타임라인은 '쓸 수 없어요'로 (false = 시도했지만 없음) */
function noFB(){st.FB=false;if(st.view==='pair')render()}
