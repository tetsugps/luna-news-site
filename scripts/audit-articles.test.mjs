import test from 'node:test';
import assert from 'node:assert/strict';
import {auditArticles, parseSourceDate} from './audit-articles.mjs';

const good = (over = {}) => ({
  slug: 'sample-article', category: '国際情勢', type: 'ニュース解説', motif: 'world',
  title: 'サンプルの見出しです。背景をわかりやすく解説します',
  description: 'これは説明文のサンプルです。検索結果に表示される長さを想定して、背景と要点を簡潔にまとめています。',
  published: '2026-10-24', sourceDate: '2026年10月23日', read: '3分',
  points: ['要点1', '要点2', '要点3'],
  sections: [['見出し1', 'あ'.repeat(200)], ['見出し2', 'い'.repeat(200)], ['見出し3', 'う'.repeat(200)], ['見出し4', 'え'.repeat(200)]],
  caveat: '予測であり確定情報ではありません。',
  sources: [{name: '一次資料', url: 'https://example.com/source'}],
  ...over,
});

test('正常な記事はエラーなし', () => {
  const {errors} = auditArticles([good()], {today: '2026-12-20'});
  assert.deepEqual(errors, []);
});
test('slug・見出しの重複を検出', () => {
  const {errors} = auditArticles([good(), good()], {today: '2026-12-20'});
  assert.ok(errors.some(e => e.includes('slugが重複')));
  assert.ok(errors.some(e => e.includes('titleが重複')));
});
test('出典なし・http出典を検出', () => {
  assert.ok(auditArticles([good({sources: []})], {}).errors.some(e => e.includes('出典が未明記')));
  assert.ok(auditArticles([good({sources: [{name: 'x', url: 'http://example.com'}]})], {}).errors.some(e => e.includes('https（または自サイト記事リンク）でない')));
});
test('資料の日付が公開日より後ならエラー、未来公開日もエラー', () => {
  assert.ok(auditArticles([good({sourceDate: '2026年10月25日'})], {today: '2026-12-20'}).errors.some(e => e.includes('日付整合')));
  assert.ok(auditArticles([good({published: '2027-01-01'})], {today: '2026-12-20'}).errors.some(e => e.includes('未来日')));
});
test('リールID重複を検出', () => {
  const reel = {id: 'AbC123', title: '動画', date: '2026-10-24', slot: '昼', contentId: 'id-1'};
  const {errors} = auditArticles([good({reel}), good({slug: 'other', title: '別の見出しです。こちらも十分な長さがあります', description: '別の説明文です。検索結果表示を想定した長さで、背景と要点を簡潔にまとめています。', reel})], {today: '2026-12-20'});
  assert.ok(errors.some(e => e.includes('reelIdが重複')));
});
test('parseSourceDate', () => {
  assert.equal(parseSourceDate('2026年1月5日'), '2026-01-05');
  assert.equal(parseSourceDate('不明'), null);
});
