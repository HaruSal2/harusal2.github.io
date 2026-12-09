"""회귀 테스트: 사이트 동작을 장면마다 기록해서 리팩터링 전후를 비교한다.

  python3 tests/regress.py OUT_DIR [장면이름 ...]
  python3 tests/compare.py BEFORE_DIR AFTER_DIR

장면마다 (화면 PNG, 화면 HTML, 저장 호출 기록, localStorage) 를 남긴다.
Firebase 는 tests/fakes/ 의 가짜로 바꿔 끼우고, 시각은 2026-12-09 12:00(KST)로 고정한다.
글꼴은 FONTS 경로(npm 으로 받은 @fontsource, @sun-typeface/suit)에서 읽는다.
"""
import asyncio, json, os, sys, datetime, http.server, threading, functools, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.environ.get('FONTS', '/home/claude/fontsrc/node_modules/')
PORT = int(os.environ.get('PORT', '8799'))
BASE = f'http://localhost:{PORT}/'
T0 = datetime.datetime(2026, 12, 9, 3, 0, 0, tzinfo=datetime.timezone.utc)
NOW = int(T0.timestamp() * 1000)
DAY = 86400000
FAKE_SUB = os.path.join(ROOT, 'tests/fakes/fake-sub.js')
FAKE_MAIN = os.path.join(ROOT, 'tests/fakes/fake-main.js')
FAKE_SDK = os.path.join(ROOT, 'tests/fakes/sdk')
RULES_ROOMS = os.path.join(ROOT, 'tests/fakes/rules-rooms.js')   # 페어 연수 타임라인 규칙 (두 가짜가 같이 씀)
# 방 코드(crypto.getRandomValues)도 장면마다 같게: 페이지마다 같은 순서로 나오는 수
FIXED_CRYPTO = "(()=>{let s=7;crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++){s=(s*1103515245+12345)%2147483648;a[i]=(s>>>16)&255}return a}})();"
ADMIN_UID = 'A5pe5u3eeye6sy9LnzuZ0qMKVOc2'   # config.js 의 관리자

SNAP_JS = """(()=>{const b=document.body.cloneNode(true);b.querySelectorAll('script').forEach(s=>s.remove());
 return {title:document.title,body:document.body.className,theme:document.documentElement.dataset.theme||'',hash:location.hash,
  html:b.innerHTML.replace(/\\s+/g,' ').replace(/blob:[^"')]+/g,'blob:X').replace(/localhost:\\d+/g,'localhost'),
  values:[...document.querySelectorAll('input,select,textarea')].map(e=>(e.id||e.name||e.type)+'='+(e.type==='file'?'':e.value)+(e.type==='checkbox'||e.type==='radio'?':'+e.checked:'')),
  open:[...document.querySelectorAll('dialog')].map(d=>d.id+':'+d.open),
  focus:document.activeElement?(document.activeElement.id||document.activeElement.getAttribute('data-r')||document.activeElement.tagName):'',
  calls:window.__calls||[],
  ls:Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('fake')).sort())}})()"""


# 요소마다 계산된 스타일(+ ::before/::after). CSS 를 옮겨도 결과가 같은지 보는 용도
from regress_props import PROPS  # noqa: E402
STYLE_JS = """(P)=>{const out=[];const one=(el,ps)=>{const c=getComputedStyle(el,ps);return P.map(p=>c.getPropertyValue(p)).join('|')};
 for(const el of [document.documentElement,document.body,...document.body.querySelectorAll('*')]){if(el.tagName==='SCRIPT')continue;
  const id=el.tagName+(el.id?'#'+el.id:'')+(typeof el.className==='string'&&el.className?'.'+el.className.trim().replace(/\\s+/g,'.'):'');
  const b=getComputedStyle(el,'::before').content,a=getComputedStyle(el,'::after').content;
  out.push(id+'\\t'+one(el)+(b&&b!=='none'?'\\tB:'+one(el,'::before'):'')+(a&&a!=='none'?'\\tA:'+one(el,'::after'):''))}
 return out}"""


# ---------- 공통 준비 ----------
async def sdk_route(r):
    # 진짜 gstatic Firebase 대신 tests/fakes/sdk 의 가짜 SDK 를 내준다 (사이트의 실제 연결 코드가 그대로 돈다)
    name = r.request.url.rsplit('/', 1)[1]
    await r.fulfill(path=os.path.join(FAKE_SDK, name), headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})


async def route(r):
    u = r.request.url
    try:
        if 'gstatic.com/firebasejs' in u:
            return await r.abort()
        if 'cdn.jsdelivr.net/npm/@sun-typeface/suit@2.0.5/' in u:
            return await r.fulfill(path=FONTS + '@sun-typeface/suit/' + u.split('@sun-typeface/suit@2.0.5/')[1], headers={'access-control-allow-origin': '*'})
        if 'fonts.googleapis.com/css2' in u:
            css = ''
            if 'Do+Hyeon' in u:
                css += open(FONTS + '@fontsource/do-hyeon/400.css').read().replace('./files/', BASE + '__font/do-hyeon/')
            if 'Orbit' in u:
                css += open(FONTS + '@fontsource/orbit/400.css').read().replace('./files/', BASE + '__font/orbit/')
            return await r.fulfill(body=css, headers={'content-type': 'text/css'})
        if '/__font/' in u:
            fam, f = u.split('/__font/')[1].split('/', 1)
            return await r.fulfill(path=FONTS + '@fontsource/' + fam + '/files/' + f)
        if u.startswith(BASE) or u.startswith('data:') or u.startswith('blob:'):
            return await r.continue_()
        return await r.abort()
    except Exception:
        pass


