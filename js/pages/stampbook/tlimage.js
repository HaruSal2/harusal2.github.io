// 방문 타임라인 이미지: 화면의 방문 타임라인을 세로로 긴 그림 한 장으로 그려 저장 창을 띄운다.
// 색은 순례 카드처럼 지금 화면 모드(라이트/다크)를 따른다. 사진은 넣지 않는다.
// 👥 페어 연수 타임라인도 같은 그림을 쓴다 (opt 로 제목·요약·날짜 묶음·파일 이름을 바꾸고, 기록마다 여러 줄 lines)
import {COL} from '../../data/classes.js';
import {KIND} from '../../data/trips.js';
import {fmt,today,visitRows} from './model.js';
import {resolved,rr} from './card.js';
import {openDlg} from './ui.js';

const W=1080,L=72,R=W-72,LX=214,X=254,MAXH=30000;   // LX: 세로선, X: 글 시작
const F={month:'34px "Do Hyeon"',date:'38px "Do Hyeon"',name:'44px "Do Hyeon"',jp:'400 26px "Noto Sans JP"',sub:'500 26px SUIT',memo:'500 28px SUIT'};

/* 너비에 맞춰 줄 나누기. 넘칠 때 줄 안에 띄어쓰기가 있으면 거기서 자른다 */
function wrap(g,text,max){
  const out=[];let line='';
  for(const ch of [...String(text)]){
    if(line&&g.measureText(line+ch).width>max){
      const sp=line.lastIndexOf(' ');
      if(sp>0&&ch!==' '){out.push(line.slice(0,sp));line=line.slice(sp+1)+ch}else{out.push(line);line=ch===' '?'':ch}
    }else line+=ch;
  }
  if(line)out.push(line);
  return out;
}

