# 18TRIP 스탬프북

게임 18TRIP의 네 반(R1ze · Day2 · Ev3ns · L4mps)이 다녀온 연수지와 요코하마 성지를 모은 팬 성지순례 체크리스트입니다. 비공식 팬 페이지입니다.

- Google 로그인으로 체크 기록·메모·사진을 계정에 저장
- 장소별 구글 지도 링크, 하루 코스 묶음
- 방문 타임라인, 캐릭터별 보기, 공유용 순례 카드
- 👥 페어 연수 타임라인: 같이 여행 간 사람들(최대 6명)이 방 코드 하나로 같은 타임라인에 도장을 같이 찍기. 방은 Google 계정에 저장
- 팬미팅·라이브·콜라보 카페 등 오프라인 행사 일정
- 누이카츠 추천 장소(`nuikatsu.html`): 일본·한국 지역별 제보 수 지도, 지역별 타임라인, 사진 1장
- 자유 우편함(`board.html`): 세계 지도에 비행기를 띄워 180자 메모 남기기 (예전 건의·후기함. 이제 종류를 나누지 않는다)
- 연수지 제보함(`spots.html`): 세계 지도(일본·한국 확대)에 장소를 찍어 제보, 관리자가 승인하면 스탬프북 해당 반 목록에 ‘제보로 추가된 장소’로 들어감
- 누이카츠 추천 장소·우편함·연수지 제보함에 따봉(로그인한 사람만)
- 한국어·일본어(日本語): 머리의 언어 버튼으로 바꾸고, 처음 온 사람은 브라우저 언어가 일본어면 일본어로 시작. 고른 언어는 이 브라우저에 기억

**도메인 확인 파일:** `ads.txt`, `index.html` 의 `google-adsense-account` 메타 태그, `google4b10850192befec1.html` 은 도메인 전체에 걸린 구글 계정 확인용입니다. 지우지 마세요. 스탬프북 페이지에는 광고 코드(adsbygoogle.js)가 없어서 광고가 나오지 않습니다.

`firestore.rules`는 Firebase 콘솔 > Firestore > 규칙에 넣는 보안 규칙입니다. 규칙 파일이 바뀌면 콘솔에 다시 게시해야 동작합니다.
(페어 연수 타임라인의 `rooms` 규칙이 게시되기 전에는 방 목록·만들기가 '권한이 없어요'로 막힙니다)

지도 출처: 일본·한국 MapSVG(CC BY 4.0, svg-maps), 세계 Natural Earth(퍼블릭 도메인).

## 폴더 구조

빌드 과정 없이 브라우저가 바로 읽는 ES 모듈입니다.

**배포:** 작업은 비공개 원본 저장소 `HaruSal2/stampbook-src` 에서 하고, 그 main 에 올리면 `.github/workflows/publish.yml` 이 공개 사이트 저장소 `HaruSal2/harusal2.github.io` 의 main 으로 복사합니다. 복사 직전에 `tools/stamp.mjs` 가 파일 주소에 버전(`?v=커밋`)을 붙여서, 업데이트 직후 브라우저에 남은 옛 파일과 섞이지 않게 합니다(원본 파일에는 붙이지 않음). 복사에는 HaruSal2 의 토큰 `PUBLISH_TOKEN` 을 씁니다. 공개 저장소의 GitHub Pages 가 그걸 https://harusal2.github.io/ 로 내보냅니다. 공개 저장소에 직접 올리지 않습니다. `crumb/privacy.html`(주식 노트 크럼 앱의 개인정보 처리방침, 원본은 `HaruSal2/Crumb`의 `hosting/`)과 `app-ads.txt`(AdMob 앱 광고 인증)는 스탬프북과 상관없지만 이 주소로 공개해야 해서 같이 두니 지우지 마세요. 토큰이 만료되면 HaruSal2 계정에서 새로 만들어 원본 저장소의 Actions 비밀값을 바꿉니다.

