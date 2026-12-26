// 순례 카드: 캔버스에 요약 이미지를 그리고, 공유 창을 띄움
import {$} from '../../core/dom.js?v=3cd7ce14';
import {JA,t as L} from '../../core/i18n.js?v=3cd7ce14';
import {CLS,COL,CO,CT} from '../../data/classes.js?v=3cd7ce14';
import {allPlaces,cnt,every,hideLabel,overlap,today,tripsOf} from './model.js?v=3cd7ce14';
import {TILT} from './stamps.js?v=3cd7ce14';
import {STY,st} from './state.js?v=3cd7ce14';
import {openDlg,saveHint,saveLink} from './ui.js?v=3cd7ce14';

/* CSS 변수 색을 캔버스에서 쓸 수 있게 실제 색 값으로 바꾸기 */
export function resolved(v){const e=document.createElement('i');e.style.color=v;document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c}
/* 순례 카드의 도장: 화면의 도장 2종(승차권·여권 도장)과 같은 모양으로 그림 */
export function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
export function cardLab(g,x,y,full,txt,align,col,font){
  g.textAlign=align;g.font=font;
  if(!full){g.fillStyle=col;g.fillText(txt,x,y);return}
  const t=L('순례 완료','巡礼完了'),w=g.measureText(t).width+32,lx=align==='left'?x:align==='right'?x-w:x-w/2;
  g.fillStyle='#c8ff46';rr(g,lx,y-34,w,46,23);g.fill();g.fillStyle=resolved('var(--lime-ink)');g.textAlign='left';g.fillText(t,lx+16,y);
}
/* 일본어 화면: 캔버스 글꼴 끝에 Noto Sans JP 를 붙인다(한국어 글꼴엔 일본어 글자가 없어서).
   웹 글꼴은 글자 묶음별로 쪼개져 있어서, 카드에 그릴 글자를 SAMPLE 로 모두 미리 받아 둔다. 빠진 글자는 처음 그릴 때 다른 글꼴로 나온다. 카드 문구를 바꾸면 여기도 같이 고칠 것 */
