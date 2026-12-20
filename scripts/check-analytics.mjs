import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../analytics.js',import.meta.url),'utf8');
const listeners={};const scripts=[];const storage=new Map();const cookieWrites=[];
const banner={hidden:true},status={textContent:''};
const controls=['granted','denied'].map(value=>({dataset:{analyticsChoice:value},addEventListener:(name,fn)=>listeners[value]=fn}));
const document={referrer:'https://www.instagram.com/?private=email@example.com',head:{append:s=>scripts.push(s)},
  createElement:()=>({}),addEventListener:()=>{},querySelector:s=>s.startsWith('meta')?{content:'G-TEST123'}:s==='#analytics-choice'?banner:s==='[data-analytics-status]'?status:null,
  querySelectorAll:()=>controls};
Object.defineProperty(document,'cookie',{get:()=> '_ga=old',set:v=>cookieWrites.push(v)});
const window={};const session=new Map();const sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)};
vm.runInNewContext(source,{window,document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  sessionStorage,URL,URLSearchParams,location:{origin:'https://luna.example',pathname:'/articles/test/',hostname:'luna.example',search:'?utm_source=instagram&utm_medium=social&email=secret@example.com&q=private&luna_test=1'},Date});
assert.equal(banner.hidden,false);assert.equal(scripts.length,0,'No Google request before consent');
listeners.denied();assert.equal(scripts.length,0);assert.equal(banner.hidden,true);
listeners.granted();assert.equal(scripts.length,1);
const entries=window.dataLayer.map(e=>Array.from(e));
const conf=entries.find(e=>e[0]==='config')[2];
assert.equal(conf.page_location,'https://luna.example/articles/test/?utm_source=instagram&utm_medium=social');
assert.equal(conf.page_referrer,'https://www.instagram.com/');assert.equal(conf.debug_mode,true);
assert.equal(conf.allow_google_signals,false);assert.equal(conf.allow_ad_personalization_signals,false);
listeners.denied();assert.equal(window['ga-disable-G-TEST123'],true);assert.ok(cookieWrites.length);
listeners.granted();assert.equal(scripts.length,1,'Regrant does not duplicate tag');
assert.equal(window['ga-disable-G-TEST123'],false);
assert.equal(Array.from(window.dataLayer.at(-1))[2].analytics_storage,'granted');
const nextWindow={};
vm.runInNewContext(source,{window:nextWindow,document,sessionStorage,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,Date,location:{origin:'https://luna.example',pathname:'/articles/next/',hostname:'luna.example',search:''}});
assert.equal(nextWindow.dataLayer.map(e=>Array.from(e)).find(e=>e[0]==='config')[2].debug_mode,true,'Test marker survives article navigation');
console.log('PASS: no analytics before consent, denial/revocation/regrant, URL sanitization, ad features disabled.');
