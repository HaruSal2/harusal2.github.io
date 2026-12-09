// 가짜 Firebase SDK 의 공용 저장소. 진짜 gstatic 모듈 대신 테스트에서 끼워 넣어, 사이트의 실제 연결 코드를 그대로 돌린다
const W=window;
if(!W.__sdk){
  const seed=JSON.parse(localStorage.getItem('fakeSdkSeed')||'{}');
  W.__sdk={docs:seed,listeners:[],calls:[],uid:localStorage.getItem('fakeUid')||null,n:0};
  W.__calls=W.__sdk.calls;
}
export const S=W.__sdk;
export const NOW=Date.now();
export const log=(...a)=>S.calls.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x).slice(0,200)));
