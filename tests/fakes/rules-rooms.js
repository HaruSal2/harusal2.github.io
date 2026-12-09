// 테스트용 보안 규칙: firestore.rules 의 rooms(👥 페어 연수 타임라인) 부분을 한 줄씩 옮겼다.
// 가짜 Firebase(fake-main.js, sdk/firebase-firestore.js)가 읽고 쓰기 전에 물어봐서, 진짜 규칙이 거절할 요청은 테스트에서도 거절한다.
// (이 환경에선 Firestore 에뮬레이터를 받을 수 없어서. firestore.rules 의 rooms 부분을 고치면 여기도 같이 고친다)
// check(op, 경로, 내 uid, 원래 문서, 쓴 뒤 문서, 다른 문서 읽기) → true(허용)/false(거절). 규칙 안에서 오류가 나면 거절.
(()=>{
  const TS='__TS__';   // 서버 시각(request.time) 자리표시
  const str=(v,lo,hi)=>typeof v==='string'&&[...v].length>=lo&&[...v].length<=hi;
  const day=v=>typeof v==='string'&&(v===''||/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v));
  const nickOk=v=>str(v,1,20);
  const isMap=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const K=o=>Object.keys(o||{});
  const canon=v=>JSON.stringify(v,(k,x)=>isMap(x)?Object.fromEntries(Object.keys(x).sort().map(q=>[q,x[q]])):x);
  const same=(a,b)=>canon(a)===canon(b);   // 목록은 순서까지, 맵은 키 순서 무시 (규칙의 == 와 같게)
  const changed=(n,o)=>[...new Set([...K(n),...K(o)])].filter(k=>!(k in n&&k in o&&same(n[k],o[k])));   // diff().affectedKeys()
  const only=(ks,allow)=>ks.every(k=>allow.includes(k));
  const has=(ks,need)=>need.every(k=>ks.includes(k));
  const uniq=a=>new Set(a).size===a.length;
  const setEq=(a,b)=>uniq(a)&&uniq(b)&&a.length===b.length&&a.every(x=>b.includes(x));
  const RK=['name','owner','members','nicks','start','end','locked','at'];
  const roomValid=d=>isMap(d)&&only(K(d),RK)&&has(K(d),RK)&&str(d.name,1,30)&&typeof d.owner==='string'
    &&Array.isArray(d.members)&&d.members.length>=1&&d.members.length<=6&&uniq(d.members)&&d.members.includes(d.owner)
    &&isMap(d.nicks)&&setEq(K(d.nicks),d.members)&&day(d.start)&&day(d.end)&&typeof d.locked==='boolean';
  const ownerEdit=(o,n,me)=>o.owner===me&&only(changed(n,o),['name','start','end','locked','members','nicks'])
    &&n.members.every(x=>o.members.includes(x))&&only(changed(n.nicks,o.nicks).filter(k=>n.members.includes(k)),[me])&&nickOk(n.nicks[me]);
  const join=(o,n,me)=>!o.members.includes(me)&&o.locked===false&&only(changed(n,o),['members','nicks'])
    &&n.members.length===o.members.length+1&&o.members.every(x=>n.members.includes(x))&&n.members.includes(me)
    &&only(changed(n.nicks,o.nicks),[me])&&nickOk(n.nicks[me]);
  const leave=(o,n,me)=>o.members.includes(me)&&o.owner!==me&&only(changed(n,o),['members','nicks'])
    &&n.members.length===o.members.length-1&&n.members.every(x=>o.members.includes(x))&&!n.members.includes(me)
    &&only(changed(n.nicks,o.nicks),[me]);
  const rename=(o,n,me)=>o.members.includes(me)&&only(changed(n,o),['nicks'])&&only(changed(n.nicks,o.nicks),[me])&&nickOk(n.nicks[me]);
  const IK=['ko','jp','area','dest','cls','d','by','memos','at'];
  const itemValid=d=>isMap(d)&&only(K(d),IK)&&has(K(d),IK)&&str(d.ko,1,60)&&str(d.jp,0,60)&&str(d.area,0,100)&&str(d.dest,0,60)
    &&['asa','hiru','yu','yoru','hama',''].includes(d.cls)&&day(d.d)
    &&Array.isArray(d.by)&&d.by.length>=1&&d.by.length<=20&&uniq(d.by)&&isMap(d.memos)&&K(d.memos).length<=20;
  const myMemo=(n,o,me)=>only(changed(n.memos,o.memos),[me])&&(!(me in n.memos)||str(n.memos[me],0,200));

  function rule(op,path,me,o,n,get){
    const p=path.split('/');
    if(p[0]!=='rooms')return true;   // 다른 컬렉션은 다루지 않는다 (가짜가 원래대로 허용)
    if(!me)return false;             // signedIn()
    if(p.length===2){
      const code=p[1];
      if(op==='get')return true;
      if(op==='list')return true;    // 가짜의 has() 는 members 에 내 uid 가 든 방만 돌려준다 (규칙 조건 그대로)
      if(op==='create')return /^[2-9A-HJ-NP-Z]{8}$/.test(code)&&roomValid(n)&&n.owner===me&&same(n.members,[me])&&nickOk(n.nicks[me])&&n.locked===false&&n.at===TS;
      if(op==='update')return roomValid(n)&&(ownerEdit(o,n,me)||join(o,n,me)||leave(o,n,me)||rename(o,n,me));
      if(op==='delete')return o.owner===me;
      return false;
    }
    if(p[2]==='items'&&(p.length===3||p.length===4)){
      const room=get('rooms/'+p[1]);
      if(!room.members.includes(me))return false;   // inRoom() (방이 없으면 room.members 에서 오류 → 거절)
      if(op==='get'||op==='list')return true;
      const pid=p[3];
      if(op==='create')return /^[A-Za-z0-9_-]{1,40}$/.test(pid)&&itemValid(n)&&same(n.by,[me])
        &&only(K(n.memos),[me])&&(!(me in n.memos)||str(n.memos[me],0,200))&&n.at===TS;
      if(op==='update')return itemValid(n)&&only(changed(n,o),['d','by','memos'])
        &&(same(n.by,o.by)
          ||(n.by.length===o.by.length+1&&o.by.every(x=>n.by.includes(x))&&!o.by.includes(me)&&n.by.includes(me))
          ||(n.by.length===o.by.length-1&&n.by.every(x=>o.by.includes(x))&&o.by.includes(me)&&!n.by.includes(me)))
        &&myMemo(n,o,me);
      if(op==='delete')return same(o.by,[me])||room.owner===me;
      return false;
    }
    return false;
  }
  window.__roomsRules={TS,check(op,path,me,o,n,get){try{return !!rule(op,path,me,o,n,get)}catch(e){return false}}};
})();
