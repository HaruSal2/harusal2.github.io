"""로그인·로그아웃과 이 브라우저 기록 점검.

  python3 tests/logout_check.py

로그인 중엔 계정 기록을 이 브라우저(localStorage)에도 복사해 두는데, 로그아웃하면 그 복사본이 화면과 브라우저에서
사라져야 한다. 로그인하지 않고 쓰는 사람의 기록은 그대로 남아야 한다. 가짜 Firebase 의 fakeAuthLive 로 진짜처럼 로그인·로그아웃한다.
"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PORT', '8817')
import regress as R0  # noqa: E402
from regress import tap  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

LK = '18trip-stampbook-v1'
fails = []


def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)


async def total(pg):   # 머리의 'N / M곳 방문' 의 N
    return int((await pg.inner_text('#total')).split('/')[0].strip())


async def local(pg):
    return await pg.evaluate(f"JSON.parse(localStorage.getItem('{LK}')||'null')")


async def account(pg, uid='u1'):
    return await pg.evaluate(f"Object.keys(window.__mainStore).filter(k=>k.startsWith('users/{uid}/items/v_'))")


async def login(pg):
    await tap(pg, '#acct [data-auth=in]'); await pg.wait_for_timeout(400)


async def logout(pg):
    await tap(pg, '#acct [data-auth=out]'); await pg.wait_for_timeout(400)


async def stamp(pg):   # 아침반 첫 장소에 도장
    await tap(pg, 'button[aria-label$="방문 체크"]'); await pg.wait_for_timeout(200)


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/logout-check'
    srv = R0.serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        R = R0.Run(b, out)
        live = {'fakeAuthLive': '1'}

        # A. 손님으로 찍고 → 빈 계정에 로그인(옮겨짐) → 로그아웃하면 사라짐 → 새로고침해도 없음 → 다시 로그인하면 돌아옴
        pg = await R.page('A', 'index.html', fake='main', mainseed=R0.MAIN_SEED, ls=live)
        await stamp(pg)
        check(await total(pg) == 1 and (await local(pg)).get('owner') is None, 'A guest: stamp is kept in this browser as guest record')
        await login(pg)
        check(len(await account(pg)) == 1 and await total(pg) == 1, 'A login to empty account: guest record moved to the account')
        check((await local(pg)).get('owner') == 'u1', 'A login: browser copy is tagged with the account')
        await logout(pg)
        check(await total(pg) == 0, 'A logout: visit records disappear from the screen')
        check(await local(pg) is None, 'A logout: account copy removed from this browser')
        await pg.evaluate("location.hash='timeline'"); await pg.wait_for_timeout(300)
        check('메리켄' not in await pg.inner_text('main'), 'A logout: visit timeline is empty')
        await pg.reload(); await pg.wait_for_timeout(800)
        check(await total(pg) == 0, 'A reload after logout: still empty')
        await login(pg)
        check(await total(pg) == 1, 'A login again: records come back from the account')
        check(pg.errs == [], f'A no page errors {pg.errs}'); await R.close(pg)

        # B. 예전 버전이 남긴 복사본(owner 표시 없음) + 로그인된 상태 → 로그아웃하면 사라짐
        seed = dict(R0.MAIN_SEED, **R0.LOGGED_ITEMS)
        legacy = {}
        pg0 = await R.page('B0', 'index.html', fake='main', uid='u1', mainseed=seed)
        legacy = await local(pg0); await R.close(pg0)
        legacy.pop('owner', None)
        n_acc = len([k for k in R0.LOGGED_ITEMS if '/items/v_' in k])
        pg = await R.page('B', 'index.html', fake='main', uid='u1', mainseed=seed, ls=dict(live, **{LK: json.dumps(legacy)}))
        check(await total(pg) >= 1 and (await local(pg)).get('owner') == 'u1', f'B logged in with old copy: account records shown and tagged ({n_acc} in account)')
        await logout(pg)
        check(await total(pg) == 0 and await local(pg) is None, 'B logout: old-version copy removed too')
        check(len(await account(pg)) == n_acc, 'B logout: nothing deleted from the account')
        check(pg.errs == [], f'B no page errors {pg.errs}'); await R.close(pg)

        # C. 로그인이 풀린 채로 열기: 계정 복사본은 지움
        tagged = dict(legacy, owner='u1')
        pg = await R.page('C', 'index.html', fake='main', mainseed=seed, ls=dict(live, **{LK: json.dumps(tagged)}))
        check(await total(pg) == 0 and await local(pg) is None, 'C opened while logged out: leftover account copy removed')
        check(pg.errs == [], f'C no page errors {pg.errs}'); await R.close(pg)

        # D. 다른 계정의 복사본이 남은 채 다른 계정(빈 계정)으로 로그인: 옮기지 않음
        pg = await R.page('D', 'index.html', fake='main', mainseed=seed, ls=dict(live, fakeSignInUid='u2', **{LK: json.dumps(dict(legacy, owner='u1'))}))
        await login(pg)
        check(len(await account(pg, 'u2')) == 0 and await total(pg) == 0, "D other account: u1's copy is not uploaded into u2, screen shows u2 (empty)")
        check(pg.errs == [], f'D no page errors {pg.errs}'); await R.close(pg)

        # E. 로그인하지 않고만 쓰는 사람: 새로고침해도 그대로
        pg = await R.page('E', 'index.html', fake='main', mainseed=R0.MAIN_SEED, ls=live)
        await stamp(pg); await pg.reload(); await pg.wait_for_timeout(800)
        check(await total(pg) == 1, 'E guest only: record survives reload')
        check(pg.errs == [], f'E no page errors {pg.errs}'); await R.close(pg)
        await b.close()
    srv.shutdown()
    print('FAILS:', len(fails)); sys.exit(1 if fails else 0)

asyncio.run(main())
