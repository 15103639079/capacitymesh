import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allowedEmail,normalizePhone} from './access.mjs';
import worker from './worker.mjs';
test('内测名单默认拒绝，并支持全球 E.164 号码',async()=>{
 const env={BETA_MODE:'closed',BETA_EMAILS:'owner@example.test'};
 assert.equal(allowedEmail('OWNER@example.test',env),true);
 assert.equal(allowedEmail('other@example.test',env),false);
 assert.equal(allowedEmail('other@example.test',{BETA_MODE:'closed'}),false);
 for(const [a,b] of [['+1 (202) 555-0123','+12025550123'],['0044 20 7946 0123','+442079460123'],['+86 138 1111 2222','+8613811112222'],['+81 90 1234 5678','+819012345678']]) assert.equal(normalizePhone(a),b);
 assert.throws(()=>normalizePhone('13811112222'));
 const request=new Request('https://test.invalid/api/auth/register',{method:'POST',headers:{Origin:'https://test.invalid','Content-Type':'application/json'},body:JSON.stringify({email:'other@example.test',password:'test-password-123'})});
 const response=await worker.fetch(request,{...env,AUTH_PEPPER:'local-test-pepper-not-production'});
 assert.equal(response.status,403);
 assert.equal((await response.json()).error.code,'BETA_ACCESS_REQUIRED');
});
