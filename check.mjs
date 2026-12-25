import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {articles,reelArticles,isFull,isFullCategory} from './catalog.mjs';
import {site} from './site-config.mjs';
const ORIGIN=site.origin;
const root=path.resolve('dist');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(root),html=files.filter(f=>f.endsWith('.html'));
let links=0;
for(const f of html){const text=fs.readFileSync(f,'utf8');assert.match(text,/<html lang="ja">/);assert.equal((text.match(/<h1[ >]/g)||[]).length,1,f);assert.match(text,/<meta name="description" content="[^"]+">/);assert.match(text,/<link rel="canonical"/);assert.ok(text.includes(`<meta property="og:image" content="${ORIGIN}/`),f);assert.match(text,/<meta property="og:locale" content="ja_JP">/);assert.ok(text.includes(`<meta name="twitter:image" content="${ORIGIN}/`),f);assert.match(text,/<meta name="twitter:title" content="[^"]+">/);assert.ok(!/TODO|Lorem ipsum|undefined/.test(text),f);for(const m of text.matchAll(/(?:href|src)="([^"]+)"/g)){const raw=m[1];if(!raw.startsWith('/'))continue;const u=new URL(raw,'https://local.test');let dest=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(dest)&&fs.statSync(dest).isDirectory())dest=path.join(dest,'index.html');assert.ok(fs.existsSync(dest),`Broken link in ${f}: ${raw}`);if(u.hash){const target=fs.readFileSync(dest,'utf8');assert.ok(target.includes(`id="${u.hash.slice(1)}"`),`Missing anchor ${raw}`);}links++;}for(const m of text.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)){const schema=JSON.parse(m[1]);const graph=schema['@graph']||[schema];for(const node of graph){if(node['@type']==='NewsArticle'||node['@type']==='Article'){assert.ok(node.author.url);assert.ok(node.image);assert.equal(node.inLanguage,'ja');assert.ok(node.dateModified>=node.datePublished);}if(node['@type']==='BreadcrumbList')assert.ok(node.itemListElement.length>=2);}}}
for(const a of articles){assert.ok(a.sections.length>=4);assert.ok(a.sources.length>0);assert.ok(a.points.length>=3);assert.ok(a.published<=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Tokyo'}));}
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(home.indexOf('id="from-video"')<home.indexOf('id="latest"'));
assert.equal(new Set(reelArticles.map(a=>a.reel.id)).size,reelArticles.length);
for(const a of reelArticles){assert.match(a.reel.id,/^[A-Za-z0-9_-]+$/);assert.ok(a.reel.title);assert.ok(a.reel.contentId);const html=fs.readFileSync(path.join(root,'articles',a.slug,'index.html'),'utf8');assert.ok(html.includes(`data-instgrm-permalink="https://www.instagram.com/reel/${a.reel.id}/"`));assert.ok(html.includes('https://www.instagram.com/embed.js'));assert.ok(home.includes(`href="/articles/${a.slug}/"`));assert.ok(home.includes(`/assets/reels/${a.reel.id}.jpg`));assert.ok(html.indexOf('class="reel-watch"')<html.indexOf('id="article-details"'));if(a.correction)assert.ok(html.includes(a.correction));}
assert.equal(new Set(articles.map(a=>a.slug)).size,articles.length);
for(const f of ['robots.txt','sitemap.xml','feed.xml','assets/share.png','assets/luna.png'])assert.ok(fs.existsSync(path.join(root,f)),f);
const config=JSON.parse(fs.readFileSync('analytics-config.json','utf8'));
if(config.measurementId){for(const f of html){const text=fs.readFileSync(f,'utf8');assert.ok(text.includes(config.measurementId));assert.ok(text.includes('id="analytics-choice"'));assert.ok(text.includes('/analytics.js'));assert.ok(!text.includes('src="https://www.googletagmanager.com/'));}assert.ok(fs.readFileSync(path.join(root,'privacy/index.html'),'utf8').includes('id="analytics-settings"'));}
if(config.searchConsoleVerification)assert.ok(home.includes(`name="google-site-verification" content="${config.searchConsoleVerification}"`));

// SEO / internal-link regressions (2026-12-19)
const byDate=[...articles].sort((x,y)=>y.published.localeCompare(x.published)||y.slug.localeCompare(x.slug));
assert.ok(home.includes('<title>LUNA NEWS｜'));assert.ok(home.includes('"@type":"WebSite"'));
const notFound=fs.readFileSync(path.join(root,'404.html'),'utf8');assert.ok(notFound.includes('<meta name="robots" content="noindex">'));
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
for(const a of articles)assert.equal(isFull(a),sitemap.includes(`<loc>${ORIGIN}/articles/${a.slug}/</loc><lastmod>${a.confirmedOn||a.published}</lastmod>`),`sitemap lastmod ${a.slug}`);
const feed=fs.readFileSync(path.join(root,'feed.xml'),'utf8');
const feedDates=[...feed.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].map(m=>Date.parse(m[1]));
assert.equal(feedDates.length,articles.length);assert.ok(feedDates.every((d,i)=>i===0||feedDates[i-1]>=d),'feed must be newest-first');
assert.ok(feed.includes('rel="self"'));assert.ok(feed.includes(`/articles/${byDate[0].slug}/`));
for(const a of articles){const html=fs.readFileSync(path.join(root,'articles',a.slug,'index.html'),'utf8');
 assert.ok(html.includes('property="og:type" content="article"'),a.slug);
 assert.ok(html.includes(`property="article:section" content="${a.category}"`),a.slug);
 if(a.reel)assert.ok(html.includes(`property="og:image" content="${ORIGIN}/assets/reels/${a.reel.id}.jpg"`),a.slug);
 const rel=html.split('class="related"')[1]||'';const relLinks=[...rel.matchAll(/href="\/articles\/([^"/]+)\/"/g)].map(m=>m[1]);
 const relSlugs=[...new Set(relLinks)];assert.equal(relSlugs.length,3,`related count ${a.slug}`);assert.ok(!relSlugs.includes(a.slug));
 const sameCat=articles.filter(b=>b!==a&&b.category===a.category);
 if(sameCat.length)assert.ok(relSlugs.some(slug=>sameCat.some(b=>b.slug===slug)),`related same-category ${a.slug}`);
 assert.ok(html.includes('class="article-nav"'),`article-nav ${a.slug}`);
 assert.ok(html.includes('aria-label="パンくずリスト"'),a.slug);}
/* --- 2026-12-20 第2ラウンド: 検証強化 --- */
const canonicals=new Map(),titles=new Map(),descriptions=new Map();
for(const f of html){
 const text=fs.readFileSync(f,'utf8');
 const canon=text.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
 assert.ok(canon&&canon.startsWith(ORIGIN+'/'),`canonical が絶対URLでない: ${f}`);
 assert.ok(!canonicals.has(canon),`canonical 重複: ${canon}`);
 canonicals.set(canon,f);
 const title=text.match(/<title>([^<]+)<\/title>/)?.[1];
 assert.ok(title&&!titles.has(title),`title 重複/欠落: ${f} ${title}`);titles.set(title,f);
 const desc=text.match(/<meta name="description" content="([^"]+)">/)?.[1];
 const isArticleOrHome=f.endsWith('index.html')&&(f.includes(`${path.sep}articles${path.sep}`)||path.dirname(f)===root);
 assert.ok(desc&&desc.length<=200&&desc.length>=(isArticleOrHome?20:5),`description の長さが不適: ${f} (${desc?.length})`);
 assert.ok(!descriptions.has(desc),`description 重複: ${f}`);descriptions.set(desc,f);
 assert.match(text,/<meta property="og:image" content="https:\/\//,f);
 for(const m of text.matchAll(/<img [^>]*>/g)){
  assert.match(m[0],/ alt="[^"]*"/,`img に alt がない: ${f} ${m[0].slice(0,80)}`);
  assert.match(m[0],/ width="\d+"/,`img に width がない: ${f}`);
  assert.match(m[0],/ height="\d+"/,`img に height がない: ${f}`);
  assert.match(m[0],/ loading="(lazy|eager)"/,`img に loading がない: ${f}`);
 }
 for(const m of text.matchAll(/<a [^>]*target="_blank"[^>]*>/g))
  assert.match(m[0],/rel="[^"]*noopener/,`target=_blank に noopener がない: ${f}`);
}
for(const a of articles){
 assert.match(a.slug,/^[a-z0-9][a-z0-9-]*$/,a.slug);
 assert.ok(a.category&&a.type&&a.read,`カテゴリ/種別/読了時間が欠落: ${a.slug}`);
 assert.ok(a.description.length>=30&&a.description.length<=160,`記事 description の長さ: ${a.slug} (${a.description.length})`);
 for(const src of a.sources)
  assert.ok(src.url.startsWith('https://')||src.url.startsWith('/articles/'),`出典URLが不正: ${a.slug} ${src.url}`);
}
for(const a of reelArticles){
 assert.ok(fs.existsSync(path.join('assets/reels-thumb',`${a.reel.id}.jpg`)),`サムネイル未生成: ${a.reel.id}（scripts/make-thumbs.py）`);
 assert.ok(fs.existsSync(path.join(root,'assets/reels-thumb',`${a.reel.id}.jpg`)),`dist にサムネイルがない: ${a.reel.id}`);
}
const sitemapUrls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(new Set(sitemapUrls).size,sitemapUrls.length,'sitemap URL 重複');
const indexable=html.filter(f=>!fs.readFileSync(f,'utf8').includes('<meta name="robots" content="noindex">'));
assert.equal(sitemapUrls.length,indexable.length,'sitemap 件数が検索対象のページ数と一致しない');
for(const u of sitemapUrls)assert.ok(canonicals.has(u)||u===ORIGIN+'/',`sitemap URL に対応ページがない: ${u}`);

assert.equal((feed.match(/<item>/g)||[]).length,articles.length,'RSS item 数が記事数と一致しない');
/* --- 2026-12-20 第3ラウンド: カテゴリー一覧・固定ページ・OGP --- */
const categorySlugs={'国際情勢':'world','スポーツ':'sports','経済':'economy','環境・科学':'environment-science','テクノロジー':'technology','教育':'education','ニュースの読み方':'how-to-read-news','暮らしと経済':'life-economy','社会・防災':'society-disaster','政治・安全保障':'politics-security','AI・テクノロジー':'ai-technology','世界経済':'world-economy'};
const cats=[...new Set(articles.map(a=>a.category))];
assert.ok(cats.length<=12,`カテゴリーが多すぎる（統合漏れ）: ${cats.join('/')}`);
for(const c of cats){
 assert.ok(categorySlugs[c],`カテゴリーslug未定義: ${c}`);
 const f=path.join(root,'category',categorySlugs[c],'index.html');
 assert.ok(fs.existsSync(f),`カテゴリー一覧がない: ${c}`);
 const text=fs.readFileSync(f,'utf8');
 assert.ok(text.includes(`<h1 id="category-title">${c}の記事一覧</h1>`),c);
 assert.ok(text.includes('"@type":"CollectionPage"'),c);
 for(const a of articles.filter(x=>x.category===c))
  assert.ok(text.includes(`href="/articles/${a.slug}/"`),`カテゴリー一覧に記事がない: ${c} ${a.slug}`);
 assert.equal(isFullCategory(c),sitemap.includes(`<loc>${ORIGIN}/category/${categorySlugs[c]}/</loc>`),`sitemapにカテゴリーがない: ${c}`);
}
for(const a of articles){
 const text=fs.readFileSync(path.join(root,'articles',a.slug,'index.html'),'utf8');
 assert.ok(text.includes(`href="/category/${categorySlugs[a.category]}/"`),`パンくずのカテゴリーリンクがない: ${a.slug}`);
 assert.ok(text.includes('property="og:image:width"'),a.slug);
 assert.ok(text.includes('name="twitter:image:alt"'),a.slug);
 for(const s of a.sources)
  if(s.url.startsWith('http'))assert.match(s.url,/^https:\/\/[\x21-\x7e]+$/,`出典URLがhttps/ASCIIでない: ${a.slug} ${s.url}`);
 assert.ok(!/\d%/.test([a.title,a.description,...a.points,...a.sections.flat()].join('')),`半角%表記: ${a.slug}`);
}
for(const [route,type] of [['about','AboutPage'],['contact','ContactPage'],['editorial','WebPage'],['privacy','WebPage']]){
 const text=fs.readFileSync(path.join(root,route,'index.html'),'utf8');
 assert.ok(text.includes(`"@type":"${type}"`),route);
 assert.ok(text.includes('"@type":"BreadcrumbList"'),route);
 const desc=text.match(/<meta name="description" content="([^"]+)">/)?.[1];
 assert.ok(desc&&desc.length>=40,`固定ページdescriptionが短い: ${route} (${desc?.length})`);
}
const nfDesc=notFound.match(/<meta name="description" content="([^"]+)">/)?.[1];
assert.ok(nfDesc&&nfDesc.length>=40,`404 descriptionが短い (${nfDesc?.length})`);
assert.ok(home.includes('class="category-links"'),'ホームにカテゴリー一覧リンクがない');

