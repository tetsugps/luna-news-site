// 記事生成パイプライン側の品質チェック。
// 重複（slug/見出し/説明/リールID）・出典明記・日付整合を機械検査する。
// 使い方: node scripts/audit-articles.mjs （エラーがあれば終了コード1）
import {pathToFileURL} from 'node:url';

const PLACEHOLDER = /TODO|Lorem ipsum|undefined|要確認|ダミー/;
const isoDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00+09:00'));
export function parseSourceDate(s) {
  const m = String(s || '').match(/(\d{4})年(\d{1,2})月(\d{1,2})/);
  if (!m) return null;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}
const bigrams = s => { const t = String(s).normalize('NFKC').replace(/[\s、。・「」『』（）()？?！!：:／/]/g, ''); const set = new Set(); for (let i = 0; i + 1 < t.length; i++) set.add(t.slice(i, i + 2)); return set; };
const jaccard = (a, b) => { if (!a.size || !b.size) return 0; let hit = 0; for (const x of a) if (b.has(x)) hit++; return hit / (a.size + b.size - hit); };

export function auditArticles(articles, {today} = {}) {
  const errors = [], warnings = [];
  const err = (a, msg) => errors.push(`${a?.slug || '(slugなし)'}: ${msg}`);
  const warn = (a, msg) => warnings.push(`${a?.slug || '(slugなし)'}: ${msg}`);
  const seen = {slug: new Map(), title: new Map(), description: new Map(), reelId: new Map(), contentId: new Map()};
  const dup = (kind, value, a) => { if (!value) return; if (seen[kind].has(value)) err(a, `${kind}が重複: ${value}（先行: ${seen[kind].get(value)}）`); else seen[kind].set(value, a.slug); };

  for (const a of articles) {
    dup('slug', a.slug, a); dup('title', a.title, a); dup('description', a.description, a);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(a.slug || '')) err(a, 'slugの形式が不正');
    for (const field of ['title', 'description', 'category', 'type']) if (!String(a[field] || '').trim()) err(a, `${field}が空`);
    if (a.title && (a.title.length < 10 || a.title.length > 90)) warn(a, `見出しの長さ ${a.title.length}字（目安10〜90字）`);
    if (a.description && (a.description.length < 40 || a.description.length > 170)) warn(a, `説明文の長さ ${a.description.length}字（目安40〜170字、検索結果表示用）`);
    if (!isoDate(a.published)) err(a, `publishedが日付でない: ${a.published}`);
    else if (today && a.published > today) err(a, `publishedが未来日: ${a.published} > ${today}`);
    const srcDate = parseSourceDate(a.sourceDate);
    if (!a.sourceDate) err(a, 'sourceDate（資料の日付）が未明記');
    else if (!srcDate) warn(a, `sourceDateを日付として読めない: ${a.sourceDate}`);
    else if (isoDate(a.published) && srcDate > a.published) err(a, `資料の日付 ${srcDate} が公開日 ${a.published} より後（日付整合エラー）`);
    if (!Array.isArray(a.sources) || a.sources.length === 0) err(a, '出典が未明記');
    else {
      const urls = new Set();
      for (const s of a.sources) {
        if (!String(s?.name || '').trim()) err(a, '出典名が空');
        if (!/^https:\/\//.test(s?.url || '') && !/^\/articles\/[a-z0-9-]+\/$/.test(s?.url || '')) err(a, `出典URLがhttps（または自サイト記事リンク）でない: ${s?.url}`);
        if (urls.has(s?.url)) warn(a, `出典URLが記事内で重複: ${s.url}`);
        urls.add(s?.url);
      }
    }
    if (!Array.isArray(a.points) || a.points.length < 3) err(a, 'pointsが3件未満');
    if (!Array.isArray(a.sections) || a.sections.length < 4) err(a, 'sectionsが4件未満');
    else {
      const heads = new Set(); let chars = 0;
      for (const [head, body] of a.sections) {
        if (!String(head || '').trim() || !String(body || '').trim()) err(a, '空のセクション見出し/本文');
        if (heads.has(head)) err(a, `セクション見出しが重複: ${head}`);
        heads.add(head); chars += String(body || '').length;
      }
      if (chars < 600) warn(a, `本文が短い: ${chars}字（目安600字以上）`);
    }
    if (!String(a.caveat || '').trim()) warn(a, 'caveat（注意書き）が未明記');
    if (!/^\d+分$/.test(a.read || '')) warn(a, `readの形式: ${a.read}（例: 3分）`);
    const allText = [a.title, a.description, a.caveat, ...(a.points || []), ...(a.sections || []).flat()].join('\n');
    if (PLACEHOLDER.test(allText)) err(a, 'プレースホルダー/未確認表記が残っている');
    if (a.reel) {
      dup('reelId', a.reel.id, a); dup('contentId', a.reel.contentId, a);
      if (!/^[A-Za-z0-9_-]+$/.test(a.reel.id || '')) err(a, 'reel.idの形式が不正');
      if (!String(a.reel.title || '').trim()) err(a, 'reel.titleが空');
      if (!a.reel.contentId) err(a, 'reel.contentIdが未明記');
      if (!isoDate(a.reel.date)) err(a, `reel.dateが日付でない: ${a.reel.date}`);
      else if (isoDate(a.published)) {
        const diff = (Date.parse(a.published) - Date.parse(a.reel.date)) / 86400000;
        if (diff < 0) warn(a, `記事公開日がリール投稿日より前（${a.published} < ${a.reel.date}）`);
        if (diff > 30) warn(a, `リール投稿から記事公開まで${diff}日（古い動画を新着扱いしていないか確認）`);
      }
    }
  }
  for (let i = 0; i < articles.length; i++) for (let j = i + 1; j < articles.length; j++) {
    const sim = jaccard(bigrams(articles[i].title), bigrams(articles[j].title));
    if (sim >= 0.8) warnings.push(`${articles[i].slug} / ${articles[j].slug}: 見出しが酷似（類似度${sim.toFixed(2)}、重複記事でないか確認）`);
  }
  return {errors, warnings};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {articles: guides} = await import('../content.mjs');
  const {reelArticles} = await import('../reel-articles.mjs');
  const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Tokyo'});
  const {errors, warnings} = auditArticles([...reelArticles, ...guides], {today});
  for (const w of warnings) console.log(`WARN ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);
  console.log(`audit: ${reelArticles.length + guides.length} articles, ${errors.length} errors, ${warnings.length} warnings`);
  if (errors.length) process.exit(1);
}
