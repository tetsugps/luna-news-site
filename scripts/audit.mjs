// サイト監査レポート（読み取り専用）: node scripts/audit.mjs
// ページ・画像の容量、記事の分布、鮮度を表示する。合否判定は check.mjs 側。
import fs from 'node:fs';
import path from 'node:path';
import { articles as guides } from '../content.mjs';
import { reelArticles } from '../reel-articles.mjs';

const articles = [...reelArticles, ...guides];
const root = path.resolve('dist');
const walk = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(root).map(f => ({ f, size: fs.statSync(f).size }));
const kb = n => `${(n / 1024).toFixed(0)}KB`;
const mb = n => `${(n / 1048576).toFixed(1)}MB`;
const sum = list => list.reduce((a, x) => a + x.size, 0);

const html = files.filter(x => x.f.endsWith('.html'));
const imgs = files.filter(x => /\.(jpe?g|png|svg)$/i.test(x.f));
console.log(`HTML ${html.length} ページ / 合計 ${kb(sum(html))} / 最大 ${kb(Math.max(...html.map(x => x.size)))}`);
for (const x of [...html].sort((a, b) => b.size - a.size).slice(0, 3))
  console.log(`  大きいページ: ${path.relative(root, x.f)} ${kb(x.size)}`);
console.log(`画像 ${imgs.length} 点 / 合計 ${mb(sum(imgs))}`);
for (const dir of ['assets/reels', 'assets/reels-thumb']) {
  const list = imgs.filter(x => x.f.includes(dir.replace('/', path.sep) + path.sep));
  if (list.length) console.log(`  ${dir}: ${list.length} 点 ${mb(sum(list))}（平均 ${kb(sum(list) / list.length)}）`);
}
const byCat = {}, byMonth = {};
for (const a of articles) {
  byCat[a.category] = (byCat[a.category] || 0) + 1;
  byMonth[a.published.slice(0, 7)] = (byMonth[a.published.slice(0, 7)] || 0) + 1;
}
console.log(`記事 ${articles.length} 本（リール ${reelArticles.length} / ガイド ${guides.length}）`);
console.log('  カテゴリ: ' + Object.entries(byCat).sort((a, b) => b[1] - a[1])
  .map(([k, v]) => `${k} ${v}`).join(' / '));
console.log('  公開月: ' + Object.entries(byMonth).sort().map(([k, v]) => `${k} ${v}`).join(' / '));
const newest = articles.map(a => a.published).sort().at(-1);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tokyo' });
const age = Math.round((new Date(today) - new Date(newest)) / 86400000);
console.log(`最新記事: ${newest}（今日 ${today} から ${age} 日前）`);
if (age > 7) console.log('WARN: 最新記事から7日以上経過しています');
const noThumb = reelArticles.filter(a => !fs.existsSync(path.join('assets/reels-thumb', `${a.reel.id}.jpg`)));
if (noThumb.length) console.log(`WARN: サムネイル未生成 ${noThumb.length} 点（python3 scripts/make-thumbs.py）`);

for (const x of html) {
  const desc = fs.readFileSync(x.f, 'utf8').match(/<meta name="description" content="([^"]+)">/)?.[1];
  if (desc && desc.length < 30)
    console.log(`WARN: description が短い (${desc.length}字): ${path.relative(root, x.f)}`);
}
