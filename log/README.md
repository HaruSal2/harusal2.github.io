# 로그 책장

TRPG 로그(코코포리아, Roll20, 그 밖의 HTML·TXT)를 모아 읽는 정적 사이트. 빌드 과정이 없다.
로그는 보는 사람 브라우저의 IndexedDB(`log-shelf`)에만 저장되고 서버로 보내지 않는다. **실제 로그 파일을 이 폴더에 넣지 않는다.**

```
index.html        화면 틀, 글꼴, 파일 버전(importmap)
js/parser.js      로그 파일 → 줄 목록. 새 로그 모양이 안 읽히면 여기
js/books.js       책 정보, 표지 짜임·잉크 색, 견본 로그
js/store.js       저장소, 보기 설정
js/library.js     책장 (디자인 a~d 의 목록 모양)
js/reader.js      읽는 화면 (a 쪽 넘기기 / b·c·d 흘려 읽기)
js/panels.js      옆 판, 넣기·책 정보·디자인 고르기 창
js/app.js         주소(#read-번호)와 누르기 연결
css/base.css      공통, css/a.css 회지, b.css 메신저, c.css 극장, d.css 대본
img/1~6.jpg       기본 표지 사진(코드로 만든 그림), lib-*.jpg read-*.jpg 디자인 미리보기
```

고친 뒤 올릴 때는 `index.html` 의 `?v=숫자` 를 전부 같은 숫자로 올린다. 옛 파일과 새 파일이 섞이지 않게 하기 위해서다.
