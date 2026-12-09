"""한국어·일본어 점검: 언어 고르기, 일본어 화면에 남은 한국어, 일본어 화면의 외계 모드.

  python3 tests/i18n_check.py

1. 언어: 처음 온 사람은 브라우저 언어(ja → 일본어, 그 밖 → 한국어), 버튼으로 바꾸면 기억해서 다른 페이지도 따라간다.
2. 일본어 화면을 눌러 가며 보이는 글자·placeholder·aria-label·title·alt·option 에 한국어가 남았는지.
   시드에 사람이 쓴 한국어(장소 이름·메모·닉네임 등)는 USER 로 빼고 본다. 시드를 바꾸면 USER 도 같이.
3. 외계 모드: 일본어 화면에서도 한국어 화면과 똑같은 외계어가 나오고, 일본어로 돌아오면 한국어가 없어야 한다.
"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PORT', '8816')
import regress as R0  # noqa: E402
from regress import tap  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

USER = ['테스트 주임', '내가 찾은 골목', '고베 2박 3일', '고베시 주오구', '고베', '메모', '메리켄 파크', '하루', '나기', '데이', '메인 스토리 1장', '첫 장면',
        '요코하마 대관람차', '미나토미라이', '첫 방문', '팬이 추가한 행사', '서울숲', '서울', '고친 제목', '도쿄 누이 카페', '도쿄역', '도쿄', '관리자 수정',
        '바람이 셌다', '포트타워 앞 카페', '시부야', '창가 자리', '요코하마 공원', '성동구', '고기만두 분수대', '평원 한가운데', '김이 모락모락',
        '네타로 팬', '다크 모드 고마워요', '잘 쓰고 있어요', '유럽에서 인사', '탈린 구시가지', '에스토니아', '페어 연수', '삿포로 시계탑', 'A20 이벤트', '삿포로',
        '유리 해변 123']
SCAN = """()=>{const H=/[가-힣]/,out=[];const vis=e=>{for(let x=e;x;x=x.parentElement){if(x.hidden)return false;const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden')return false}return true};
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n=w.nextNode();n;n=w.nextNode()){const e=n.parentElement;if(!e||!H.test(n.data)||e.closest('script,style,#siteLang'))continue;if(vis(e))out.push(n.data.trim())}
 for(const a of ['placeholder','aria-label','title','alt'])for(const e of document.querySelectorAll('['+a+']')){const v=e.getAttribute(a);if(H.test(v)&&!e.closest('#siteLang')&&e.tagName!=='TITLE')out.push('@'+a+'='+v)}
 for(const o of document.querySelectorAll('option'))if(H.test(o.textContent))out.push('option='+o.textContent);
 if(H.test(document.title))out.push('doc.title='+document.title);return out}"""
# 외계 모드에서 비교할 글자 (사람이 쓴 제보, 버튼, 비공식 안내 빼고)
XENO = """()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n=w.nextNode();n;n=w.nextNode()){const e=n.parentElement;const s=n.data.trim();if(!s||e.closest('#langBtn,#siteLang,#warp,.keep-ko,script,style'))continue;
  if(e.closest('.post h3,.post p:not(.meta),.post .meta>span:not(.coord)')&&s!=='feihC suomynonA')continue;
  if(getComputedStyle(e).display==='none'||e.closest('[hidden]'))continue;out.push(s)}
 for(const e of document.querySelectorAll('[title]'))out.push('title='+e.getAttribute('title'));out.push('doc.title='+document.title);return out}"""
fails = []


def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)


def leftover(texts):
    out = []
    for s in texts:
        r = s
        for u in sorted(USER, key=len, reverse=True): r = r.replace(u, '')
        if any('가' <= c <= '힣' for c in r): out.append(s)
    return out


async def langs(b):
    for loc, want in [('ja-JP', 'ja'), ('ko-KR', 'ko'), ('en-US', 'ko')]:
        ctx = await b.new_context(locale=loc); pg = await ctx.new_page(); await pg.route('**/*', R0.route)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        for path in ['index.html', 'nuikatsu.html', 'references.html']:
            await pg.goto(R0.BASE + path); await pg.wait_for_timeout(400)
            lang = await pg.evaluate('document.documentElement.lang'); vis = await pg.evaluate('getComputedStyle(document.body).visibility')
            btn = await pg.inner_text('#siteLang')
            check(lang == want and vis == 'visible' and btn == ('한국어' if want == 'ja' else '日本語'), f'{loc} {path}: {lang}, {vis}, button {btn!r}')
        await pg.goto(R0.BASE + 'index.html'); await pg.wait_for_timeout(300)
        await pg.click('#siteLang'); await pg.wait_for_load_state('load'); await pg.wait_for_timeout(500)
        other = 'ko' if want == 'ja' else 'ja'
        await pg.goto(R0.BASE + 'board.html'); await pg.wait_for_timeout(400)
        check(await pg.evaluate('document.documentElement.lang') == other and await pg.evaluate("localStorage.getItem('18trip-lang')") == other,
              f'{loc}: switching to {other} is remembered on other pages')
        check(errs == [], f'{loc}: no page errors {errs}')
        await ctx.close()


async def japanese(R):
    async def page(name, path, **kw):
        pg = await R.page(name, path, ls=dict(kw.pop('ls', {}), **{'18trip-lang': 'ja'}), **kw)
        pg.dialogs = []; pg.on('dialog', lambda d: pg.dialogs.append(d.message))
        await pg.wait_for_timeout(500); return pg

    async def scan(pg, name):
        left = leftover(await pg.evaluate(SCAN))
        t = (await pg.inner_text('#toast')) if await pg.query_selector('#toast') else ''
        left += leftover([t])
        check(left == [], f'{name}: no Korean left {left}')

    async def esc(pg): await pg.keyboard.press('Escape')
    seed = dict(R0.MAIN_SEED, **R0.LOGGED_ITEMS, **R0.PAIR_ROOMS)
    pg = await page('ja-main', 'index.html', fake='main', uid='u1', mainseed=seed)
    for h in ['asa', 'hiru', 'yu', 'yoru', 'hama', 'timeline', 'events', 'pair']:
        await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(300); await scan(pg, 'main #' + h)
    await pg.evaluate("location.hash='timeline'"); await pg.wait_for_timeout(200)
    await tap(pg, '[data-tlimg]'); await pg.wait_for_timeout(1200); await scan(pg, 'timeline image'); await R.snap(pg, 'tlimg', full=False); await esc(pg)
    await pg.evaluate("location.hash='asa'"); await pg.wait_for_timeout(200)
    await tap(pg, '[data-who]'); await scan(pg, 'character')
    await tap(pg, '[data-tab=card]'); await pg.wait_for_timeout(1000); await scan(pg, 'card'); await R.snap(pg, 'card', full=False)
    await tap(pg, '[data-csty=passport]'); await pg.wait_for_timeout(800); await scan(pg, 'card passport')
    await tap(pg, '#dlg [data-copy]'); await scan(pg, 'card copied'); await esc(pg)
    await pg.evaluate("location.hash='pair'"); await pg.wait_for_timeout(400)
    await tap(pg, '[data-pq=new]'); await scan(pg, 'pair new'); await esc(pg)
    await tap(pg, '[data-pq=join]'); await pg.locator('#pqFind input').first.fill('ABC'); await tap(pg, '#dlg-act button[type=submit]')
    await pg.wait_for_timeout(200); await scan(pg, 'pair join (bad code)')
    await pg.locator('#pqFind input').first.fill('ZZZZZZZZ'); await tap(pg, '#dlg-act button[type=submit]'); await pg.wait_for_timeout(400)
    await scan(pg, 'pair join (no room)'); await esc(pg)
    await tap(pg, '[data-room]'); await pg.wait_for_timeout(500); await scan(pg, 'pair room'); await R.snap(pg, 'pair-room')
    await tap(pg, '[data-pq=pick]'); await tap(pg, '[data-pc=yoru]'); await scan(pg, 'pair pick'); await esc(pg)
    for k in ['invite', 'settings', 'import', 'img']:
        await tap(pg, f'[data-pq={k}]'); await pg.wait_for_timeout(800 if k == 'img' else 200); await scan(pg, 'pair ' + k); await esc(pg)
    await tap(pg, '[data-pq=mirror]'); await scan(pg, 'pair mirror toast')
    check(pg.errs == [], f'main: no page errors {pg.errs}'); await R.close(pg)
    pg = await page('ja-guest', 'index.html#pair', fake='main', mainseed=R0.MAIN_SEED)
    await scan(pg, 'guest pair')
    await pg.evaluate("location.hash='asa'"); await pg.wait_for_timeout(300)
    await pg.locator('#f-name').fill('テスト'); await tap(pg, '#add button[type=submit]'); await pg.wait_for_timeout(300); await scan(pg, 'guest add place')
    check(pg.errs == [], f'guest: no page errors {pg.errs}'); await R.close(pg)
    pg = await page('ja-nui', 'nuikatsu.html', fake='sub', uid='u1', seed=R0.SUB_SEED)
    await scan(pg, 'nuikatsu'); await R.snap(pg, 'nuikatsu')
    await tap(pg, '#chips [data-r]'); await scan(pg, 'nuikatsu region')
    await tap(pg, '#country [data-c=kr]'); await pg.wait_for_timeout(300); await scan(pg, 'nuikatsu korea')
    await tap(pg, '#newBtn'); await tap(pg, '#saveBtn'); await scan(pg, 'nuikatsu form'); await esc(pg)
    check(pg.errs == [], f'nuikatsu: no page errors {pg.errs}'); await R.close(pg)
    pg = await page('ja-board', 'board.html', fake='sub', uid='u1', seed=R0.SUB_SEED)
    await scan(pg, 'board'); await tap(pg, '#list [data-open]'); await scan(pg, 'board view'); await esc(pg)
    box = await pg.locator('#map').bounding_box(); await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .4)
    await tap(pg, '#saveBtn'); await scan(pg, 'board form')
    check(pg.errs == [], f'board: no page errors {pg.errs}'); await R.close(pg)
    pg = await page('ja-spots', 'spots.html', fake='sub', uid=R0.ADMIN_UID, seed=R0.SUB_SEED)
    await scan(pg, 'spots (admin)'); await tap(pg, '#list [data-open]'); await scan(pg, 'spots view'); await esc(pg)
    await tap(pg, '#zoom [data-z=ea]'); await pg.wait_for_timeout(200)
    box = await pg.locator('#map').bounding_box(); await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5)
    await tap(pg, '#saveBtn'); await scan(pg, 'spots form')
    check(pg.errs == [], f'spots: no page errors {pg.errs}'); await R.close(pg)
    pg = await page('ja-refs', 'references.html'); await scan(pg, 'references'); await R.close(pg)
    # 좁은 화면에서 가로로 넘치지 않는지
    for path in ['index.html', 'nuikatsu.html', 'board.html', 'spots.html', 'references.html']:
        pg = await page('ja-narrow', path, vw=(320, 700), fake='sub' if path in ('nuikatsu.html', 'board.html', 'spots.html') else ('main' if path == 'index.html' else None), uid='u1')
        w = await pg.evaluate('[document.documentElement.scrollWidth,document.documentElement.clientWidth]')
        check(w[0] <= w[1], f'{path} at 320px: no sideways scroll {w}'); await R.close(pg)


async def alien(R):
    async def flow(lang):
        pg = await R.page('xeno-' + lang, 'nuikatsu.html', fake='sub', uid='u1', seed=R0.SUB_SEED, ls={'18trip-lang': lang})
        dlg = []; pg.on('dialog', lambda d: dlg.append(d.message)); st = {}
        for _ in range(3): await tap(pg, '#map .bun .bun-b')
        await pg.wait_for_timeout(400); st['alien'] = await pg.evaluate(XENO)
        await tap(pg, '#chips [data-r=nikuman]'); st['region'] = await pg.evaluate(XENO); await tap(pg, '#allBtn')
        await tap(pg, '[data-like=x1]'); await pg.wait_for_timeout(200); st['like'] = await pg.evaluate(XENO)
        await tap(pg, '#newBtn'); st['form'] = await pg.evaluate(XENO)
        await tap(pg, '#saveBtn'); st['empty toast'] = await pg.inner_text('#toast')
        await pg.locator('#form [name=region]').select_option('glass'); await pg.locator('#form [name=name]').fill('유리 해변 123')
        await tap(pg, '#saveBtn'); await pg.wait_for_timeout(300); st['post'] = await pg.evaluate(XENO); st['post toast'] = await pg.inner_text('#toast')
        pid = await pg.evaluate("[...document.querySelectorAll('[data-del]')].map(b=>b.dataset.del)[0]")
        await tap(pg, f'[data-del="{pid}"]'); await pg.wait_for_timeout(200); st['confirm'] = dlg[:]
        await tap(pg, '#langBtn'); st['back'] = await pg.evaluate(SCAN); st['button'] = await pg.inner_text('#langBtn')
        st['errs'] = pg.errs; await R.close(pg); return st
    ko, ja = await flow('ko'), await flow('ja')
    for k in ['alien', 'region', 'like', 'form', 'empty toast', 'post', 'post toast', 'confirm']:
        check(ko[k] == ja[k], f'alien {k}: same alien text in Japanese and Korean pages')
    check(ja['button'] == '👽 宇宙人語にする', f"alien: language button in Japanese {ja['button']!r}")
    check(leftover(ja['back']) == [], f"alien → Japanese: no Korean left {leftover(ja['back'])}")
    check(ko['errs'] == [] and ja['errs'] == [], f"alien: no page errors {ko['errs']} {ja['errs']}")


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/i18n-check'
    srv = R0.serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--font-render-hinting=none'])
        R = R0.Run(b, out)
        await langs(b); await japanese(R); await alien(R)
        await b.close()
    srv.shutdown()
    print('FAILS:', len(fails)); sys.exit(1 if fails else 0)

asyncio.run(main())
