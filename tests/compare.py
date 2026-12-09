"""두 번의 회귀 테스트 결과를 비교한다.  python3 tests/compare.py BEFORE AFTER

장면마다 화면 HTML·입력값·저장 호출·localStorage·오류·요소별 계산 스타일이 완전히 같은지 보고,
화면 PNG 는 픽셀을 비교한다. 픽셀 차이는 렌더링 잡음일 수 있어 경고로만 알리고 눈으로 확인한다."""
import gzip, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from regress_props import PROPS
from PIL import Image, ImageChops

a, b = sys.argv[1], sys.argv[2]
bad = minor = warn = total = 0


def show(scene, f, k, va, vb):
    va, vb = json.dumps(va, ensure_ascii=False), json.dumps(vb, ensure_ascii=False)
    i = next((i for i in range(min(len(va), len(vb))) if va[i] != vb[i]), min(len(va), len(vb)))
    print(f'DIFF {scene}/{f} [{k}] @{i}\n   before: …{va[max(0, i - 120):i + 160]}\n   after : …{vb[max(0, i - 120):i + 160]}')


for scene in sorted(os.listdir(a)):
    for f in sorted(os.listdir(os.path.join(a, scene))):
        pa, pb = os.path.join(a, scene, f), os.path.join(b, scene, f)
        if not os.path.exists(pb):
            print('MISSING', scene, f); bad += 1; continue
        if f.endswith('.json.gz'):
            total += 1
            ja, jb = json.load(gzip.open(pa, 'rt')), json.load(gzip.open(pb, 'rt'))
            for k in sorted(set(ja) | set(jb)):
                if ja.get(k) == jb.get(k):
                    continue
                bad += 1
                if k == 'styles':
                    sa, sb = ja[k], jb[k]
                    if len(sa) != len(sb):
                        print(f'DIFF {scene}/{f} [styles] element count {len(sa)} -> {len(sb)}')
                    shown = 0
                    for x, y in zip(sa, sb):
                        if x != y and shown < 4:
                            shown += 1
                            ta, tb = x.split('\t'), y.split('\t')
                            print(f'DIFF {scene}/{f} [styles] {ta[0]}  vs  {tb[0]}')
                            for part_a, part_b in zip(ta[1:], tb[1:]):
                                pa_, pb_ = part_a.split('|'), part_b.split('|')
                                for n_, (u, v) in enumerate(zip(pa_, pb_)):
                                    if u != v:
                                        print(f'      {PROPS[n_ % len(PROPS)] if n_ < len(PROPS) else n_}: {u!r} -> {v!r}')
                else:
                    show(scene, f, k, ja.get(k), jb.get(k))
        elif f.endswith('.png'):
            ia, ib = Image.open(pa).convert('RGB'), Image.open(pb).convert('RGB')
            if ia.size != ib.size:
                print('SIZE', scene, f, ia.size, ib.size); bad += 1; continue
            d = ImageChops.difference(ia, ib)
            box = d.getbbox()
            if box:
                g = d.convert('L')
                strong = sum(g.point(lambda v: 255 if v > 64 else 0).histogram()[255:])
                n = sum(g.histogram()[1:])
                if strong > 40:
                    print(f'PIXELS {scene}/{f} {n}px (strong {strong}) in {box}'); warn += 1
                else:
                    minor += 1
for scene in sorted(os.listdir(b)):
    if not os.path.exists(os.path.join(a, scene)):
        print('EXTRA scene', scene)
print(f'checkpoints {total}, problems {bad}, pixel warnings {warn} (눈으로 확인), minor pixel noise {minor}')
sys.exit(1 if bad else 0)
