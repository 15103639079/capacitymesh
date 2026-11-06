import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
import baseline from './catalog.json' with {type:'json'};
import {mergeCatalog, liveCatalog, refreshCatalog} from './live-catalog.mjs';
const example={id:'openai/new-test', name:'New test', pricing:{prompt:'0.000002',completion:'0.000006'}};
test('公开目录保留原版供应商和结算权重，新增模型只作参考',async()=>{
 const res=await worker.fetch(new Request('https://test.invalid/api/rates'),{});
 assert.equal(res.status,200);
 const actual=await res.json();
 assert.deepEqual(actual.rates,baseline.rates);
 assert.ok(Object.keys(actual.hosted_models).length>=25);
 const merged=mergeCatalog([example,{...example,id:'openai/unpriced',pricing:{prompt:'',completion:'0.0001'}},{...example,id:'constructor/bad'}],123);
 assert.equal(merged.catalog.find(m=>m.api_model==='new-test').reference_acu_per_thousand,3000);
 assert.equal(merged.catalog.find(m=>m.api_model==='unpriced').reference_acu_per_thousand,null);
 assert.equal(merged.catalog.find(m=>m.api_model==='bad'),undefined);
 assert.equal(merged.hosted_models.OpenAI.find(m=>m.api_model==='new-test').reference_only,true);
});
test('上游故障不写缓存，旧目录保留同步时间并标记过期',async t=>{
 const old=mergeCatalog([example],123);
 let writes=0;
 const DB={prepare:()=>({bind:()=>({first:async()=>({payload:JSON.stringify(old),synced_at:123}),run:async()=>{writes++;}})})};
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
 await assert.rejects(refreshCatalog({DB}));
 assert.equal(writes,0);
 const result=await liveCatalog({DB});
 assert.equal(result.live_sync.status,'stale');
 assert.equal(result.live_sync.synced_at,123);
});