```
index.html  nuikatsu.html  board.html  spots.html  references.html   페이지(마크업만)
config.js                     Firebase 설정값과 관리자 계정 ID
firestore.rules               Firestore 보안 규칙
og.jpg                        링크 보낼 때 뜨는 썸네일 (1200×630, 한국어·일본어, 각 페이지 head 의 og:image)
favicon.svg  favicon-32.png  apple-touch-icon.png   탭 아이콘(형광 연두 비행기), 홈 화면 아이콘
fonts/fixel036.woff2          외계어 글꼴 Fixel036 (폰트 디자인 @18TRIP_036 제공). 누이카츠 외계 모드에서 외계어로 볼 때만 씀

css/
  base.css                    모든 페이지 공통: 색 토큰(라이트/다크), 기본 글꼴
  stampbook.css               스탬프북 전용
  pages.css                   제보함·제보지·우편함 공통 (버튼, 창, 토스트, 따봉)
  nuikatsu.css board.css spots.css references.css   페이지 전용

js/
  core/                       어느 페이지에서나 쓰는 바탕
    dom.js                    $, esc(HTML 이스케이프), safeUrl
    i18n.js                   한국어·일본어: 언어 정하기, t('한국어','日本語'), HTML 의 data-ja 바꾸기, 언어 버튼
    firebase.js               Firebase SDK 를 한 번만 불러오고 두 창구를 줌
                              connectStampbook() 경로 단위 / connect() 컬렉션 단위
    ui.js                     토스트, 계정 표시, 오류 문구, 닉네임 기억
    image.js  format.js       사진 줄이기, 날짜 표시
  data/                       고칠 일이 가장 많은 곳 (코드 없이 데이터만)
    classes.js                반·멤버·반 색
    trips.js                  연수지·장소·하루 코스
    events.js                 오프라인 행사
    trips.ja.js  events.ja.js 위 두 파일의 일본어판 (일본어 화면에서 덮어씀)
    maps/                     일본·한국·세계·동아시아·프록시마 b 지도 (regions.ja.js: 지역 이름 일본어판)
  features/                   여러 페이지가 같이 쓰는 기능
    likes.js                  따봉
    worldmap.js               세계 지도 좌표 변환·격자선
    icons.js                  비행기 아이콘
  pages/
    stampbook/                스탬프북
      main.js                 시작점: 클릭·입력 연결, 첫 화면, 계정 붙이기
      state.js                상태 한곳(st)과 저장
      model.js                반별 장소 목록, 방문 수, 행사 상태 계산
      render.js               화면 그리기
      stamps.js  card.js      도장 디자인(화면), 순례 카드(캔버스)
      tlimage.js              방문 타임라인 이미지 내보내기(캔버스). 페어 타임라인도 같은 그림
      pair.js  pairview.js    👥 페어 연수 타임라인: 데이터(방·도장 읽고 쓰기) / 화면(목록·방·창)
      ui.js  sync.js          창·토스트, 계정 동기화·사진 올리기
    nuikatsu/main.js  nuikatsu/alien.js  nuikatsu/alienlang.js   누이카츠 추천 장소, 이스터에그, 외계어
    board.js  spots.js        자유 우편함, 연수지 제보함

tests/                        회귀 테스트 (사이트에는 쓰이지 않음)
```

### 👥 페어 연수 타임라인

```
rooms/{코드}                {name, owner, members:[uid…최대 6], nicks:{uid:닉네임}, start, end, locked, at}
rooms/{코드}/items/{장소id}  {ko, jp, area, dest, cls, d, by:[찍은 uid…], memos:{uid:한마디}, at}
```

- 코드 = 방 문서 ID. 헷갈리는 0·O·1·I 를 뺀 32글자 중 8자리(`crypto.getRandomValues`), 화면에는 `XXXX-XXXX`.
- 방 하나는 코드를 아는 로그인 사용자 누구나 열어 볼 수 있고(참가 전 미리보기), 방 목록은 `members array-contains 내 uid` 로만 조회됩니다. 코드를 훑어 찾을 수 없습니다.
- 장소마다 문서 하나: 도장(`by`)과 한마디(`memos`)는 자기 것만, 날짜(`d`)는 멤버 누구나. 장소 이름은 찍을 때 적어 두어서, 다른 멤버에게 없는 장소(내가 추가한 곳, 방에서 직접 적은 곳)도 보입니다.
- 방에서 찍으면 '내 스탬프북에도 찍기'(기본 켜짐)로 내 기록에도 남습니다. 이미 찍은 곳은 날짜·메모를 건드리지 않고, 방에서 빼도 내 기록은 그대로입니다. 내 기록의 메모·사진은 방으로 가져가지 않습니다.
- 초대 링크 `#join=코드` 는 코드를 이 탭에만 기억하고 주소창에서는 지웁니다. 로그인 전이면 로그인한 뒤 참가 창이 뜹니다.

### 한국어·일본어

- 언어는 페이지를 열 때 한 번 정합니다: 이 브라우저에서 고른 언어(localStorage `18trip-lang`) → 없으면 브라우저 언어가 `ja…` 면 일본어 → 아니면 한국어. 바꾸면 기억하고 새로고침합니다.
  각 페이지 head 의 짧은 스크립트가 같은 순서로 `<html lang>` 을 먼저 정하고, 일본어면 글을 바꿀 때까지 화면을 숨겨 한국어가 번쩍이지 않게 합니다.