const JF=JA?',"Noto Sans JP"':'';
const SAMPLE=()=>CLS.map(c=>c.ko+c.unit+c.jp).join('')+hideLabel()+L('18TRIP 스탬프북 기준순례 완료연수지곳지금까지 찍은 도장요코하마·기타 성지팬이 만든 비공식 사이트','18TRIP スタンプブック時点巡礼完了研修地か所これまでに押したスタンプ横浜・その他の聖地ファンが作った非公式サイト')+'0123456789/%. ·';
const FONTS=['72px "Do Hyeon"','500 34px SUIT','600 30px SUIT','700 28px SUIT'].map(f=>f+JF).concat('700 28px "Noto Sans JP"');
/* 카드 배치: 양옆 여백 m, 도장 한 칸 w×h, 위아래 칸 사이 gap, 첫 칸 위치 top. 좌우 칸은 양옆 여백에 붙여서 가운데가 빈다 */
const LAY={m:84,w:416,h:300,gap:60,top:538};
/* 도장 모양별 카드 그림 (Strategy). 화면 쪽 짝은 stamps.js 의 STAMP_HTML */
const STAMP_DRAW={
  passport(g,c,{y,w,h,k,full,ct:col,lab,cx}){   // 여권 도장은 잉크라 글자용 진한 색(ct)으로. 440×330 칸 기준으로 그리고 칸 크기에 맞춰 통째로 줄인다
    const deg=parseFloat(TILT[c.id])||0,bw=380,bh=260,z=Math.min(w/440,h/330);
    g.translate(cx,y+h/2);g.scale(z,z);g.rotate(deg*Math.PI/180);if(!k)g.globalAlpha=.65;
    g.strokeStyle=col;g.lineWidth=6;rr(g,-bw/2,-bh/2,bw,bh,24);g.stroke();g.lineWidth=2;rr(g,-bw/2-10,-bh/2-10,bw+20,bh+20,32);g.stroke();
    g.fillStyle=col;g.textAlign='center';g.font='700 28px SUIT'+JF;const ut=JA?c.unit:c.unit+' · ',cj=JA?'':c.jp;const jw=(g.font='700 28px "Noto Sans JP"',g.measureText(cj).width);g.font='700 28px SUIT'+JF;const uw=g.measureText(ut).width;
    g.textAlign='left';g.fillText(ut,-(uw+jw)/2,-bh/2+56);g.font='700 28px "Noto Sans JP"';g.fillText(cj,-(uw+jw)/2+uw,-bh/2+56);
    g.setLineDash([6,6]);g.lineWidth=2;g.beginPath();g.moveTo(-bw/2+30,-bh/2+76);g.lineTo(bw/2-30,-bh/2+76);g.stroke();g.setLineDash([]);
    g.textAlign='center';g.font='92px "Do Hyeon"'+JF;g.fillText(c.ko,0,40);
    cardLab(g,0,bh/2-34,full,lab,'center',col,'700 32px SUIT'+JF);
  },
  ticket(g,c,{x,y,w,h,bgc,n,k,full,tn,col,ink,mute,co:on,tint,soft,trk,lab}){
    const top=76,r=28,body=y+top;
    g.fillStyle=tint;rr(g,x,y,w,h,r);g.fill();
    g.save();rr(g,x,y,w,h,r);g.clip();g.fillStyle=col;g.fillRect(x,y,w,top);g.restore();
    g.fillStyle=on;g.font='700 30px SUIT'+JF;g.textAlign='left';g.fillText(c.unit,x+28,y+49);g.font='700 30px "Noto Sans JP"';g.textAlign='right';if(!JA)g.fillText(c.jp,x+w-28,y+49);
    g.strokeStyle=soft;g.lineWidth=3;g.setLineDash([12,8]);g.beginPath();g.moveTo(x+22,body);g.lineTo(x+w-22,body);g.stroke();g.setLineDash([]);
    g.fillStyle=bgc;g.beginPath();g.arc(x,body,16,0,7);g.arc(x+w,body,16,0,7);g.fill();
    g.fillStyle=ink;g.textAlign='left';g.font='82px "Do Hyeon"'+JF;g.fillText(c.ko,x+28,body+106);
    const by=body+136,bwid=w-56;g.fillStyle=trk;rr(g,x+28,by,bwid,12,6);g.fill();if(k){g.fillStyle=col;rr(g,x+28,by,Math.max(12,bwid*k/n),12,6);g.fill()}
    cardLab(g,x+28,by+56,full,lab,'left',mute,'500 28px SUIT'+JF);
    g.fillStyle=mute;g.font='500 28px SUIT'+JF;g.textAlign='right';g.fillText(L('연수지 '+tn+'곳','研修地 '+tn+'か所'),x+w-28,by+56);
  },
};
export function drawStamp(g,style,c,x,y,w,h,bgc){
  const ps=allPlaces(c.id),n=ps.length,k=cnt(ps),full=n>0&&k===n,tn=tripsOf(c.id).filter(t=>t.kind!=='mine'&&t.kind!=='spot').length;
  const col=resolved(COL[c.id]),ct=resolved(CT[c.id]),co=resolved(CO[c.id]),ink=resolved('var(--ink)'),mute=resolved('var(--mute)');
  const tint=resolved(`color-mix(in srgb,${COL[c.id]} 9%,var(--bg))`),soft=resolved(`color-mix(in srgb,${COL[c.id]} 45%,var(--bg))`),trk=resolved(`color-mix(in srgb,${COL[c.id]} 20%,var(--bg))`);
  const lab=k+' / '+n,cx=x+w/2;
  g.save();
  (STAMP_DRAW[style]||STAMP_DRAW.ticket)(g,c,{x,y,w,h,bgc,n,k,full,tn,col,ct,co,ink,mute,tint,soft,trk,lab,cx});
  g.restore();
}
/* 카드 위쪽 요약: 왼쪽 원형 게이지에 달성률, 오른쪽에 '지금까지 찍은 도장 N / 전체곳' */
function drawGauge(g,d,n,ink,mute){
  const pct=d>=n?100:d?Math.min(99,Math.max(1,Math.round(d/n*100))):0;   // 하나라도 찍었으면 1%부터, 다 찍기 전엔 99%까지
  const r=86,x=LAY.m+r+14,y=388,tx=x+r+64;
  g.save();
  g.lineCap='round';g.lineWidth=28;
  g.strokeStyle=resolved('color-mix(in srgb,#c8ff46 28%,var(--line))');g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
  if(d){g.strokeStyle='#c8ff46';g.beginPath();g.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,d/n));g.stroke()}
  g.textAlign='center';g.fillStyle=ink;g.font=(pct===100?'50px':'60px')+' "Do Hyeon"';g.fillText(pct+'%',x,y+(pct===100?17:20));
  g.textAlign='left';g.fillStyle=mute;g.font='500 32px SUIT'+JF;g.fillText(L('지금까지 찍은 도장','これまでに押したスタンプ'),tx,y-48);
  g.fillStyle=ink;g.font='124px "Do Hyeon"'+JF;g.fillText(String(d),tx,y+66);
  const w=g.measureText(String(d)).width;
  g.fillStyle=mute;g.font='60px "Do Hyeon"'+JF;g.fillText(L('/ '+n+'곳','/ '+n+'か所'),tx+w+16,y+66);
  g.restore();
}
export async function makeCard(style){
  try{await Promise.all(FONTS.map(f=>document.fonts.load(f,SAMPLE())));await document.fonts.ready}catch(e){}
  const W=1080,H=1350,M=LAY.m,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bg=resolved('var(--bg)'),ink=resolved('var(--ink)'),mute=resolved('var(--mute)');
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.fillStyle='#c8ff46';g.fillRect(0,0,W,236);g.fillStyle=resolved('var(--lime-ink)');g.font='72px "Do Hyeon"'+JF;g.fillText(L('18TRIP 스탬프북','18TRIP スタンプブック'),M,140);
  const ev=every(),d=cnt(ev);
  g.font='500 34px SUIT'+JF;g.fillStyle='#3b4626';const day=today().replace(/-/g,'.')+L(' 기준',' 時点');g.fillText(day,M,196);
  /* 목록에서 빼기를 켰으면 무엇을 빼고 센 숫자인지 날짜 오른쪽에 적는다 (보는 사람이 전체 개수로 오해하지 않게). 자리가 모자라면 글자를 줄인다 */
  const hl=hideLabel();if(hl){const dw=g.measureText(day).width;let fs=30;g.font='600 '+fs+'px SUIT'+JF;while(fs>20&&M+dw+40+g.measureText(hl).width>W-M){fs-=2;g.font='600 '+fs+'px SUIT'+JF}g.textAlign='right';g.fillText(hl,W-M,196);g.textAlign='left'}
  drawGauge(g,d,ev.length,ink,mute);
  CLS.slice(0,4).forEach((c,i)=>drawStamp(g,STY.includes(style)?style:'ticket',c,LAY.m+(i%2)*(W-2*LAY.m-LAY.w),LAY.top+Math.floor(i/2)*(LAY.h+LAY.gap),LAY.w,LAY.h,bg));
  const hp=allPlaces('hama');g.textAlign='left';g.fillStyle=ink;g.font='500 34px SUIT'+JF;g.fillText(L('요코하마·기타 성지 ','横浜・その他の聖地 ')+cnt(hp)+' / '+hp.length,M,1290);
  g.textAlign='right';g.fillStyle=mute;g.font='500 26px SUIT'+JF;g.fillText(L('팬이 만든 비공식 사이트','ファンが作った非公式サイト'),W-M,1290);   // 공식 이미지로 오해받지 않게
  return cv;
}
/* 반이 다른 둘이 간 페어 연수 장소는 두 반 칸에 다 들어가서 반 칸을 더하면 전체보다 많다. 카드 이미지엔 넣지 않고 창의 도장 모양 밑에 적는다 */
const dupLine=()=>{const o=overlap();return o.shared?`<p class="note dupcard">${L(`반이 다른 둘이 간 페어 연수 장소 ${o.shared}곳은 전체에서 한 번만 셌어요.`,`班をまたぐペア研修の場所${o.shared}か所は、全体では1回だけ数えています。`)}</p>`:''};
export function shareText(){const ev=every(),hl=hideLabel();return L(`18TRIP 연수지 순례 ${cnt(ev)}/${ev.length}곳 방문${hl?` (${hl})`:''}! `,`18TRIP 研修地巡礼 ${cnt(ev)}/${ev.length}か所訪問${hl?`（${hl}）`:''}！ `)+CLS.slice(0,4).map(c=>{const p=allPlaces(c.id);return c.unit+' '+cnt(p)+'/'+p.length}).join(' · ')+' #エイトリ #18TRIP'}
export const CSTY=[['ticket',L('승차권','乗車券')],['passport',L('여권 도장','パスポートスタンプ')]];
let cardSty=null;
export async function openCard(){
  if(!cardSty){try{cardSty=localStorage.getItem('18trip-card-style')}catch(e){}if(!STY.includes(cardSty))cardSty=st.sty}
  const cv=await makeCard(cardSty),url=cv.toDataURL('image/png');
  openDlg(`<h3>${L('순례 카드','巡礼カード')}</h3><p class="note">${L('X나 SNS에 올릴 수 있는 이미지입니다. 도장 모양을 골라서 저장할 수 있어요.','XやSNSに投稿できる画像です。スタンプの形を選んで保存できます。')}${hideLabel()?' '+L(`카드 숫자도 화면 위 '목록에서 빼기'를 따라서, 이미지에 '${hideLabel()}'라고 함께 적혀요.`,`カードの数も画面上の「一覧から外す」に合わせて数え、画像に「${hideLabel()}」と書き添えます。`):''}</p><div class="sty card-sty" role="group" aria-label="${L('카드 도장 모양','カードのスタンプの形')}">${L('도장 모양','スタンプの形')}${CSTY.map(([k,l])=>`<button type="button" data-csty="${k}" aria-pressed="${k===cardSty}">${l}</button>`).join('')}</div>${dupLine()}${saveHint()}<img id="cardImg" src="${url}" alt="${L('순례 기록 요약 카드','巡礼の記録をまとめたカード')}">`,
   `${saveLink(url,'18trip-stampbook.png','cardDl')}<button class="btn ghost" data-copy="1">${L('문구 복사','文章をコピー')}</button><a class="btn ghost" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}" target="_blank" rel="noopener">${L('X에 올리기','Xに投稿')}</a><button class="btn ghost" data-close="1">${L('닫기','閉じる')}</button>`);
  $('dlg').dataset.png=url;
}
export async function setCardSty(v){
  if(!STY.includes(v)||v===cardSty)return;cardSty=v;try{localStorage.setItem('18trip-card-style',v)}catch(e){}
  document.querySelectorAll('[data-csty]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.csty===v));
  const cv=await makeCard(v),url=cv.toDataURL('image/png');if(cardSty!==v)return;
  const im=$('cardImg'),dl=$('cardDl');if(im)im.src=url;if(dl)dl.href=url;$('dlg').dataset.png=url;
}