/* 너비를 넘으면 끝을 …로 */
function fit(g,text,max){let t=String(text);if(g.measureText(t).width<=max)return t;while(t&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…'}
/* 기본 묶음: 달마다 */
const month=v=>v.d?v.d.slice(0,4)+'년 '+Number(v.d.slice(5,7))+'월':'날짜 없음';

/* 1단계: 자리 잡기(높이 계산). 2단계(drawTimeline)에서 그 자리에 그린다 */
function layout(g,rows,group){
  const items=[];let y=380,last='',cut=0;
  for(let i=0;i<rows.length;i++){
    const [[p,t],v]=rows[i];
    const ym=group(v),head=ym!==last?96:0;
    g.font=F.name;const name=wrap(g,p.ko,R-X);
    g.font=F.memo;const memo=v.lines?v.lines.flatMap(s=>wrap(g,s,R-X)):v.m?wrap(g,v.m,R-X):[];
    const sub=(t.dest||'')+(t.kind?' · '+KIND[t.kind]:'');
    const h=name.length*54+(p.jp?36:0)+(sub?38:0)+(memo.length?10+memo.length*40:0)+44;
    if(y+head+h>MAXH-160){cut=rows.length-i;break}   // 너무 길면 남은 곳 수만 적는다
    if(head){items.push({month:ym,y});y+=head;last=ym}
    items.push({p,v,name,memo,sub,y,cls:(t.cls&&t.cls[0])||'hama'});
    y+=h;
  }
  return {items,end:y,cut};
}

export async function drawTimeline(rows,opt={}){
  try{await Promise.all(Object.values(F).map(f=>document.fonts.load(f,'가朝A1')));await document.fonts.ready}catch(e){}
  const m=document.createElement('canvas').getContext('2d');
  const {items,end,cut}=layout(m,rows,opt.group||month);
  const H=end+(cut?60:0)+140,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bg=resolved('var(--bg)'),ink=resolved('var(--ink)'),mute=resolved('var(--mute)'),line=resolved('var(--line)'),lime='#c8ff46',limeInk=resolved('var(--lime-ink)');
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  /* 머리: 형광 연두 띠 */
  g.fillStyle=lime;g.fillRect(0,0,W,252);
  g.font='500 32px SUIT';const uw=g.measureText('곳 방문').width;g.font='100px "Do Hyeon"';const nw=g.measureText(String(rows.length)).width;
  g.textAlign='left';g.fillStyle=limeInk;g.font='700 30px SUIT';g.fillText(fit(g,opt.kicker||'18TRIP 스탬프북',R-L-260),L,96);
  g.font='84px "Do Hyeon"';g.fillText(fit(g,opt.title||'방문 타임라인',R-L-uw-nw-48),L,190);   // 긴 방 이름은 오른쪽 숫자에 닿기 전에 자른다
  g.textAlign='right';g.font='500 26px SUIT';g.fillStyle='#3b4626';g.fillText(today().replace(/-/g,'.')+' 기준',R,96);
  g.fillStyle=limeInk;g.font='500 32px SUIT';g.fillText('곳 방문',R,190);
  g.font='100px "Do Hyeon"';g.fillText(String(rows.length),R-uw-12,190);
  /* 요약 (방문 타임라인은 첫·마지막 방문, 페어는 기간과 멤버) */
  const dated=rows.filter(r=>r[1].d),first=dated.length?dated[dated.length-1][1].d:'',lastD=dated.length?dated[0][1].d:'';
  g.textAlign='left';g.fillStyle=mute;g.font='500 30px SUIT';
  g.fillText(fit(g,opt.summary||'첫 방문 '+(fmt(first)||'날짜 없음')+(lastD&&lastD!==first?' · 마지막 방문 '+fmt(lastD):''),R-L),L,320);
  /* 세로선 (달 표시·점이 위에 덮는다) */
  const visits=items.filter(x=>!x.month);
  if(visits.length>1){g.strokeStyle=line;g.lineWidth=4;g.beginPath();g.moveTo(LX,visits[0].y+28);g.lineTo(LX,visits[visits.length-1].y+28);g.stroke()}
  for(const it of items){
    if(it.month){
      g.font=F.month;const w=g.measureText(it.month).width+40;
      g.fillStyle=lime;rr(g,L,it.y+14,w,54,27);g.fill();g.fillStyle=limeInk;g.textAlign='left';g.fillText(it.month,L+20,it.y+52);
      continue;
    }
    let y=it.y+44;
    g.textAlign='left';g.fillStyle=ink;g.font=F.date;g.fillText(it.v.d?it.v.d.slice(5).replace('-','.'):'—',L,y);
    g.fillStyle=resolved(COL[it.cls]||'var(--mute)');g.strokeStyle=bg;g.lineWidth=6;g.beginPath();g.arc(LX,it.y+28,13,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle=ink;g.font=F.name;for(const s of it.name){g.fillText(s,X,y);y+=54}
    y-=54;
    if(it.p.jp){y+=36;g.fillStyle=mute;g.font=F.jp;g.fillText(it.p.jp,X,y)}
    if(it.sub){y+=38;g.fillStyle=mute;g.font=F.sub;g.fillText(it.sub,X,y)}
    if(it.memo.length){y+=10;g.fillStyle=ink;g.font=F.memo;for(const s of it.memo){y+=40;g.fillText(s,X,y)}}
  }
  if(cut){g.fillStyle=mute;g.font='500 28px SUIT';g.textAlign='left';g.fillText(`그 밖에 ${cut}곳은 이미지에 다 들어가지 않았어요.`,X,end+30)}
  /* 바닥 */
  g.strokeStyle=line;g.lineWidth=2;g.beginPath();g.moveTo(L,H-96);g.lineTo(R,H-96);g.stroke();
  g.fillStyle=mute;g.font='500 24px SUIT';g.textAlign='left';g.fillText('harusal2.github.io',L,H-48);
  g.textAlign='right';g.fillText('팬이 만든 비공식 사이트',R,H-48);   // 공식 이미지로 오해받지 않게
  return cv;
}

let shown=null;   // 열려 있는 이미지 주소 (다음 이미지를 만들 때 놓아 준다)
/* opt.label: 창에 쓰는 이름, opt.file: 저장 파일 이름 (둘 다 코드에서 정한 글자만) */
export async function openImage(rows,opt={}){
  if(!rows.length)return;
  const cv=await drawTimeline(rows,opt);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  if(shown)URL.revokeObjectURL(shown);
  const url=shown=URL.createObjectURL(blob),label=opt.label||'방문 타임라인';
  openDlg(`<h3>타임라인 이미지</h3><p class="note">${label}을 이미지 한 장으로 저장해요. 사진은 들어가지 않아요.</p><div class="tlimg"><img id="tlImg" src="${url}" alt="${label} 이미지"></div>`,
    `<a class="btn" href="${url}" download="${opt.file||'18trip-timeline.png'}">이미지 저장</a><button class="btn ghost" data-close="1">닫기</button>`);
}
export const openTimelineImage=()=>openImage(visitRows());