- **JS 문구**: `t('한국어','日本語')` (파일 안에서는 보통 `L` 로 이름을 바꿔 씀). 숫자·이름이 끼는 문장도 한 번의 `t()` 로 통째로 적습니다(외계어가 문장 단위로 찾기 때문).
- **HTML 문구**: `data-ja`(글자), `data-ja-html`(링크가 든 문장), `data-ja-ph` · `data-ja-aria` · `data-ja-title` · `data-ja-alt` · `data-ja-content`(속성). 글자와 태그가 섞인 곳은 바꿀 글자만 `<span data-ja>` 로 감쌉니다.
- **데이터**: 일본어 화면에서 `model.js` 가 `trips.ja.js`(연수지 `T`, 장소 지역·메모 `P`, 장소 이름 `N`, 하루 코스·종류 이름)와 `events.ja.js`(행사 장소·메모 `E`, 분류 `CAT`)로 덮어씁니다. 행사 이름은 공식 일본어(`title`)를 그대로 씁니다.
- 사람이 쓴 글(직접 추가한 장소, 제보, 메모, 닉네임, 방 이름)은 번역하지 않습니다. 계정·기록은 두 언어가 같이 씁니다.
- 페어 방에는 찍은 사람의 언어로 장소 이름이 적히지만, 공식 장소는 보는 사람의 언어로 다시 바꿔 보여 줍니다(직접 적은 곳은 적힌 그대로).
- 관리자 행사 편집은 한국어 화면에서만 보입니다. 링크 미리보기(og 태그·썸네일)는 언어별로 나눌 수 없어 한국어와 일본어를 같이 적습니다.
- 누이카츠 외계 모드: 외계어는 한국어 문구를 열쇠로 찾으므로, 일본어 화면은 `t()`·`data-ja` 가 기록해 둔 짝(`JA2KO`)으로 한국어를 찾아 같은 외계어로 바꿉니다.

### 자주 하는 일

- **연수지·장소 추가/수정**: `js/data/trips.js` 의 `RAW`. 장소 한 줄은 `[id, 한국어, 日本語, 지역, 화수, 메모, 's'(배경 추정)]`. 일본어 화면용 지역·메모는 `js/data/trips.ja.js` 의 `P` 에 같은 id 로 (연수지를 새로 넣으면 `T` 도).
- **캐릭터 이름**: 한국어 화면·한국어 데이터 글은 한국어 18TRIP 위키 표기(`js/data/names.js` 의 `KO_NAME`·`KO_GIVEN`), 일본어판(`*.ja.js`)과 「」『』【】 안 공식 제목은 일본어 그대로. 멤버 목록(`classes.js`)과 페어(`pair`)는 짝 맞추기용이라 일본어 이름으로 두고 화면에 쓸 때만 `nameOf` 로 바꾼다. 성우 이름은 나무위키 성우 문서 제목 표기(`KO_CV`).
- **한국어 칸엔 일본어를 남기지 않는다**: 장소(参道 → 참배길 같은 것)·사람 이름도 한국어로. 「」『』【】 로 묶은 공식 제목(카드·곡·이야기·행사 이름)과 `#해시태그`만 원문 그대로. 행사(`events.js`)와 연수지(`trips.js`)의 한국어 칸에 가나·한자가 남으면 `check:events` 가 잡는다.
- **목록에서 빼기(화면 위 버튼)**: 'JPN 외'는 `trips.js` 의 `ABROAD`(해외 페어 연수지 id), '지금 못 가는 곳'은 `GONE`(장소 id → 폐관·폐점·휴관·철거 딱지, 일본어 딱지는 `trips.ja.js` 의 `GONE`). 장소가 문을 닫거나 다시 열면 이 두 곳을 고친다. 켜면 목록과 모든 개수에서 빠지고 방문 기록은 그대로, 설정은 브라우저에만 저장(`18trip-hide`).
- **이벤트 종류·카드**: 반 이벤트와 페어 연수 연수지에는 `trips.js` 의 `cards` 로 이벤트 종류와 카드 주인을 적는다. 반 이벤트(피처, 하코)는 `{rew:[보상 SSR, SR, R, R, R], rec:[리크루트 SSR, SR, R]}`, 페어 연수는 `{pair:[SR, SR, R, R]}`. 이름은 공식 일본어로 쓰고 한국어 화면에선 `nameOf` 가 바꾼다(멤버 아닌 사람은 `names.js` 의 `KO_OTHER`). 줄거리는 싣지 않는다.
- **오프라인 행사 추가**: `js/data/events.js` 의 `EVENTS` (관리자는 사이트에서 바로 추가·수정도 가능). 일본어 화면용 장소·메모는 `js/data/events.ja.js` 의 `E` 에. 고친 뒤 `npm run check:events` (설치 없이 node 만으로 날짜·분류·링크·일본어판 짝을 확인).
  날짜는 `YYYY-MM-DD`. 날짜 미정이면 `start` 를 `YYYY-MM`(달만)·`YYYY`(해만)·`''`(전혀 모름)로 두고 `note` 에 예정 시기를 적습니다 (화면엔 '날짜 미정', 지난 해·달이면 '날짜 미확인').
  종료일을 모르면 `end:''` — 화면은 시작일로부터 두 달이 지나면 '종료'로 분류합니다 (달·해만 있으면 그 기간의 마지막 날부터 셈).
