import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
import catalog from './catalog.json' with {type:'json'};
test('未登录也读取原服务端完整模型目录，不回退七家供应商',async()=>{
 const response=await worker.fetch(new Request('https://test.invalid/api/rates'),{});
 assert.equal(response.status,200);
 const actual=await response.json();
 assert.deepEqual(actual,catalog);
 assert.equal(Object.keys(actual.hosted_models).length,25);
 assert.ok(actual.hosted_models['DeepSeek'].length);
 assert.ok(actual.hosted_models['OpenAI'].some(model=>model.api_model));
});
