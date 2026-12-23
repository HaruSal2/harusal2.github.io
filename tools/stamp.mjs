// 배포할 때 사이트 파일 주소 뒤에 ?v=버전 을 붙인다. publish.yml 이 공개 저장소로 복사하기 직전에 돌린다.
// 브라우저가 파일을 10분쯤 저장해 두기 때문에, 업데이트 직후 새 파일과 옛 파일이 섞여 화면이 깨지는 것을 막는다.
// 원본 저장소의 파일에는 붙이지 않는다.   node tools/stamp.mjs 버전 [폴더]
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const [ver, root = '.'] = process.argv.slice(2);
if (!/^[0-9a-z]{4,40}$/.test(ver || '')) { console.error('버전이 없거나 이상합니다:', ver); process.exit(1); }
const Q = `?v=${ver}`;
// 버전을 붙일 사이트들과, 적어도 이만큼은 붙어야 한다는 수. 스탬프북(.)과 TRPG 책장(log)은 서로 다른 페이지 묶음이다
const SITES = [['.', 50], ['log', 40]];

const HTML = /((?:src|href)=")((?!https?:|\/\/)[^"?#]+\.(?:js|css))(")/g;
const JS = /((?:\bfrom\s*|\bimport\s*\(?\s*)['"])(\.{1,2}\/[^'"?]+\.js)(['"])/g;
const CSS = /(url\(['"]?)(\.{1,2}\/[^'")?]+)(['"]?\))/g;
function stamp(site, least) {
  const dir = join(root, site), ls = (d, ext) => readdirSync(join(dir, d), {recursive: true}).filter(f => f.endsWith(ext)).map(f => join(d, f));
  const html = readdirSync(dir).filter(f => f.endsWith('.html')), js = ls('js', '.js'), css = ls('css', '.css');
  let n = 0;
  const run = (files, re) => { for (const f of files) {
    const p = join(dir, f), a = readFileSync(p, 'utf8');
    const b = a.replace(re, (m, x, u, y) => { n++; return x + u + Q + y; });
    if (b !== a) writeFileSync(p, b);
  } };
  run(html, HTML); run(js, JS); run(css, CSS);

  // 하나라도 빠지면 같은 파일이 두 번 불려서 화면이 깨지므로, 남은 게 있으면 배포를 멈춘다
  const left = [];
  for (const f of html) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(HTML)) left.push(`${f}: ${m[2]}`);
  for (const f of js) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/['"`](\.{1,2}\/[^'"`]*\.js)['"`]/g)) left.push(`${f}: ${m[1]}`);
  if (left.length || n < least) { console.error(`${site}: 버전 표시가 빠진 곳 (붙인 수 ${n}):`, left); process.exit(1); }
  console.log(`${site}: 버전 ${ver} ${n}곳에 붙임`);
}
for (const [site, least] of SITES) stamp(site, least);
