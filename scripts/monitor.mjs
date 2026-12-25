import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {site} from '../site-config.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin=site.origin;
const expected=JSON.parse(fs.readFileSync(path.join(root,'dist/reels-manifest.json'),'utf8'));
const config=JSON.parse(fs.readFileSync(path.join(root,'analytics-config.json'),'utf8'));
const checks=[];
async function get(route,verify){
  const start=Date.now();
  try{
    const r=await fetch(origin+route,{headers:{'User-Agent':'LunaSiteHealth/1.0'},signal:AbortSignal.timeout(20000)});
    const body=await r.text();
    checks.push({route,httpStatus:r.status,ok:r.ok&&verify(body),elapsedMs:Date.now()-start});
    return body;
  }catch(e){checks.push({route,ok:false,reason:e.name});return '';}
}
await get('/',body=>body.includes('id="from-video"')&&expected.every(r=>body.includes('/articles/'+r.slug+'/')));
await get('/sitemap.xml',s=>expected.every(r=>s.includes('/articles/'+r.slug+'/')));
await get('/feed.xml',s=>s.includes('<rss'));
await get('/robots.txt',s=>s.includes('Sitemap: '+origin+'/sitemap.xml'));
if(config.measurementId)await get('/analytics.js',s=>s.includes('analytics_storage')&&s.includes('page_location'));
for(const reel of expected){
  await get('/articles/'+reel.slug+'/',s=>s.includes('https://www.instagram.com/reel/'+reel.id+'/')&&s.includes('instagram.com/embed.js')&&(!config.measurementId||s.includes(config.measurementId)));
  // Header checks do not inflate GA browser page views.
  try{const r=await fetch(origin+'/assets/reels/'+reel.id+'.jpg',{method:'HEAD',signal:AbortSignal.timeout(20000)});checks.push({route:'/assets/reels/'+reel.id+'.jpg',ok:r.ok&&r.headers.get('content-type')?.startsWith('image/'),httpStatus:r.status});}catch(e){checks.push({route:reel.id,ok:false,reason:e.name});}
}
const report={checkedAt:new Date().toISOString(),origin,status:checks.every(c=>c.ok)?'healthy':'attention',checks,
  limits:['HTTP/source checks do not prove iframe playback, mobile layout, GA ingestion or visitor counts.']};
fs.mkdirSync(path.join(root,'.operations'),{recursive:true});
fs.writeFileSync(path.join(root,'.operations/health-latest.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
if(report.status!=='healthy')process.exitCode=1;
