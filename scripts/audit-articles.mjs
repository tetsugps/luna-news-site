// 記事品質監査レポート（読み取り専用）: node scripts/audit-articles.mjs
// タイトル/descriptionの重複・長さ、出典、カテゴリー、表記揺れを機械検出する。
// 事実内容の正誤は判定しない。WARNは編集判断の材料で、合否判定は check.mjs 側。
import { articles as guides } from '../content.mjs';
import { reelArticles } from '../reel-articles.mjs';

const articles = [...reelArticles, ...guides];
const text = a => [a.title, a.description, ...a.points, ...a.sections.flat(), a.caveat, a.correction || ''].join('\n');
const dup = f => {
  const m = new Map();
  for (const a of articles) m.set(f(a), [...(m.get(f(a)) || []), a.slug]);
  return [...m.entries()].filter(([, v]) => v.length > 1);
};
const warn = (label, list) => {
  console.log(`${label}: ${list.length}件`);
  for (const x of list) console.log(`  WARN ${x}`);
};

console.log(`記事 ${articles.length}本（リール ${reelArticles.length} / ガイド ${guides.length}）`);
warn('タイトル重複', dup(a => a.title).map(([k, v]) => `${v.join(', ')}「${k}」`));
warn('description重複', dup(a => a.description).map(([, v]) => v.join(', ')));
warn('slug重複', dup(a => a.slug).map(([k]) => k));
const tl = articles.map(a => a.title.length), dl = articles.map(a => a.description.length);
console.log(`タイトル長 ${Math.min(...tl)}〜${Math.max(...tl)}字 / description長 ${Math.min(...dl)}〜${Math.max(...dl)}字`);
warn('description 50字未満', articles.filter(a => a.description.length < 50)
  .map(a => `${a.slug} (${a.description.length}字)`));
warn('description 120字超', articles.filter(a => a.description.length > 120)
  .map(a => `${a.slug} (${a.description.length}字)`));

const byCat = {};
for (const a of articles) byCat[a.category] = (byCat[a.category] || 0) + 1;
console.log('カテゴリー: ' + Object.entries(byCat).sort((x, y) => y[1] - x[1])
  .map(([k, v]) => `${k} ${v}`).join(' / '));
warn('カテゴリーが1件のみ（統合・追加の検討対象）',
  Object.entries(byCat).filter(([, v]) => v === 1).map(([k]) => k));

const hosts = {};
let sourceTotal = 0;
for (const a of articles) for (const s of a.sources) {
  sourceTotal++;
  try { const h = new URL(s.url).hostname; hosts[h] = (hosts[h] || 0) + 1; }
  catch { hosts['(内部リンク)'] = (hosts['(内部リンク)'] || 0) + 1; }
}
console.log(`出典 ${sourceTotal}件 / ドメイン ${Object.keys(hosts).length}種 / 上位: ` +
  Object.entries(hosts).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${v}`).join(', '));
warn('出典が1件のみ（裏付け追加の検討対象）',
  articles.filter(a => a.sources.length === 1).map(a => a.slug));
warn('出典URLがhttpsでない/ASCIIでない',
  articles.flatMap(a => a.sources
    .filter(s => s.url.startsWith('http') && (!s.url.startsWith('https://') || /[^\x21-\x7e]/.test(s.url)))
    .map(s => `${a.slug} ${s.url}`)));
warn('出典URLがAMP版（正規URLへの差し替え検討）',
  articles.flatMap(a => a.sources.filter(s => /\/amp(\/|$|\?)/.test(s.url)).map(s => `${a.slug} ${s.url}`)));
warn('同一記事内の出典URL重複',
  articles.filter(a => new Set(a.sources.map(s => s.url)).size !== a.sources.length).map(a => a.slug));

warn('半角%表記（全角％に統一）',
  articles.filter(a => /\d%/.test(text(a))).map(a => a.slug));
warn('二重スペース/句読点の重なり',
  articles.filter(a => / {2,}|、。|。。|、、|「」|（）/.test(text(a))).map(a => a.slug));
warn('本文セクションが句点で終わらない',
  articles.filter(a => a.sections.some(s => !/[。！？]$/.test(s[1].trim()))).map(a => a.slug));
warn('descriptionが句点で終わらない',
  articles.filter(a => !/[。！？]$/.test(a.description)).map(a => a.slug));

const bodyChars = a => a.sections.map(s => s[1].length).reduce((x, y) => x + y, 0);
console.log(`本文文字数 ${Math.min(...articles.map(bodyChars))}〜${Math.max(...articles.map(bodyChars))}字`);
warn('本文500字未満（加筆は出典確認が前提）',
  articles.filter(a => bodyChars(a) < 500).map(a => `${a.slug} (${bodyChars(a)}字)`));
warn('読了時間と文字数の乖離（250字/分未満）',
  articles.filter(a => text(a).length / parseInt(a.read) < 250)
    .map(a => `${a.slug} ${text(a).length}字/${a.read}`));

// 似たタイトル（文字集合のJaccard 0.55超）
const normTitle = s => new Set([...s.replace(/[、。？！「」『』（）・／：\s]/g, '')]);
const similar = [];
for (let i = 0; i < articles.length; i++) for (let j = i + 1; j < articles.length; j++) {
  const A = normTitle(articles[i].title), B = normTitle(articles[j].title);
  const inter = [...A].filter(x => B.has(x)).length;
  const jac = inter / new Set([...A, ...B]).size;
  if (jac > 0.55) similar.push(`${articles[i].slug} | ${articles[j].slug} (${jac.toFixed(2)})`);
}
warn('似たタイトル（要・区別確認）', similar);
console.log(`リール投稿日と記事公開日が異なる: ${articles.filter(a => a.reel && a.reel.date !== a.published).length}件（仕様どおりの場合あり）`);
console.log(`補足・訂正あり: ${articles.filter(a => a.correction).length}件 / confirmedOn未設定: ${articles.filter(a => !a.confirmedOn).length}件`);
