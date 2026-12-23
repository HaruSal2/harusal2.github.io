"""👥 페어 연수 타임라인 점검: 화면을 눌러 가며 저장된 내용을 하나씩 확인한다.

  python3 tests/pair_check.py [화면 저장 폴더]

가짜 Firebase(tests/fakes)는 firestore.rules 의 rooms 규칙(tests/fakes/rules-rooms.js)으로 읽고 쓰기를 검사하므로,
규칙이 거절할 쓰기를 화면이 하면 여기서 실패한다. 막혀야 하는 요청(남의 방 고치기 등)도 직접 보내 본다.
"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PORT', '8815')
import regress as R0  # noqa: E402
from regress import NOW, DAY, MAIN_SEED, LOGGED_ITEMS, tap  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/pair_check'
from regress import PAIR_CODE as CODE, PAIR_ROOMS as ROOMS  # noqa: E402
SEED = dict(MAIN_SEED, **LOGGED_ITEMS, **ROOMS)
fails = []


def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg, flush=True)
    if not cond:
        fails.append(msg)


async def store(pg, path=None):
    s = await pg.evaluate('JSON.parse(JSON.stringify(window.__mainStore))')
    return s.get(path) if path else s


async def text(pg, sel='#view'):
    return await pg.locator(sel).inner_text()


async def settle(pg, ms=250):
    await pg.wait_for_timeout(ms)


async def shot(pg, name, full=False):
    os.makedirs(OUT, exist_ok=True)
    await pg.screenshot(path=os.path.join(OUT, name + '.png'), full_page=full, animations='disabled', caret='hide')


async def api(pg, js):
    """페이지 안에서 st.FB(가짜) 로 직접 요청. 결과: 'ok' 또는 오류 코드"""
    return await pg.evaluate('async()=>{try{await (' + js + ');return "ok"}catch(e){return (e&&e.code)||String(e)}}')


async def owner_flow(R):
    pg = await R.page('pair-owner', 'index.html#pair', fake='main', uid='u1', mainseed=SEED)
    await settle(pg, 500)
    t = await text(pg)
    check('고베 2박 3일' in t and '하루 · 데이' in t and '방장' in t, 'room list shows my room with members')
    check('요코하마 당일치기' not in t, 'room list hides rooms I am not in')
    tabs = await text(pg, '#tabs')
    check('페어 연수 타임라인 1' in tabs.replace('\n', ' '), 'tab shows emoji label and room count: ' + tabs.replace('\n', ' | '))
    await shot(pg, '01-list', True)

    await tap(pg, f'[data-room={CODE}]')
    await settle(pg, 400)
    t = await text(pg)
    check('1일차 · 12월 7일 (월)' in t and '2일차 · 12월 8일 (화)' in t, 'day labels with 일차')
    check('바람이 셌다' in t and 'K7MP-Q2XA' in t, 'others memo and code shown')
    check(await pg.evaluate("sessionStorage.getItem('18trip-pair-room')") == 'u1:' + CODE, 'remembers open room for refresh (per account)')
    await shot(pg, '02-room', True)

    # 나도 찍기 (방에서 직접 적은 곳 → 내 스탬프북엔 안 찍힘)
    await tap(pg, '[data-pi=rx1] [data-pq=stampme]')
    await settle(pg)
    it = await store(pg, f'rooms/{CODE}/items/rx1')
    check(it['by'] == ['u2', 'u1'], 'stamp-me adds only me: ' + str(it['by']))
    check(not await store(pg, 'users/u1/items/v_rx1'), 'room-only place is not mirrored to my stampbook')

    # 내 한마디, 날짜
    await pg.locator('#pm-k1').fill('다음엔 밤에')
    await pg.locator('#pm-k1').press('Tab')
    await settle(pg)
    check((await store(pg, f'rooms/{CODE}/items/k1'))['memos'] == {'u2': '바람이 셌다', 'u1': '다음엔 밤에'}, 'memo saved under my uid only')
    await pg.locator('#pd-k1').fill('2026-12-08')
    await pg.locator('#pd-k1').dispatch_event('change')
    await settle(pg)
    check((await store(pg, f'rooms/{CODE}/items/k1'))['d'] == '2026-12-08', 'shared date changed')

    # 장소 찍기: 검색 → 공식 장소 (내 스탬프북에도)
    await tap(pg, '[data-pq=pick]')
    await settle(pg, 150)
    check('내 스탬프북에서 최근에 찍은 곳' in await text(pg, '#dlg'), 'pick dialog starts with my recent visits')
    await tap(pg, '#pqPick [data-pc=asa]')
    await settle(pg, 100)
    heads = await pg.locator('#pqList .pick-trip').all_text_contents()
    check(any('고베 (1장)' in h for h in heads) and any('고베 (5장)' in h for h in heads) and len(set(heads)) == len(heads), f'pick list tells trips with the same name apart {heads[:3]}')
    await pg.locator('#pqPick [name=q]').fill('엔젤')
    await settle(pg, 100)
    await shot(pg, '03-pick')
    await tap(pg, '#pqList [data-pick=h4]')
    await settle(pg)
    it = await store(pg, f'rooms/{CODE}/items/h4')
    check(it and it['by'] == ['u1'] and it['d'] == '2026-12-09' and it['cls'] == 'hiru' and it['dest'] == '쇼도시마 · 메인 스토리', 'picked place stamped with default day: ' + json.dumps(it, ensure_ascii=False)[:160])
    v = await store(pg, 'users/u1/items/v_h4')
    check(v and v['d'] == '2026-12-09', 'official place mirrored to my stampbook')
    check(await pg.locator('#pqList [data-pick=h4][disabled]').count() == 1, 'picked place marked in list')
    # 직접 적기
    await pg.locator('#pqPick summary').click()
    await pg.locator('#pqPick [name=ko]').fill('바닷가 벤치')
    await pg.locator('#pqPick [name=area]').fill('메리켄')
    await pg.locator('#pqPick [name=ko]').press('Enter')
    await settle(pg)
    s = await store(pg)
    mine = [k for k, x in s.items() if k.startswith(f'rooms/{CODE}/items/r') and x.get('ko') == '바닷가 벤치']
    check(len(mine) == 1 and s[mine[0]]['dest'] == '' and s[mine[0]]['cls'] == '', 'direct place stamped')
    # 반별 목록: 저녁반을 누르면 연수지별로, 찍어도 목록 유지, 검색하면 반 고르기가 풀리고, 다시 누르면 처음으로
    await tap(pg, '#pqPick [data-pc=yu]')
    await settle(pg, 100)
    lst = await text(pg, '#pqList')
    check('벳푸 · 사루시마 · 메인 스토리' in lst and await pg.locator('#pqList [data-pick=m3a]').count() == 1
          and await pg.locator('#pqPick [data-pc=yu][aria-pressed=true]').count() == 1, 'class chip lists places grouped by trip')
    await shot(pg, '03b-pick-class')
    await tap(pg, '#pqList [data-pick=m3a]')
    await settle(pg)
    it = await store(pg, f'rooms/{CODE}/items/m3a')
    check(it and it['cls'] == 'yu' and it['by'] == ['u1'], 'stamped from class list')
    check(await pg.locator('#pqList [data-pick=m3a][disabled]').count() == 1 and await pg.locator('#pqPick [data-pc=yu][aria-pressed=true]').count() == 1, 'class list stays after stamping')
    await pg.locator('#pqPick [name=q]').fill('엔젤')
    await settle(pg, 100)
    check(await pg.locator('#pqPick [data-pc][aria-pressed=true]').count() == 0 and await pg.locator('#pqList [data-pick=h4]').count() == 1, 'typing a search releases the class chip')
    await pg.locator('#pqPick [name=q]').fill('')
    await tap(pg, '#pqPick [data-pc=hama]')
    await settle(pg, 50)
    check('요코하마' in await text(pg, '#pqList'), 'hama chip lists yokohama places')
    await tap(pg, '#pqPick [data-pc=hama]')
    await settle(pg, 50)
    check('최근에 찍은 곳' in await text(pg, '#pqList'), 'pressing the chip again returns to recent places')
    await tap(pg, '#dlg [data-close]')
    await settle(pg)
    await shot(pg, '04-room-more', True)

    # 도장 빼기: 나 혼자 찍은 곳은 문서가 지워지고 내 스탬프북은 그대로
    await tap(pg, '[data-pi=h4] [data-pq=unstamp]')
    await settle(pg)
    check(not await store(pg, f'rooms/{CODE}/items/h4') and await store(pg, 'users/u1/items/v_h4'), 'unstamp alone deletes item, keeps my stampbook')
    # 같이 찍은 곳에서 빼면 내 도장·한마디만
    await tap(pg, '[data-pi=k1] [data-pq=unstamp]')
    await settle(pg)
    it = await store(pg, f'rooms/{CODE}/items/k1')
    check(it['by'] == ['u2'] and it['memos'] == {'u2': '바람이 셌다'}, 'unstamp shared removes my stamp and memo only')
    await tap(pg, '#toast-undo')
    await settle(pg, 400)
    it = await store(pg, f'rooms/{CODE}/items/k1')
    check(it['by'] == ['u2', 'u1'] and it['memos'].get('u1') == '다음엔 밤에', 'undo restores stamp and memo')

    # 가져오기: 방 기간(12/7~9) 안의 내 기록이 없으면 안내
    await tap(pg, '[data-pq=import]')
    await settle(pg, 150)
    # 방 기간(12/7~9) 안의 내 기록만: 아까 찍었다 뺀 엔젤 로드(12/9, 내 스탬프북에 남음)는 골라 둔 채로, 5월·11월 기록은 안 보임
    ids = await pg.locator('#pqImport [name=pid]').evaluate_all('a=>a.map(x=>x.value+(x.checked?"*":""))')
    check(ids == ['h4*'], 'import: only my visits inside the period, preselected: ' + str(ids))
    await tap(pg, '#dlg [data-close]')

    # 설정: 기간 지우기·이름·잠금·닉네임 → 가져오기 다시
    await tap(pg, '[data-pq=settings]')
    await settle(pg, 150)
    await shot(pg, '05-settings')
    f = pg.locator('#pqEdit')
    await f.locator('[name=name]').fill('고베 2박 3일 (수정)')
    await f.locator('[name=start]').fill('')
    await f.locator('[name=end]').fill('')
    await f.locator('[name=locked]').check()
    await f.locator('[name=nick]').fill('하루짱')
    await tap(pg, '#pqEdit [type=submit]')
    await settle(pg)
    r = await store(pg, f'rooms/{CODE}')
    check(r['name'] == '고베 2박 3일 (수정)' and r['start'] == '' and r['locked'] is True and r['nicks'] == {'u1': '하루짱', 'u2': '데이'}, 'owner edit saved: ' + json.dumps(r, ensure_ascii=False)[:200])
    await tap(pg, '[data-pq=import]')
    await settle(pg, 150)
    ids = await pg.locator('#pqImport [name=pid]').evaluate_all('a=>a.map(x=>x.value)')
    check(sorted(ids) == ['h4', 's_a1'], 'import without period lists all my visits not stamped by me here: ' + str(ids))
    check(await pg.locator('#pqImport [name=pid]:checked').count() == 0, 'import: nothing preselected without a period')
    await pg.locator('#pqImport [value=s_a1]').check()
    await tap(pg, '#dlg [type=submit]')
    await settle(pg)
    it = await store(pg, f'rooms/{CODE}/items/s_a1')
    check(it and it['d'] == '2026-11-20' and it['dest'] == '연수지 제보' and it['memos'] == {}, 'import stamps with my date, no memo')

    # 초대 문구
    await tap(pg, '[data-pq=invite]')
    await settle(pg, 150)
    inv = await pg.locator('#pqInv').input_value()
    check(f'#join={CODE}' in inv and 'K7MP-Q2XA' in inv, 'invite text has code and link')
    check('잠겨 있어서' in await text(pg, '#dlg'), 'invite warns room is locked')
    await shot(pg, '06-invite')
    await tap(pg, '#dlg [data-close]')

    # 내보내기 → '나간 주임'
    await tap(pg, '[data-pq=settings]')
    await settle(pg, 150)
    await tap(pg, '[data-kick=u2]')
    await settle(pg, 400)
    r = await store(pg, f'rooms/{CODE}')
    check(r['members'] == ['u1'] and 'u2' not in r['nicks'], 'kick removes member and nick')
    check('나간 주임' in await text(pg), 'kicked member stamps shown as 나간 주임')

    # 타임라인 이미지
    await tap(pg, '[data-pq=img]')
    await pg.wait_for_timeout(1500)
    check(await pg.locator('#tlImg').count() == 1 and 'pair' in (await pg.locator('#dlg a[download]').get_attribute('download')), 'image dialog for pair timeline')
    src = await pg.locator('#tlImg').get_attribute('src')
    png = await pg.evaluate("async u=>{const b=await (await fetch(u)).blob();const r=new FileReader();return await new Promise(ok=>{r.onload=()=>ok(r.result);r.readAsDataURL(b)})}", src)
    import base64
    with open(os.path.join(OUT, '07-image.png'), 'wb') as fh:
        fh.write(base64.b64decode(png.split(',', 1)[1]))
    await tap(pg, '#dlg [data-close]')

    # 막혀야 하는 요청들 (규칙)
    check(await api(pg, "window.__fb.update('rooms/JNPQ3456',{name:'남의 방'})") == 'permission-denied', 'cannot edit a room I am not in')
    check(await api(pg, f"window.__fb.update('rooms/{CODE}/items/k1',{{by:window.__fb.ops.union('u9')}})") == 'permission-denied', 'cannot add someone else stamp')
    check(await api(pg, f"window.__fb.update('rooms/{CODE}/items/k1',{{'memos.u2':'가짜'}})") == 'permission-denied', 'cannot edit someone else memo')
    check(await api(pg, f"window.__fb.update('rooms/{CODE}/items/k1',{{ko:'이름 바꾸기'}})") == 'permission-denied', 'cannot rename a stamped place')
    check(await api(pg, f"window.__fb.update('rooms/{CODE}',{{owner:'u2'}})") == 'permission-denied', 'cannot change owner')
    check(await api(pg, "window.__fb.has('rooms','members','u3')") == 'permission-denied', 'cannot list other people rooms')
    check(await api(pg, "window.__fb.set('rooms/JNPQ3456',{name:'x',owner:'u1',members:['u1'],nicks:{u1:'a'},start:'',end:'',locked:false,at:window.__fb.ops.now()})") == 'permission-denied', 'cannot overwrite an existing room')
    check(await api(pg, "window.__fb.set('rooms/abc',{name:'x',owner:'u1',members:['u1'],nicks:{u1:'a'},start:'',end:'',locked:false,at:window.__fb.ops.now()})") == 'permission-denied', 'room code format enforced')

    # 방 삭제
    await tap(pg, '[data-pq=settings]')
    await settle(pg, 150)
    await tap(pg, '[data-pq=delete]')
    await settle(pg, 500)
    s = await store(pg)
    check(not any(k.startswith(f'rooms/{CODE}') for k in s), 'delete removes room and all items')
    check('아직 들어간 방이 없어요' in await text(pg), 'back to empty list after delete')
    check(await pg.evaluate("sessionStorage.getItem('18trip-pair-room')") is None, 'forgets deleted room')

    # 방 만들기 → 바로 초대 창
    await tap(pg, '[data-pq=new]')
    await settle(pg, 150)
    await pg.locator('#pqNew [name=name]').fill('하코다테 야경')
    await pg.locator('#pqNew [name=start]').fill('2026-12-20')
    await pg.locator('#pqNew [name=end]').fill('2026-12-19')
    await pg.locator('#pqNew [name=nick]').fill('하루')
    await tap(pg, '#dlg [type=submit]')
    await settle(pg, 150)
    check('빨라요' in await text(pg, '#toast'), 'rejects end before start')
    await pg.locator('#pqNew [name=end]').fill('2026-12-22')
    await pg.locator('#pqNew [name=nick]').fill('하루')
    await tap(pg, '#dlg [type=submit]')
    await settle(pg, 600)
    s = await store(pg)
    new = [k for k in s if k.startswith('rooms/') and k.count('/') == 1 and s[k].get('name') == '하코다테 야경']
    check(len(new) == 1 and s[new[0]]['owner'] == 'u1' and s[new[0]]['members'] == ['u1'] and s[new[0]]['nicks'] == {'u1': '하루'}, 'room created: ' + str(new))
    check(await pg.locator('#pqInv').count() == 1, 'invite dialog opens right after create')
    check(await pg.evaluate("localStorage.getItem('18trip-nick')") == '하루', 'nickname remembered')
    await shot(pg, '08-created')
    errs = [e for e in pg.errs if 'firebasejs' not in e]
    check(not errs, 'no page errors: ' + str(errs[:3]))
    await R.close(pg)


async def join_flow(R):
    # 초대 링크로 처음 온 사람: 로그인 전 → 안내, 로그인 후 → 참가 창
    pg = await R.page('pair-guest', 'index.html#join=JNPQ3456', fake='main', mainseed=SEED)
    await settle(pg, 400)
    t = await text(pg)
    check('JNPQ-3456' in t and '로그인' in t, 'guest sees invite code and login prompt')
    check(await pg.evaluate('location.hash') == '#pair', 'code removed from address bar')
    await shot(pg, '10-guest-invite', True)
    await R.close(pg)

    pg = await R.page('pair-join', 'index.html#join=JNPQ3456', fake='main', uid='u2', mainseed=SEED)
    await settle(pg, 600)
    check(await pg.locator('#pqJoin').count() == 1 and '요코하마 당일치기' in await text(pg, '#dlg'), 'logged-in invite opens join preview')
    await shot(pg, '11-join')
    await pg.locator('#pqJoin [name=nick]').fill('데이')
    await tap(pg, '#dlg [type=submit]')
    await settle(pg, 500)
    r = await store(pg, 'rooms/JNPQ3456')
    check(r['members'] == ['u3', 'u2'] and r['nicks'] == {'u3': '나기', 'u2': '데이'}, 'joined: ' + json.dumps(r, ensure_ascii=False)[:120])
    check('요코하마 당일치기' in await text(pg) and '장소 찍기' in await text(pg), 'room opened after join')
    # 찍고, 내 도장 지우며 나가기
    await tap(pg, '[data-pq=pick]')
    await pg.locator('#pqPick [name=q]').fill('랜드마크')
    await settle(pg, 100)
    await tap(pg, '#pqList [data-pick=hm1]')
    await settle(pg)
    check(bool(await store(pg, 'rooms/JNPQ3456/items/hm1')), 'member stamped')
    await tap(pg, '#dlg [data-close]')
    await tap(pg, '[data-pq=settings]')
    await settle(pg, 150)
    check(await pg.locator('#pqNick').count() == 1 and await pg.locator('[data-pq=delete]').count() == 0, 'member settings: nickname + leave only')
    await pg.locator('#pqWipe').check()
    await tap(pg, '[data-pq=leave]')
    await settle(pg, 600)
    r = await store(pg, 'rooms/JNPQ3456')
    check(r['members'] == ['u3'] and not await store(pg, 'rooms/JNPQ3456/items/hm1'), 'left room and wiped my stamps')
    check('요코하마 당일치기' not in await text(pg) and '내보냈' not in await text(pg, '#toast'), 'leaving does not show kicked notice')

    # 코드 입력 실패들
    for code, want in [('abc', '8자리'), ('ZZZZ-2222', '그런 방이 없어요'), ('LCKD-2222', '잠가 둔 방'), ('fvll6666', '모두 들어간 방')]:
        await tap(pg, '[data-pq=join]')
        await settle(pg, 100)
        await pg.locator('#pqFind [name=code]').fill(code)
        await tap(pg, '#dlg [type=submit]')
        await settle(pg, 300)
        m = await text(pg, '#pqMsg')
        check(want in m, f'join {code}: {m}')
        await tap(pg, '#dlg [data-close]')
    # 나간 방의 타임라인은 더는 못 읽는다
    check(await api(pg, "new Promise((ok,no)=>window.__fb.watch('rooms/JNPQ3456/items',()=>ok(),no))") == 'permission-denied', 'non-member cannot read timeline')
    errs = [e for e in pg.errs if 'firebasejs' not in e]
    check(not errs, 'no page errors: ' + str(errs[:3]))
    await R.close(pg)


async def kicked_flow(R):
    # 보고 있는 중에 방장이 나를 내보내면: 방이 닫히고 알림, 목록에서도 빠진다
    pg = await R.page('pair-kicked', 'index.html#pair', fake='main', uid='u2', mainseed=SEED)
    await settle(pg, 400)
    await tap(pg, f'[data-room={CODE}]')
    await settle(pg, 300)
    await tap(pg, '[data-pq=pick]')   # 창을 열어 둔 채로 내보내지면 창도 닫혀야 한다
    await settle(pg, 150)
    await pg.evaluate(f"(()=>{{const d=window.__mainStore['rooms/{CODE}'];d.members=['u1'];delete d.nicks.u2;window.__mainNotify('rooms/{CODE}')}})()")
    await settle(pg, 400)
    check(not await pg.evaluate("document.getElementById('dlg').open"), 'kicked: open room dialog closed')
    check('방이 사라졌거나 방장이 내보냈어요' in await text(pg, '#toast'), 'kicked: notice shown')
    t = await text(pg)
    check('고베 2박 3일' not in t and '아직 들어간 방이 없어요' in t, 'kicked: room closed and gone from list')
    # 방장이 방을 지우면 똑같이
    pg2 = await R.page('pair-deleted', 'index.html#pair', fake='main', uid='u2', mainseed=SEED)
    await settle(pg2, 400)
    await tap(pg2, f'[data-room={CODE}]')
    await settle(pg2, 300)
    await pg2.evaluate(f"(()=>{{delete window.__mainStore['rooms/{CODE}'];window.__mainNotify('rooms/{CODE}')}})()")
    await settle(pg2, 400)
    check('방이 사라졌거나' in await text(pg2, '#toast'), 'deleted: notice shown')
    # 새로고침하면 보던 방이 다시 열린다
    pg3 = await R.page('pair-reload', 'index.html#pair', fake='main', uid='u1', mainseed=SEED)
    await settle(pg3, 400)
    await tap(pg3, f'[data-room={CODE}]')
    await settle(pg3, 300)
    await pg3.reload()
    await settle(pg3, 700)
    check('바람이 셌다' in await text(pg3), 'reload reopens the room')
    for x in (pg, pg2, pg3):
        await R.close(x)


async def mobile_dark(R):
    pg = await R.page('pair-mobile', 'index.html#pair', fake='main', uid='u1', mainseed=SEED, vw=(390, 844), scheme='dark')
    await settle(pg, 400)
    await tap(pg, f'[data-room={CODE}]')
    await settle(pg, 400)
    await shot(pg, '20-mobile-dark', True)
    await tap(pg, '[data-pq=pick]')
    await settle(pg, 150)
    await shot(pg, '21-mobile-pick')
    await tap(pg, '#dlg [data-close]')
    await tap(pg, '[data-pq=settings]')
    await settle(pg, 150)
    await shot(pg, '22-mobile-settings')
    await R.close(pg)


async def sdk_flow(R):
    # 진짜 연결 코드(core/firebase.js)를 가짜 SDK 로: 방 만들기·찍기·목록이 SDK 함수로 제대로 가는지
    seed = R0.sdk_seed()
    seed.update(ROOMS)
    pg = await R.page('pair-sdk', 'index.html#pair', uid='u1', sdkseed=seed)
    await settle(pg, 600)
    check('고베 2박 3일' in await text(pg), 'sdk: room list via array-contains query')
    await tap(pg, f'[data-room={CODE}]')
    await settle(pg, 400)
    check('바람이 셌다' in await text(pg), 'sdk: room + items snapshots')
    await tap(pg, '[data-pq=pick]')
    await pg.locator('#pqPick [name=q]').fill('엔젤')
    await settle(pg, 100)
    await tap(pg, '#pqList [data-pick=h4]')
    await settle(pg, 300)
    d = await pg.evaluate(f"JSON.parse(JSON.stringify(window.__sdk.docs['rooms/{CODE}/items/h4']||null))")
    check(d and d['by'] == ['u1'] and d['at'] == '__TS__', 'sdk: stamp created with server time')
    await tap(pg, '#dlg [data-close]')
    await pg.locator('#pm-h4').fill('엔젤 로드 썰물')
    await pg.locator('#pm-h4').press('Tab')
    await settle(pg, 300)
    d = await pg.evaluate(f"window.__sdk.docs['rooms/{CODE}/items/h4'].memos")
    check(d == {'u1': '엔젤 로드 썰물'}, 'sdk: dotted memo update')
    await tap(pg, '[data-pi=h4] [data-pq=unstamp]')
    await settle(pg, 300)
    check(not await pg.evaluate(f"!!window.__sdk.docs['rooms/{CODE}/items/h4']"), 'sdk: unstamp deletes')
    await tap(pg, '[data-pq=list]')
    await tap(pg, '[data-pq=new]')
    await pg.locator('#pqNew [name=name]').fill('SDK 방')
    await pg.locator('#pqNew [name=nick]').fill('하루')
    await tap(pg, '#dlg [type=submit]')
    await settle(pg, 600)
    rooms = await pg.evaluate("Object.entries(window.__sdk.docs).filter(([k,v])=>/^rooms\\/[^/]+$/.test(k)&&v.name==='SDK 방').map(([k,v])=>[k,v.at,v.members])")
    check(len(rooms) == 1 and rooms[0][1] == '__TS__' and rooms[0][2] == ['u1'], 'sdk: room created ' + str(rooms))
    errs = [e for e in pg.errs if 'firebasejs' not in e]
    check(not errs, 'sdk: no page errors: ' + str(errs[:3]))
    await R.close(pg)


async def main():
    srv = R0.serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--font-render-hinting=none'])
        R = R0.Run(b, OUT)
        for fn in [owner_flow, join_flow, kicked_flow, mobile_dark, sdk_flow]:
            try:
                await fn(R)
            except Exception as e:
                check(False, f'{fn.__name__} crashed: {e!r}'[:400])
        await b.close()
    srv.shutdown()
    print('FAILS:', len(fails))
    for f in fails:
        print('  -', f)


if __name__ == '__main__':
    asyncio.run(main())