- **오프라인 행사 자동 갱신**: 매주 월요일 오전 9시(한국 시각) 예약 작업이 공식 사이트(이벤트·뉴스)와 콜라보 발표를 찾아보고, 목록에 없거나 바뀐 행사를 `events.js`·`events.ja.js` 에 직접 고쳐 원본 저장소 main 에 올립니다 (그러면 위의 배포로 사이트에 반영).
  규칙: 실제 장소에서 열리는 행사만(게임 안 이벤트·통판만·영상 발매 제외), 공식·주최 측 발표만, 새 id 는 가장 큰 `evNN` 다음, `title` 은 공식 일본어 그대로, 끝난 행사도 지우지 않음(취소는 note 에), 애매하면 고치지 않고 보고만,
  `npm run check:events` 를 통과해야 올림. 커밋 메시지에 항목마다 출처 URL 이 남습니다.
- **색 바꾸기**: `css/base.css` 의 `:root` 한 곳.
- **도장 모양 추가**: `js/pages/stampbook/stamps.js` 의 `STAMP_HTML` 과 `card.js` 의 `STAMP_DRAW` 에 같은 이름으로 한 칸씩.

### 설계 원칙

- **한 방향 흐름**: 이벤트(main.js) → 상태 변경(state.js 의 `st`) → `render()` 로 다시 그리기. 그리는 코드는 상태를 바꾸지 않습니다.
- **Firebase 는 창구 하나로**(Facade): 페이지는 SDK 를 직접 부르지 않고 `core/firebase.js` 가 주는 함수만 씁니다. SDK 버전을 바꿀 때도 이 파일만 고치면 됩니다.
- **바꿔 끼울 수 있게**: `window.__fb`·`window.__fbTest` 에 가짜를 넣으면 서버 없이 시험할 수 있습니다.
- **전략 표(Strategy)**: 도장 모양(승차권·여권 도장)은 if 분기 대신 이름 → 함수 표로.
- **의존성 주입**: 이스터에그는 누이카츠 페이지의 상태와 함수를 넘겨받아 동작해서, 지우거나 고쳐도 본 페이지 코드를 건드리지 않습니다.

## 테스트

리팩터링이나 기능 수정 뒤에 화면·저장 동작이 그대로인지 확인합니다. Firebase 는 가짜로 바꿔 끼우고 시각은 2026-12-09 12:00(KST)로 고정합니다.

```
pip install playwright pillow          # 처음 한 번
npm i @fontsource/do-hyeon @fontsource/orbit @sun-typeface/suit   # 글꼴 (FONTS 경로)
python3 tests/regress.py before        # 바꾸기 전 기록
python3 tests/regress.py after         # 바꾼 뒤 기록
python3 tests/compare.py before after  # 비교
```

장면마다 화면 HTML, 모든 요소의 계산된 스타일, 저장 호출, localStorage, 스크린숏을 비교합니다. `tests/fakes/sdk/` 는 가짜 Firebase SDK 라서 실제 연결 코드(`core/firebase.js`)까지 돌려 봅니다.

페어 연수 타임라인은 `python3 tests/pair_check.py` 가 만들기·참가·찍기·가져오기·설정·나가기·삭제를 눌러 보며 저장된 내용을 하나씩 확인합니다.
가짜 Firebase 는 `tests/fakes/rules-rooms.js`(firestore.rules 의 rooms 부분을 그대로 옮긴 것)로 읽고 쓰기를 검사하므로, 규칙이 거절할 쓰기를 화면이 하면 여기서 걸립니다. `rooms` 규칙을 고치면 이 파일도 같이 고쳐 주세요.

로그인·로그아웃은 `python3 tests/logout_check.py` 가 손님 기록을 계정으로 옮기기, 로그아웃하면 계정 기록 복사본이 화면과 브라우저에서 사라지는지, 로그인이 풀린 채로 열기, 다른 계정으로 로그인, 손님 기록 유지를 확인합니다.

일본어 화면은 `python3 tests/i18n_check.py` 가 언어 고르기(브라우저 언어·버튼·기억), 모든 페이지·창에 남은 한국어(시드의 사람이 쓴 글 제외), 좁은 화면 넘침, 일본어 화면 외계 모드가 한국어 화면과 같은 외계어를 내는지 확인합니다.

코드 검사: `npm install` 후 `npm run lint` (정의 안 된 이름, 안 쓰는 import 등).
