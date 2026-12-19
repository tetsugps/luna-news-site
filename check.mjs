import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {articles as guides} from './content.mjs';
import {reelArticles} from './reel-articles.mjs';
const articles=[...reelArticles,...guides];
const root=path.resolve('dist');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(root),html=files.filter(f=>f.endsWith('.html'));
let links=0;
for(const f of html){const text=fs.readFileSync(f,'utf8');assert.match(text,/<html lang="ja">/);assert.equal((text.match(/<h1[ >]/g)||[]).length,1,f);assert.match(text,/<meta name="description" content="[^"]+">/);assert.match(text,/<link rel="canonical"/);assert.ok(!/TODO|Lorem ipsum|undefined/.test(text),f);for(const m of text.matchAll(/(?:href|src)="([^"]+)"/g)){const raw=m[1];if(!raw.startsWith('/'))continue;const u=new URL(raw,'https://local.test');let dest=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(dest)&&fs.statSync(dest).isDirectory())dest=path.join(dest,'index.html');assert.ok(fs.existsSync(dest),`Broken link in ${f}: ${raw}`);if(u.hash){const target=fs.readFileSync(dest,'utf8');assert.ok(target.includes(`id="${u.hash.slice(1)}"`),`Missing anchor ${raw}`);}links++;}for(const m of text.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)){const schema=JSON.parse(m[1]);assert.ok(['Article','WebSite','Organization','BreadcrumbList'].includes(schema['@type']),schema['@type']);if(schema['@type']==='Article'){assert.ok(schema.author.url);assert.ok(schema.datePublished);assert.ok(schema.citation?.length);}if(schema['@type']==='BreadcrumbList')assert.ok(schema.itemListElement.length>=2);}const canon=text.match(/<link rel="canonical" href="([^"]+)">/)?.[1];const ogUrl=text.match(/<meta property="og:url" content="([^"]+)">/)?.[1];assert.equal(ogUrl,canon,`og:url != canonical in ${f}`);assert.match(text,/<meta property="og:image:width" content="1200">/);assert.match(text,/<meta name="twitter:title" content="[^"]+">/);for(const img of text.matchAll(/<img [^>]*>/g))assert.match(img[0],/ alt="/,`img without alt in ${f}: ${img[0].slice(0,80)}`);assert.ok(!text.includes('href="/style.css"'),`unbundled css in ${f}`);}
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
const origin='https://luna-news-jp.tetsugps.chatgpt.site';
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const expectedRoutes=['/',...articles.map(a=>`/articles/${a.slug}/`),'/about/','/editorial/','/privacy/','/contact/'];
assert.deepEqual(new Set(locs),new Set(expectedRoutes.map(r=>origin+r)),'sitemap routes mismatch');
assert.ok(!sitemap.includes('404'),'404 in sitemap');
const notFound=fs.readFileSync(path.join(root,'404.html'),'utf8');assert.match(notFound,/<meta name="robots" content="noindex,follow">/);
const feed=fs.readFileSync(path.join(root,'feed.xml'),'utf8');
assert.equal((feed.match(/<item>/g)||[]).length,articles.length,'feed item count');
for(const a of articles)assert.ok(feed.includes(`<guid isPermaLink="true">${origin}/articles/${a.slug}/</guid>`),`feed guid ${a.slug}`);
assert.ok(fs.existsSync(path.join(root,'site.css')),'site.css bundle');
for(const a of reelArticles)assert.ok(fs.existsSync(path.join(root,'assets/reels',a.reel.id+'-540.jpg')),`thumb ${a.reel.id}`);
// round5: every page declares charset/viewport and a non-empty title
for(const f of html){const text=fs.readFileSync(f,'utf8');assert.match(text,/<meta charset=/i,f);assert.match(text,/<meta name="viewport" content="[^"]*width=device-width/,f);assert.match(text,/<title>[^<]+<\/title>/,f);assert.ok(!/user-scalable=no|maximum-scale=1/.test(text),`zoom disabled in ${f}`);}
console.log(`PASS: ${html.length} HTML pages, ${links} internal links/assets, ${articles.length} sourced articles, metadata and structured data.`);