class Run:
    def __init__(self, browser, out):
        self.b, self.out = browser, out

    async def page(self, name, path, *, vw=(1280, 900), scheme='light', ls=None, fake=None, uid=None, seed=None, mainseed=None, motion='reduce', sdkseed=None):
        ctx = await self.b.new_context(viewport={'width': vw[0], 'height': vw[1]}, color_scheme=scheme, reduced_motion=motion,
                                       timezone_id='Asia/Seoul', locale='ko-KR')
        await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE[:-1])
        pg = await ctx.new_page()
        await pg.clock.set_fixed_time(T0)
        await pg.route('**/*', route)
        if sdkseed is not None:
            await pg.route('**/firebasejs/10.12.2/*', sdk_route)
        pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        init = 'localStorage.clear();Math.random=(()=>{let s=1;return()=>(s=(s*16807)%2147483647)/2147483647})();'
        for k, v in (ls or {}).items():
            init += f'localStorage.setItem({json.dumps(k)},{json.dumps(v)});'
        if uid:
            init += f"localStorage.setItem('fakeUid',{json.dumps(uid)});"
        if seed is not None:
            init += f"localStorage.setItem('fakeSeed',{json.dumps(json.dumps(seed))});"
        if mainseed is not None:
            init += f"localStorage.setItem('fakeMainSeed',{json.dumps(json.dumps(mainseed))});"
        if sdkseed is not None:
            init += f"localStorage.setItem('fakeSdkSeed',{json.dumps(json.dumps(sdkseed))});"
        # 첫 로드에만 초기화 (새로고침 장면에서 상태가 남도록)
        await pg.add_init_script("if(!sessionStorage.getItem('__init')){sessionStorage.setItem('__init','1');" + init + "}")
        await pg.add_init_script(FIXED_CRYPTO)
        await pg.add_init_script(path=RULES_ROOMS)
        if fake == 'sub':
            await pg.add_init_script(path=FAKE_SUB)
        elif fake == 'main':
            await pg.add_init_script(path=FAKE_MAIN)
        await pg.goto(BASE + path)
        await pg.wait_for_timeout(700)
        pg.scene, pg.n, pg.ctx = name, 0, ctx
        return pg

    async def snap(self, pg, label, full=True):
        pg.n += 1
        d = os.path.join(self.out, pg.scene)
        os.makedirs(d, exist_ok=True)
        await pg.wait_for_timeout(150)
        await pg.evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
        # 끝없이 도는 장식 애니메이션은 처음 상태로, 진행 중인 전환은 끝 상태로 맞춰서 비교
        await pg.evaluate("document.getAnimations().forEach(a=>{try{if(a instanceof CSSTransition)a.finish();else{a.pause();a.currentTime=0}}catch(e){}})")
        data = await pg.evaluate(SNAP_JS)
        data['errors'] = [e for e in pg.errs if 'firebasejs' not in e and 'dynamically imported module' not in e]
        data['styles'] = (await pg.evaluate(STYLE_JS, PROPS)) if os.environ.get('STYLES', '1') == '1' else []
        base = os.path.join(d, f'{pg.n:02d}-{label}')
        with gzip.open(base + '.json.gz', 'wt') as f:
            json.dump(data, f, ensure_ascii=False, indent=0, sort_keys=True)
        await pg.screenshot(path=base + '.png', full_page=full, animations='disabled', caret='hide')

    async def close(self, pg):
        await pg.ctx.close()


def tap(pg, sel):
    return pg.locator(sel).first.click(force=True)


