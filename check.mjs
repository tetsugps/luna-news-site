import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {articles} from './content.mjs';
const root=path.resolve('dist');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(root),html=files.filter(f=>f.endsWith('.html'));
let links=0;
for(const f of html){const text=fs.readFileSync(f,'utf8');assert.match(text,/<html lang="ja">/);assert.equal((text.match(/<h1[ >]/g)||[]).length,1,f);assert.match(text,/<meta name="description" content="[^"]+">/);assert.match(text,/<link rel="canonical"/);assert.ok(!/TODO|Lorem ipsum|undefined/.test(text),f);for(const m of text.matchAll(/(?:href|src)="([^"]+)"/g)){const raw=m[1];if(!raw.startsWith('/'))continue;const u=new URL(raw,'https://local.test');let dest=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(dest)&&fs.statSync(dest).isDirectory())dest=path.join(dest,'index.html');assert.ok(fs.existsSync(dest),`Broken link in ${f}: ${raw}`);if(u.hash){const target=fs.readFileSync(dest,'utf8');assert.ok(target.includes(`id="${u.hash.slice(1)}"`),`Missing anchor ${raw}`);}links++;}for(const m of text.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)){const schema=JSON.parse(m[1]);assert.equal(schema['@type'],'Article');assert.ok(schema.author.url);}}
for(const a of articles){assert.ok(a.sections.length>=4);assert.ok(a.sources.length>0);assert.ok(a.points.length>=3);assert.ok(a.published<='2026-10-23');}
assert.equal(new Set(articles.map(a=>a.slug)).size,articles.length);
for(const f of ['robots.txt','sitemap.xml','feed.xml','assets/share.png','assets/luna.png'])assert.ok(fs.existsSync(path.join(root,f)),f);
console.log(`PASS: ${html.length} HTML pages, ${links} internal links/assets, ${articles.length} sourced articles, metadata and structured data.`);
