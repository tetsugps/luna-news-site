// node scripts/migration.mjs rule   … 旧ドメインのCloudflareに作る301転送ルールを表示（書き込みはしない）
// node scripts/migration.mjs check  … 切り替え後、公開中だった全URLが新ドメインの同じパスへ301で移り、200を返すか確認
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {site} from '../site-config.mjs';
export function redirectRule({origin,previousOrigin}){
  if(origin===previousOrigin)throw new Error('site-config.json の origin がまだ旧ドメインのまま。新しいドメインに書き換えてから実行する');
  return {
    description:`${new URL(previousOrigin).host} → ${new URL(origin).host}`,
    expression:`(http.host eq "${new URL(previousOrigin).host}")`,
    action:'redirect',
    action_parameters:{from_value:{status_code:301,target_url:{expression:`concat("${origin}", http.request.uri.path)`},preserve_query_string:true}},
    enabled:true
  };
}
export async function checkRedirects({origin,previousOrigin},paths,fetcher=fetch){
  const failed=[];
  for(const p of paths){
    try{
      const from=await fetcher(previousOrigin+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
      const location=from.headers.get('location');
      if(from.status!==301||location!==origin+p){failed.push(`${p}: ${from.status} ${location||'転送なし'}`);continue;}
      const to=await fetcher(origin+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
      if(to.status!==200)failed.push(`${p}: 移行先が ${to.status}`);
    }catch(e){failed.push(`${p}: ${e.name}`);}
  }
  return failed;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const mode=process.argv[2];
  if(mode==='rule')console.log(JSON.stringify(redirectRule(site),null,2));
  else if(mode==='check'){
    redirectRule(site);
    const paths=fs.readFileSync(new URL('../migration/live-paths.txt',import.meta.url),'utf8').split(/\r?\n/).filter(Boolean);
    const failed=await checkRedirects(site,paths);
    console.log(failed.length?`NG ${failed.length}/${paths.length}\n${failed.join('\n')}`:`PASS: ${paths.length} URL が301で移り、移行先も200`);
    if(failed.length)process.exitCode=1;
  }else{console.error('使い方: node scripts/migration.mjs rule|check');process.exitCode=2;}
}
