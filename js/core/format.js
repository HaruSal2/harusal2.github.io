// 날짜 표시: 밀리초 → 2026.12.09
export const fmtDate=ms=>{if(!ms)return '';const d=new Date(ms);return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`};