# ---------- 시드 데이터 ----------
SUB_SEED = {
    'nuikatsu': {
        'n1': {'country': 'jp', 'region': 'tokyo', 'name': '도쿄 누이 카페', 'area': '시부야', 'note': '창가 자리', 'nick': '하루', 'uid': 'u2', 'hasPhoto': True, 'at': NOW - DAY, 'likers': ['u2']},
        'n2': {'country': 'jp', 'region': 'kanagawa', 'name': '요코하마 공원', 'area': '', 'note': '', 'nick': '', 'uid': 'u1', 'hasPhoto': False, 'at': NOW - 2 * DAY},
        'n3': {'country': 'jp', 'region': 'tokyo', 'name': '도쿄역', 'area': '', 'note': '', 'nick': '', 'uid': 'u2', 'hasPhoto': False, 'at': NOW - 3 * DAY, 'edited': NOW - DAY},
        'n4': {'country': 'kr', 'region': 'seoul', 'name': '서울숲', 'area': '성동구', 'note': '', 'nick': '', 'uid': 'u2', 'hasPhoto': False, 'at': NOW - 4 * DAY},
        'x1': {'country': 'pcb', 'region': 'nikuman', 'name': '고기만두 분수대', 'area': '평원 한가운데', 'note': '김이 모락모락', 'nick': '네타로 팬', 'uid': 'u2', 'hasPhoto': False, 'at': NOW - 5000},
    },
    'nuikatsu_photo': {'n1': {'img': 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'uid': 'u2'}},
    'feedback': {
        'f1': {'kind': 'idea', 'text': '다크 모드 고마워요', 'nick': '', 'lon': 139.7, 'lat': 35.7, 'uid': 'u2', 'at': NOW - DAY, 'likers': ['u2']},
        'f2': {'kind': 'review', 'text': '잘 쓰고 있어요', 'nick': '하루', 'lon': 126.98, 'lat': 37.56, 'uid': 'u1', 'at': NOW - 2 * DAY},
        'f3': {'kind': 'idea', 'text': '유럽에서 인사', 'nick': '', 'lon': 2.35, 'lat': 48.85, 'uid': 'u3', 'at': NOW - 3 * DAY, 'edited': NOW - DAY},
    },
    'spots': {
        'a1': {'cls': 'asa', 'src': '메인 스토리 1장', 'name': '메리켄 파크', 'area': '고베시 주오구', 'note': '첫 장면', 'nick': '하루', 'lon': 135.19, 'lat': 34.68, 'uid': 'u2', 'ok': True, 'likers': ['u2', 'u3'], 'at': NOW - 3 * DAY},
        'h1': {'cls': 'hiru', 'src': 'A20 이벤트', 'name': '삿포로 시계탑', 'area': '삿포로', 'note': '', 'nick': '', 'lon': 141.35, 'lat': 43.06, 'uid': 'u1', 'ok': False, 'likers': [], 'at': NOW - 2 * DAY},
        'y1': {'cls': 'yoru', 'src': '', 'name': '탈린 구시가지', 'area': '에스토니아', 'note': '페어 연수', 'nick': '', 'lon': 24.75, 'lat': 59.44, 'uid': 'u2', 'ok': False, 'likers': ['u3'], 'at': NOW - DAY},
        'k1': {'cls': 'hama', 'src': '', 'name': '요코하마 대관람차', 'area': '미나토미라이', 'note': '', 'nick': '나기', 'lon': 139.63, 'lat': 35.455, 'uid': 'u1', 'ok': True, 'likers': [], 'at': NOW - 3600000},
    },
}
MAIN_SEED = {
    'spots/a1': SUB_SEED['spots']['a1'],
    'spots/h1': SUB_SEED['spots']['h1'],
    'spots/k1': SUB_SEED['spots']['k1'],
    'events/ev01': {'title': '고친 제목', 'ko': '수정된 한국어 이름', 'cat': 'fan', 'venue': '도쿄', 'start': '2026-12-01', 'end': '2026-12-30', 'note': '관리자 수정', 'url': 'https://example.com/a'},
    'events/uabc': {'title': '팬이 추가한 행사', 'ko': '', 'cat': 'etc', 'venue': '서울', 'start': '2027-01-10', 'end': '', 'note': '', 'url': 'javascript:alert(1)'},
    'events/ev02': {'hidden': True},
}
LOGGED_ITEMS = {
    'users/u1/items/prefs': {'sty': 'postage', 'thm': 'auto'},   # 없앤 우표 모양이 저장돼 있어도 승차권으로 (예전 사용자)
    'users/u1/items/v_k1': {'d': '2026-05-03', 'm': '첫 방문', 'ph': [{'id': 'pA', 't': 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='}]},
    'users/u1/items/v_s_a1': {'d': '2026-11-20', 'm': '', 'ph': []},
    'users/u1/items/c_uxyz': {'cls': 'asa', 'trip': 'm1', 'ko': '내가 찾은 골목', 'jp': '', 'area': '고베', 'note': '메모'},
    'users/u1/photos/pA': {'full': 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'place': 'k1', 'at': NOW},
}

PAIR_CODE = 'K7MPQ2XA'   # 👥 페어 연수 타임라인 시드 (tests/pair_check.py 도 같이 씀)
PAIR_ROOMS = {
    f'rooms/{PAIR_CODE}': {'name': '고베 2박 3일', 'owner': 'u1', 'members': ['u1', 'u2'], 'nicks': {'u1': '하루', 'u2': '데이'},
                      'start': '2026-12-07', 'end': '2026-12-09', 'locked': False, 'at': NOW - 3 * DAY},
    f'rooms/{PAIR_CODE}/items/k1': {'ko': '메리켄 파크', 'jp': 'メリケンパーク', 'area': '주오구', 'dest': '고베 · 메인 스토리', 'cls': 'asa',
                               'd': '2026-12-07', 'by': ['u1', 'u2'], 'memos': {'u2': '바람이 셌다'}, 'at': NOW - 2 * DAY},
    f'rooms/{PAIR_CODE}/items/rx1': {'ko': '포트타워 앞 카페', 'jp': '', 'area': '고베', 'dest': '', 'cls': '',
                                'd': '2026-12-08', 'by': ['u2'], 'memos': {}, 'at': NOW - DAY},
    'rooms/JNPQ3456': {'name': '요코하마 당일치기', 'owner': 'u3', 'members': ['u3'], 'nicks': {'u3': '나기'}, 'start': '', 'end': '', 'locked': False, 'at': NOW - DAY},
    'rooms/LCKD2222': {'name': '잠긴 방', 'owner': 'u3', 'members': ['u3'], 'nicks': {'u3': '나기'}, 'start': '', 'end': '', 'locked': True, 'at': NOW},
    'rooms/FVLL6666': {'name': '꽉 찬 방', 'owner': 'u3', 'members': ['u3', 'a4', 'a5', 'a6', 'a7', 'a8'],
                       'nicks': {u: u for u in ['u3', 'a4', 'a5', 'a6', 'a7', 'a8']}, 'start': '', 'end': '', 'locked': False, 'at': NOW},
}


# ---------- 장면 ----------
async def s_main_basic(R):
    for scheme, vw in [('light', (1280, 900)), ('dark', (390, 844))]:
        pg = await R.page(f'main-basic-{scheme}', 'index.html', vw=vw, scheme=scheme)
        await R.snap(pg, 'first')
        for c in ['hiru', 'yu', 'yoru']:
            await tap(pg, f'.stamp[data-cls={c}]')
            await R.snap(pg, c, full=False)
        await tap(pg, '[data-tab=hama]')
        await R.snap(pg, 'hama')
        await R.close(pg)


async def s_main_prefs(R):
    pg = await R.page('main-prefs', 'index.html')
    for s in ['passport', 'ticket']:
        await tap(pg, f'#sty [data-sty={s}]')
        await R.snap(pg, 'sty-' + s, full=False)
    for t in ['dark', 'light', 'auto']:
        await tap(pg, f'#thm [data-thm={t}]')
        await R.snap(pg, 'thm-' + t, full=False)
    await R.close(pg)
    pg = await R.page('main-prefs-saved', 'index.html', ls={'18trip-stamp-style': 'passport', '18trip-theme': 'dark', '18trip-stampbook-v1': json.dumps({'visits': {'k1': {'d': '2026-01-02', 'm': 'x', 'ph': []}}, 'custom': []})})
    await R.snap(pg, 'restored')
    await R.close(pg)


async def s_main_filters(R):
    pg = await R.page('main-filters', 'index.html')
    for f in ['todo', 'main', 'event', 'pair', 'all']:
        await tap(pg, f'#filters [data-f={f}]')
        await R.snap(pg, 'f-' + f, full=False)
    await tap(pg, '#info [data-who]')
    await R.snap(pg, 'chara')
    await tap(pg, '#filters [data-back]')
    await R.snap(pg, 'back')
    await tap(pg, '#info [data-go]')
    await R.snap(pg, 'go', full=False)
    await R.close(pg)


async def s_main_visits(R):
    pg = await R.page('main-visits', 'index.html')
    await tap(pg, '.pl .chk')
    await R.snap(pg, 'checked')
    await pg.locator('.pl.on input[data-act=date]').first.fill('2026-03-04')
    await pg.locator('.pl.on input[data-act=date]').first.dispatch_event('change')
    await pg.locator('.pl.on input[data-act=memo]').first.fill('같이 간 사람')
    await pg.locator('.pl.on input[data-act=memo]').first.dispatch_event('change')
    await R.snap(pg, 'edited', full=False)
    await tap(pg, '.pl.on .chk')
    await R.snap(pg, 'unchecked', full=False)
    await tap(pg, '#toast-undo')
    await R.snap(pg, 'undo', full=False)
    await tap(pg, '[data-tab=timeline]')
    await R.snap(pg, 'timeline')
    # 새로고침해도 남아 있는지
    await pg.reload()
    await pg.wait_for_timeout(600)
    await R.snap(pg, 'reload')
    await R.close(pg)


async def s_main_custom(R):
    pg = await R.page('main-custom', 'index.html')
    await pg.locator('#f-name').fill('내가 본 골목')
    await pg.locator('#f-area').fill('고베')
    await pg.locator('#f-note').fill('3화')
    await tap(pg, '#add button[type=submit]')
    await R.snap(pg, 'added')
    await pg.locator('#f-trip').select_option('')
    await R.snap(pg, 'select-other', full=False)
    await tap(pg, '.pl [data-act=del]')
    await R.snap(pg, 'deleted', full=False)
    await tap(pg, '#toast-undo')
    await R.snap(pg, 'undo')
    await R.close(pg)


async def s_main_events(R):
    pg = await R.page('main-events', 'index.html#events')
    await R.snap(pg, 'up')
    for f in ['past', 'all']:
        await tap(pg, f'#filters [data-evf={f}]')
        await R.snap(pg, f, full=False)
    await pg.locator('#evsort').select_option('old')
    await R.snap(pg, 'sort-old', full=False)
    await pg.locator('#evq').fill('라멘')
    await R.snap(pg, 'q-ramen', full=False)
    await tap(pg, '#filters [data-evf=up]')
    await pg.locator('#evq').fill('JTB')
    await R.snap(pg, 'q-elsewhere', full=False)
    if await pg.locator('[data-evall]').count():
        await tap(pg, '[data-evall]')
        await R.snap(pg, 'q-all', full=False)
    await pg.locator('#evq').fill('없는행사이름')
    await R.snap(pg, 'q-none', full=False)
    await R.close(pg)


async def s_main_card(R):
    pg = await R.page('main-card', 'index.html', ls={'18trip-stampbook-v1': json.dumps({'visits': {'k1': {'d': '2026-01-02', 'm': '', 'ph': []}}, 'custom': []})})
    await tap(pg, '[data-tab=card]')
    await pg.wait_for_timeout(800)
    await R.snap(pg, 'card', full=False)
    for s in ['passport']:
        await tap(pg, f'[data-csty={s}]')
        await pg.wait_for_timeout(800)
        await R.snap(pg, 'card-' + s, full=False)
    await tap(pg, '#dlg [data-copy]')
    await R.snap(pg, 'copied', full=False)
    await R.close(pg)


TL_VISITS = {'visits': {
    'k1': {'d': '2026-11-20', 'm': '해 질 녘에 가니까 관람차 불빛이 예뻤어요. 다음엔 크루즈도 타 보고 싶어요!', 'ph': []},
    'h1': {'d': '2026-11-03', 'm': '', 'ph': []},
    'm3a': {'d': '2026-08-15', 'm': '배 시간 확인 필수', 'ph': []},
    'n1': {'d': '2026-08-14', 'm': '', 'ph': []},
    'e9a': {'d': '2025-12-31', 'm': '', 'ph': []},
    'uq': {'d': '', 'm': '날짜를 안 적은 기록', 'ph': []}},
    'custom': [{'id': 'uq', 'cls': 'yu', 'trip': 'm3', 'ko': '아주 아주 길게 이름을 붙인 내가 찾은 골목길 끝의 작은 찻집', 'jp': '', 'area': '', 'note': ''}]}


async def s_main_tlimg(R):
    # 방문 타임라인 이미지 내보내기 (라이트/다크)
    for scheme in ['light', 'dark']:
        pg = await R.page(f'main-tlimg-{scheme}', 'index.html#timeline', scheme=scheme, ls={'18trip-stampbook-v1': json.dumps(TL_VISITS)})
        await R.snap(pg, 'timeline')
        await tap(pg, '[data-tlimg]')
        await pg.wait_for_timeout(1200)
        await R.snap(pg, 'dialog', full=False)
        await R.close(pg)


async def s_main_logged(R):
    seed = dict(MAIN_SEED, **LOGGED_ITEMS)
    pg = await R.page('main-logged', 'index.html', fake='main', uid='u1', mainseed=seed)
    await pg.wait_for_timeout(400)
    await R.snap(pg, 'logged')
    await tap(pg, '.pl.on [data-act=photo]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'photo', full=False)
    await tap(pg, '#dlg [data-close]')
    await tap(pg, '.pl:not(.on) .chk')
    await R.snap(pg, 'check-sync', full=False)
    await tap(pg, '#sty [data-sty=ticket]')
    await R.snap(pg, 'prefs-sync', full=False)
    await tap(pg, '[data-tab=hama]')
    await R.snap(pg, 'hama-spot')
    await tap(pg, '[data-tab=timeline]')
    await R.snap(pg, 'timeline')
    await tap(pg, '[data-tab=events]')
    await R.snap(pg, 'events')
    await R.close(pg)


async def s_main_migrate(R):
    pg = await R.page('main-migrate', 'index.html', fake='main', uid='u9', mainseed={},
                      ls={'18trip-stampbook-v1': json.dumps({'visits': {'k1': {'d': '2026-01-02', 'm': 'a', 'ph': []}}, 'custom': [{'id': 'uq', 'cls': 'asa', 'trip': 'm1', 'ko': '골목', 'jp': '', 'area': '', 'note': ''}]})})
    await pg.wait_for_timeout(500)
    await R.snap(pg, 'migrated')
    await R.close(pg)


async def s_main_admin(R):
    pg = await R.page('main-admin', 'index.html#events', fake='main', uid='ADMIN', mainseed=dict(MAIN_SEED))
    await pg.wait_for_timeout(400)
    await R.snap(pg, 'admin')
    await tap(pg, '[data-evedit]')
    await R.snap(pg, 'edit-form', full=False)
    await pg.locator('#evform [name=note]').fill('메모 수정')
    await tap(pg, '#evform button[type=submit]')
    await pg.wait_for_timeout(200)
    await R.snap(pg, 'saved')
    await tap(pg, '[data-evedit]')
    await tap(pg, '#evform [data-evdel]')
    await pg.wait_for_timeout(200)
    await R.snap(pg, 'hidden')
    await pg.locator('#evform [name=title]').fill('새 행사')
    await pg.locator('#evform [name=start]').fill('2027-02-01')
    await pg.locator('#evform [name=cat]').select_option('etc')
    await pg.locator('#evform [name=url]').fill('https://x.test/')
    await tap(pg, '#evform button[type=submit]')
    await pg.wait_for_timeout(200)
    await R.snap(pg, 'new')
    await R.close(pg)


async def s_main_upload(R):
    seed = dict(LOGGED_ITEMS)
    pg = await R.page('main-upload', 'index.html', fake='main', uid='u1', mainseed=seed)
    await pg.wait_for_timeout(400)
    png = os.path.join(ROOT, 'tests', 'fixtures', 'photo.png')
    await pg.locator('.pl.on input[data-act=upload]').first.set_input_files(png)
    await pg.wait_for_timeout(1200)
    await R.snap(pg, 'uploaded', full=False)
    await tap(pg, '.pl.on [data-act=photo]')
    await pg.wait_for_timeout(300)
    await tap(pg, '#dlg [data-phdel]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'photo-deleted', full=False)
    await R.close(pg)


async def s_nui(R):
    for scheme, vw, uid in [('light', (1280, 900), 'u1'), ('dark', (390, 844), None)]:
        pg = await R.page(f'nui-{scheme}', 'nuikatsu.html', vw=vw, scheme=scheme, fake='sub', uid=uid, seed=SUB_SEED)
        await pg.wait_for_timeout(400)
        await R.snap(pg, 'jp')
        await tap(pg, '#chips [data-r=tokyo]')
        await R.snap(pg, 'tokyo')
        await tap(pg, '#allBtn')
        await tap(pg, '#country [data-c=kr]')
        await pg.wait_for_timeout(200)
        await R.snap(pg, 'kr')
        await tap(pg, '#country [data-c=jp]')
        await pg.wait_for_timeout(200)
        await tap(pg, '[data-ph=n1]')
        await R.snap(pg, 'photo', full=False)
        await tap(pg, '#photoDlg [data-close]')
        await tap(pg, '[data-like=n2]')
        await R.snap(pg, 'like', full=False)
        await R.close(pg)


async def s_nui_crud(R):
    pg = await R.page('nui-crud', 'nuikatsu.html', fake='sub', uid='u1', seed=SUB_SEED)
    await pg.wait_for_timeout(300)
    await tap(pg, '#newBtn')
    await R.snap(pg, 'form', full=False)
    await pg.locator('#form [name=region]').select_option('osaka')
    await pg.locator('#form [name=name]').fill('오사카 성')
    await pg.locator('#form [name=note]').fill('벚꽃')
    await pg.locator('#form [name=photo]').set_input_files(os.path.join(ROOT, 'tests', 'fixtures', 'photo.png'))
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(1000)
    await R.snap(pg, 'posted')
    await tap(pg, '#allBtn')
    await tap(pg, '[data-edit=n2]')
    await pg.locator('#form [name=name]').fill('요코하마 공원 (수정)')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'edited')
    await tap(pg, '[data-del=n2]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'deleted')
    await R.close(pg)
    pg = await R.page('nui-guest', 'nuikatsu.html#kr', fake='sub', seed=SUB_SEED)
    await tap(pg, '#newBtn')
    await R.snap(pg, 'need-login', full=False)
    await R.close(pg)


async def s_nui_egg(R):
    pg = await R.page('nui-egg', 'nuikatsu.html', fake='sub', uid='u1', seed=SUB_SEED, motion='no-preference')
    await pg.wait_for_timeout(300)
    for i in range(2):
        await tap(pg, '#map .bun .bun-b')
        await R.snap(pg, f'bite{i + 1}', full=False)
    await tap(pg, '#map .bun .bun-b')
    await pg.wait_for_timeout(1900)
    await tap(pg, '#langBtn')   # 외계어는 nui_xeno 장면에서. 여기선 한국어로 바꿔서 예전과 같은지 본다
    await R.snap(pg, 'alien')
    await tap(pg, '#newBtn')
    await pg.locator('#form [name=region]').select_option('twin')
    await pg.locator('#form [name=name]').fill('쌍둥이 별 벤치')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'alien-post')
    await tap(pg, '#chips [data-r=nikuman]')
    await R.snap(pg, 'alien-region', full=False)
    await tap(pg, '#homeBtn')
    await pg.wait_for_timeout(1900)
    await R.snap(pg, 'home')
    await R.close(pg)
    pg = await R.page('nui-egg-still', 'nuikatsu.html', fake='sub', seed=SUB_SEED, motion='reduce', vw=(390, 844), scheme='dark')
    for i in range(3):
        await tap(pg, '#map .bun .bun-b')
    await pg.wait_for_timeout(300)
    await tap(pg, '#langBtn')
    await R.snap(pg, 'alien-still', full=False)
    await R.close(pg)


async def s_nui_xeno(R):
    # 외계 모드의 외계어(영어를 뒤에서부터 쓴 글)와 한국어 전환, 지구 귀환 뒤 원래대로 돌아오는지
    pg = await R.page('nui-xeno', 'nuikatsu.html', fake='sub', uid='u1', seed=SUB_SEED)
    await R.snap(pg, 'earth')
    for i in range(3):
        await tap(pg, '#map .bun .bun-b')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'xeno')
    await tap(pg, '#chips [data-r=nikuman]')
    await R.snap(pg, 'xeno-region', full=False)
    await tap(pg, '#newBtn')
    await R.snap(pg, 'xeno-form', full=False)
    await tap(pg, '#dlg [data-close]')
    await tap(pg, '#langBtn')
    await R.snap(pg, 'ko', full=False)
    await tap(pg, '#langBtn')
    await R.snap(pg, 'xeno-again', full=False)
    await tap(pg, '#homeBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'home')
    await R.close(pg)
    pg = await R.page('nui-xeno-m', 'nuikatsu.html', fake='sub', seed=SUB_SEED, vw=(390, 844), scheme='dark')
    for i in range(3):
        await tap(pg, '#map .bun .bun-b')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'xeno-guest', full=False)
    await R.close(pg)


async def s_main_pair(R):
    # 👥 페어 연수 타임라인: 로그인 전, 방 목록·방(라이트), 방(다크 모바일). 동작 점검은 tests/pair_check.py
    pg = await R.page('main-pair-guest', 'index.html#pair', fake='main', mainseed=MAIN_SEED)
    await R.snap(pg, 'guest')
    await R.close(pg)
    seed = dict(MAIN_SEED, **LOGGED_ITEMS, **PAIR_ROOMS)
    pg = await R.page('main-pair', 'index.html#pair', fake='main', uid='u1', mainseed=seed)
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'list')
    await tap(pg, f'[data-room={PAIR_CODE}]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'room')
    await tap(pg, '[data-pq=pick]')
    await R.snap(pg, 'pick', full=False)
    await R.close(pg)
    pg = await R.page('main-pair-m', 'index.html#pair', fake='main', uid='u2', mainseed=seed, vw=(390, 844), scheme='dark')
    await pg.wait_for_timeout(300)
    await tap(pg, f'[data-room={PAIR_CODE}]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'room')
    await R.close(pg)

async def s_board(R):
    for scheme, vw, uid in [('light', (1280, 900), 'u1'), ('dark', (390, 844), None)]:
        pg = await R.page(f'board-{scheme}', 'board.html', vw=vw, scheme=scheme, fake='sub', uid=uid, seed=SUB_SEED)
        await pg.wait_for_timeout(300)
        await R.snap(pg, 'all')
        await tap(pg, '#filter [data-f=review]')
        await R.snap(pg, 'review', full=False)
        await tap(pg, '#filter [data-f=all]')
        await tap(pg, '[data-open=f1]')
        await R.snap(pg, 'view', full=False)
        await tap(pg, '#viewAct [data-like]')
        await R.snap(pg, 'view-like', full=False)
        await tap(pg, '#view [data-close]')
        await R.close(pg)


async def s_board_crud(R):
    pg = await R.page('board-crud', 'board.html', fake='sub', uid='u1', seed=SUB_SEED)
    await pg.wait_for_timeout(300)
    bb = await pg.locator('#map').bounding_box()
    await pg.mouse.click(bb['x'] + bb['width'] * 0.53, bb['y'] + bb['height'] * 0.25)
    await R.snap(pg, 'form', full=False)
    await pg.locator('#form [name=text]').fill('지도 좋아요')
    await pg.locator('#form input[value=review]').check()
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'posted')
    await tap(pg, '[data-open=f2]')
    await tap(pg, '#viewAct [data-edit]')
    await pg.locator('#form [name=text]').fill('잘 쓰고 있어요!!')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'edited')
    await tap(pg, '[data-open=f2]')
    await tap(pg, '#viewAct [data-del]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'deleted')
    await R.close(pg)


async def s_spots(R):
    for scheme, vw, uid in [('light', (1280, 900), None), ('dark', (390, 844), 'u1')]:
        pg = await R.page(f'spots-{scheme}', 'spots.html', vw=vw, scheme=scheme, fake='sub', uid=uid, seed=SUB_SEED)
        await pg.wait_for_timeout(300)
        await R.snap(pg, 'world')
        await tap(pg, '#zoom [data-z=ea]')
        await R.snap(pg, 'ea', full=False)
        await tap(pg, '#status [data-s=wait]')
        await R.snap(pg, 'wait', full=False)
        await pg.locator('#cls').select_option('yoru')
        await R.snap(pg, 'yoru', full=False)
        await pg.locator('#cls').select_option('all')
        await tap(pg, '#status [data-s=all]')
        await pg.locator('#sort').select_option('like')
        await R.snap(pg, 'by-like', full=False)
        await tap(pg, '#list [data-like=y1]')
        await R.snap(pg, 'like', full=False)
        await R.close(pg)


async def s_spots_crud(R):
    pg = await R.page('spots-crud', 'spots.html', fake='sub', uid='u1', seed=SUB_SEED)
    await pg.wait_for_timeout(300)
    await tap(pg, '#zoom [data-z=ea]')
    bb = await pg.locator('#map').bounding_box()
    await pg.mouse.click(bb['x'] + (135.77 - 121) / 30 * bb['width'], bb['y'] + (46.5 - 35.01) / 21 * bb['height'])
    await R.snap(pg, 'form', full=False)
    await pg.locator('#form [name=cls]').select_option('yu')
    await pg.locator('#form [name=name]').fill('후시미 이나리')
    await pg.locator('#form [name=src]').fill('B3')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'posted')
    await tap(pg, '#list [data-edit=h1]')
    await pg.locator('#form [name=note]').fill('시계탑 앞')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'edited')
    await tap(pg, '#list [data-del=h1]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'deleted')
    await R.close(pg)
    pg = await R.page('spots-admin', 'spots.html', fake='sub', uid='ADMIN', seed=SUB_SEED)
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'admin')
    await tap(pg, '#list [data-ok=h1]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'approved', full=False)
    await tap(pg, '#pins .pin[data-id=a1]')
    await R.snap(pg, 'view', full=False)
    await tap(pg, '#viewAct [data-ok]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'unapproved', full=False)
    await R.close(pg)


async def s_fail(R):
    for path in ['board.html', 'spots.html', 'nuikatsu.html']:
        pg = await R.page('fail-' + path.split('.')[0], path, fake='sub', uid='u1', seed=SUB_SEED, ls={'fakeFail': '1'})
        await pg.wait_for_timeout(300)
        await tap(pg, '[data-like]')
        await pg.wait_for_timeout(200)
        await R.snap(pg, 'like-fail', full=False)
        await R.close(pg)


def sdk_seed():
    d = {}
    for col, docs in SUB_SEED.items():
        for k, v in docs.items():
            d[col + '/' + k] = v
    for k, v in MAIN_SEED.items():
        d[k] = v
    for k, v in LOGGED_ITEMS.items():
        d[k] = v
    return d


async def s_sdk_main(R):
    # 진짜 Firebase 연결 코드(가짜 SDK) — 스탬프북: 계정 기록 불러오기, 체크·설정 저장, 행사 수정
    pg = await R.page('sdk-main', 'index.html', uid='u1', sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await R.snap(pg, 'logged')
    await tap(pg, '.pl:not(.on) .chk')
    await tap(pg, '#sty [data-sty=passport]')
    await R.snap(pg, 'saved', full=False)
    await tap(pg, '#acct [data-auth]')
    await R.snap(pg, 'signout', full=False)
    await R.close(pg)
    pg = await R.page('sdk-main-admin', 'index.html#events', uid=ADMIN_UID, sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await tap(pg, '[data-evedit]')
    await pg.locator('#evform [name=note]').fill('SDK 수정')
    await tap(pg, '#evform button[type=submit]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'event-saved')
    await R.close(pg)
    pg = await R.page('sdk-main-guest', 'index.html', sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await R.snap(pg, 'guest')
    await tap(pg, '#acct [data-auth]')
    await R.snap(pg, 'signin', full=False)
    await R.close(pg)


async def s_sdk_sub(R):
    # 진짜 Firebase 연결 코드(가짜 SDK) — 건의함·제보함·누이카츠
    pg = await R.page('sdk-board', 'board.html', uid='u1', sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await R.snap(pg, 'list')
    bb = await pg.locator('#map').bounding_box()
    await pg.mouse.click(bb['x'] + bb['width'] * 0.53, bb['y'] + bb['height'] * 0.25)
    await pg.locator('#form [name=text]').fill('SDK 메모')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await tap(pg, '#list [data-like=f3]')
    await pg.wait_for_timeout(200)
    await tap(pg, '[data-open=f2]')
    await tap(pg, '#viewAct [data-edit]')
    await pg.locator('#form [name=text]').fill('SDK 수정')
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(300)
    await tap(pg, '[data-open=f2]')
    await tap(pg, '#viewAct [data-del]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'crud')
    await R.close(pg)
    pg = await R.page('sdk-spots', 'spots.html', uid=ADMIN_UID, sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await tap(pg, '#list [data-ok=h1]')
    await pg.wait_for_timeout(200)
    await tap(pg, '#list [data-like=y1]')
    await pg.wait_for_timeout(200)
    await R.snap(pg, 'admin')
    await R.close(pg)
    pg = await R.page('sdk-nui', 'nuikatsu.html', uid='u1', sdkseed=sdk_seed())
    await pg.wait_for_timeout(500)
    await tap(pg, '#chips [data-r=tokyo]')
    await pg.wait_for_timeout(300)
    await R.snap(pg, 'tokyo')
    await tap(pg, '#newBtn')
    await pg.locator('#form [name=region]').select_option('kyoto')
    await pg.locator('#form [name=name]').fill('SDK 장소')
    await pg.locator('#form [name=photo]').set_input_files(os.path.join(ROOT, 'tests', 'fixtures', 'photo.png'))
    await tap(pg, '#saveBtn')
    await pg.wait_for_timeout(1000)
    await R.snap(pg, 'posted')
    await R.close(pg)


async def s_refs(R):
    for scheme in ['light', 'dark']:
        pg = await R.page('refs-' + scheme, 'references.html', scheme=scheme)
        await R.snap(pg, 'refs')
        await R.close(pg)


SCENES = {k[2:]: v for k, v in globals().items() if k.startswith('s_')}


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), type('Q', (h.func,), {'log_message': lambda *a: None}))
    srv.RequestHandlerClass = functools.partial(srv.RequestHandlerClass, directory=ROOT)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


async def main():
    out = sys.argv[1]
    names = sys.argv[2:] or list(SCENES)
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--font-render-hinting=none'])
        R = Run(b, out)
        for n in names:
            try:
                await SCENES[n](R)
                print('ok  ', n, flush=True)
            except Exception as e:
                print('FAIL', n, repr(e)[:300], flush=True)
        await b.close()
    srv.shutdown()


if __name__ == '__main__':
    asyncio.run(main())
