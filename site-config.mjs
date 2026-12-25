// ドメイン・運営者表記・連絡先・配信元は site-config.json だけを書き換える。
import fs from 'node:fs';
export const site=JSON.parse(fs.readFileSync(new URL('./site-config.json',import.meta.url),'utf8'));
export const hostings={
  'openai-sites':{service:'OpenAI Sites',company:'OpenAI',privacy:'https://openai.com/policies/privacy-policy/'},
  'cloudflare-pages':{service:'Cloudflare Pages',company:'Cloudflare',privacy:'https://www.cloudflare.com/privacypolicy/'},
  'github-pages':{service:'GitHub Pages',company:'GitHub',privacy:'https://docs.github.com/ja/site-policy/privacy-policies/github-general-privacy-statement'}
};
for(const k of ['origin','previousOrigin'])if(!/^https:\/\/[a-z0-9.-]+$/.test(site[k]))throw new Error(`site-config.json: ${k} は https://ホスト名（末尾スラッシュなし）にする`);
if(site.operator!==null&&!(site.operator?.name&&typeof site.operator.name==='string'))throw new Error('site-config.json: operator は null か {"name":"…","url":"…"}');
if(site.contactEmail!==null&&!/^[^@\s<>"]+@[^@\s<>"]+$/.test(site.contactEmail))throw new Error('site-config.json: contactEmail は null かメールアドレス');
if(!hostings[site.hosting])throw new Error(`site-config.json: hosting は ${Object.keys(hostings).join(' / ')}`);
export const hosting=hostings[site.hosting];
