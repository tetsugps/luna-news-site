import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {site} from '../site-config.mjs';
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
let tagged=0;
for(const f of walk('dist').filter(f=>f.endsWith('.html'))){
 const html=fs.readFileSync(f,'utf8'),route=f.replaceAll('\\','/');
 const ads=(route==='dist/index.html'||route.startsWith('dist/articles/'))&&!html.includes('<meta name="robots" content="noindex">');
 assert.equal((html.match(/src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-8805410383938800"/g)||[]).length,ads?1:0,route);
 assert.equal(html.includes('src="/ads-privacy.js"'),ads,route);
 assert.ok(html.includes('name="google-adsense-account" content="ca-pub-8805410383938800"'));
 assert.ok(html.includes(`href="${site.origin}/`));
 if(ads)tagged++;
}
assert.equal(fs.readFileSync('dist/ads.txt','utf8'),'google.com, pub-8805410383938800, DIRECT, f08c47fec0942fa0\n');
const privacy=fs.readFileSync('dist/privacy/index.html','utf8');
assert.ok(privacy.includes('id="advertising"'));assert.ok(!privacy.includes('広告用Cookieは設定しません'));
const source=fs.readFileSync('ads-privacy.js','utf8');
let click,revoked=0;const link={hidden:true,addEventListener:(name,fn)=>click=fn};
const window={};vm.runInNewContext(source,{window,document:{querySelector:()=>link}});
assert.equal(link.hidden,true);assert.equal(revoked,0);
window.googlefc.showRevocationMessage=()=>revoked++;
window.googlefc.callbackQueue[0].CONSENT_API_READY();assert.equal(link.hidden,false);
let prevented=false;click({preventDefault:()=>prevented=true});
window.googlefc.callbackQueue[1].CONSENT_API_READY();assert.equal(revoked,1);assert.equal(prevented,true);
assert.equal(window.dataLayer,undefined,'Advertising settings do not grant analytics');
console.log(`PASS: ${tagged} content pages tagged, policies/404 excluded, exact seller and canonical, CMP ready/revoke separate from analytics.`);
