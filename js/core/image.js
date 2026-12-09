// 사진을 WebP(안 되는 브라우저는 JPEG)로 줄이기. max = 긴 변 픽셀, q = 화질(0~1)
export async function shrink(f,max,q){
  const bmp=await createImageBitmap(f),sc=Math.min(1,max/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');
  cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  let u=cv.toDataURL('image/webp',q);if(!u.startsWith('data:image/webp'))u=cv.toDataURL('image/jpeg',q);return u;
}

/* 서버에서 받은 사진이 정말 base64 이미지 데이터인지 끝까지 확인 */
export const IMGRE=/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
