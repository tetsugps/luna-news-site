import test from 'node:test';
import assert from 'node:assert/strict';
import {redirectRule,checkRedirects} from './migration.mjs';
const cfg={origin:'https://new.example',previousOrigin:'https://old.example'};
const res=(status,location)=>({status,headers:{get:()=>location??null}});
test('ルールは旧ホストだけを対象にし、パスとクエリを保つ301',()=>{
  const r=redirectRule(cfg);
  assert.equal(r.expression,'(http.host eq "old.example")');
  assert.equal(r.action_parameters.from_value.status_code,301);
  assert.equal(r.action_parameters.from_value.target_url.expression,'concat("https://new.example", http.request.uri.path)');
  assert.equal(r.action_parameters.from_value.preserve_query_string,true);
});
test('ドメイン未決定なら止まる',()=>assert.throws(()=>redirectRule({...cfg,origin:cfg.previousOrigin})));
test('301・同じパス・移行先200だけを合格にする',async()=>{
  const good=async u=>u.startsWith(cfg.previousOrigin)?res(301,u.replace(cfg.previousOrigin,cfg.origin)):res(200);
  assert.deepEqual(await checkRedirects(cfg,['/','/a/'],good),[]);
  assert.equal((await checkRedirects(cfg,['/a/'],async()=>res(302,cfg.origin+'/a/'))).length,1);
  assert.equal((await checkRedirects(cfg,['/a/'],async u=>u.startsWith(cfg.previousOrigin)?res(301,cfg.origin+'/'):res(200))).length,1);
  assert.equal((await checkRedirects(cfg,['/a/'],async u=>u.startsWith(cfg.previousOrigin)?res(301,cfg.origin+'/a/'):res(404))).length,1);
});
