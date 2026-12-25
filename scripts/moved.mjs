// GitHub Pagesに残っていた複製を、正規サイトへの案内だけに置き換える（node scripts/moved.mjs → dist-moved/）
import fs from 'node:fs';
import path from 'node:path';
import {site} from '../site-config.mjs';
const src=path.resolve('dist'),out=path.resolve('dist-moved');
fs.rmSync(out,{recursive:true,force:true});
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const pages=walk(src).filter(f=>f.endsWith('.html')).map(f=>path.relative(src,f).split(path.sep).join('/'));
for(const p of pages){
  const to=site.origin+'/'+(p==='404.html'?'':p.replace(/index\.html$/,''));
  const f=path.join(out,p);
  fs.mkdirSync(path.dirname(f),{recursive:true});
  fs.writeFileSync(f,`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>LUNA NEWSは移転しました</title><link rel="canonical" href="${to}"><meta http-equiv="refresh" content="0;url=${to}"></head><body><p>LUNA NEWSは移転しました。<a href="${to}">新しいページを開く</a></p></body></html>\n`);
}
console.log(`Moved ${pages.length} pages → ${site.origin}`);