/* --- ドメイン移行・運営者表記（site-config.json） --- */
{
 const pub=files.filter(f=>/\.(html|xml|txt|json|js|css|svg)$/.test(f)).map(f=>[f,fs.readFileSync(f,'utf8')]);
 for(const [f,text] of pub){
  if(!site.operator)assert.ok(!/運営：|株式会社/.test(f.endsWith('.html')&&/(about|contact|privacy|editorial)/.test(f)?text:''),`運営者の表記が残っている: ${f}`);
  if(!site.contactEmail)assert.ok(!text.includes('mailto:'),`連絡先メールが残っている: ${f}`);
  if(site.origin!==site.previousOrigin)assert.ok(!text.includes(new URL(site.previousOrigin).host),`旧ドメインが残っている: ${f}`);
 }
 const oldPaths=fs.readFileSync('migration/live-paths.txt','utf8').split(/\r?\n/).filter(Boolean);
 for(const p of oldPaths)assert.ok(fs.existsSync(path.join(root,p,'index.html')),`公開中のURLの移行先がない: ${p}`);
}
console.log(`PASS: ${html.length} HTML pages, ${links} internal links/assets, ${articles.length} sourced articles, metadata, structured data, canonical/title/description uniqueness, image attributes, sitemap and RSS consistency.`);
