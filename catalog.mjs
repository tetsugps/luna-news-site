// 記事データの入口。カテゴリーの統合と、検索・広告の対象にする基準をここだけで決める。
import {articles as guides} from './content.mjs';
import {reelArticles as reels} from './reel-articles.mjs';
const merged={'国際':'国際情勢','政治・安全保障':'国際情勢','世界経済':'経済','暮らしと経済':'経済','AI・テクノロジー':'テクノロジー','環境・経済':'環境・科学','気候・健康':'環境・科学'};
const normalize=a=>merged[a.category]?{...a,category:merged[a.category]}:a;
export const reelArticles=reels.map(normalize);
export const guideArticles=guides.map(normalize);
export const articles=[...reelArticles,...guideArticles];
export const minBody=500;
export const minCategory=3;
export const bodyLength=a=>a.sections.map(s=>s[1]).join('').length;
/* 本文が短い記事は読めるまま、検索・サイトマップ・広告の対象から外す。加筆して500字を超えると自動で戻る */
export const isFull=a=>bodyLength(a)>=minBody;
/* 記事が3本に満たないカテゴリー一覧も同じ扱い */
export const isFullCategory=c=>articles.filter(a=>a.category===c).length>=minCategory;
