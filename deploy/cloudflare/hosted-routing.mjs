import { createHash, randomBytes, randomUUID } from 'node:crypto';
import providers from './providers.json' with { type:'json' };
import rates from './catalog-seed.json' with { type:'json' };
import { allowedEmail } from './access.mjs';

const now = () => Math.floor(Date.now()/1000);
const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const hash = value => createHash('sha256').update(value).digest('hex');
const secretKey = env => {
  if (!/^[a-f0-9]{64}$/i.test(env.HOSTED_VAULT_KEY || '')) throw new Error('Vault not configured');
  return crypto.subtle.importKey('raw',Buffer.from(env.HOSTED_VAULT_KEY,'hex'),'AES-GCM',false,['encrypt','decrypt']);
};
const bytes = value => new TextEncoder().encode(value);
async function seal(env,id,key) {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(id)},await secretKey(env),bytes(key));
  return iv.toString('hex')+':'+Buffer.from(data).toString('base64');
}
async function open(env,row) {
  const [iv,data] = row.key_ciphertext.split(':');
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(iv,'hex'),additionalData:bytes(row.id)},await secretKey(env),Buffer.from(data,'base64'));
  return new TextDecoder().decode(plain);
}
const administrator = `(EXISTS (SELECT 1 FROM official_designations WHERE user_id=u.id AND status='active' AND email='1355714980@qq.com')
 OR EXISTS (SELECT 1 FROM operations_managers WHERE user_id=u.id AND active=1))`;
const pro = `u.membership_plan='pro' AND u.membership_status IN ('active','trialing') AND u.membership_period_end>?`;
const capacity = `SELECT c.*, n.provider,n.model,n.pool,n.plan,u.email,${administrator} AS unlimited,
 EXISTS (SELECT 1 FROM inference_requests r WHERE r.node_id=n.id AND r.status='running') AS busy
 FROM hosted_credentials c JOIN nodes n ON n.id=c.node_id JOIN users u ON u.id=n.user_id
 WHERE c.status='active' AND n.status='active' AND (n.plan<>'free-tier' OR (${pro}))
 AND (n.scope='network' OR c.user_id=?)`;
function clock(zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts().map(p=>[p.type,p.value]));
  return {day:`${parts.year}-${parts.month}-${parts.day}`,minute:Number(parts.hour)*60+Number(parts.minute)};
}
function availability(row,env) {
  if (!allowedEmail(row.email,env) || (row.busy && row.sharing_mode==='exclusive')) return null;
  const {day,minute} = clock(row.timezone_name);
  const {window_start:start,window_end:end} = row;
  if (!(start===end || (start<end ? minute>=start && minute<end : minute>=start || minute<end))) return null;
  return {day, tokens:row.unlimited ? Number.MAX_SAFE_INTEGER : Math.max(0,row.daily_cap-(row.used_date===day ? row.used_tokens : 0))};
}
const mimoRegions = {cn:'https://token-plan-cn.xiaomimimo.com/v1',sgp:'https://token-plan-sgp.xiaomimimo.com/v1'};
function providerUrl(provider,key,region='cn') {
  if (provider==='Alibaba Cloud' && key.startsWith('sk-sp-')) return 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1';
  if (provider==='Xiaomi MiMo' && /^(?:tp|ttp)-/.test(key)) return mimoRegions[region];
  return providers[provider].base_url;
}
export async function expireHosted(db) {
  await db.prepare(`UPDATE inference_requests SET status='failed',error='调用超时，已退回预占 ACU',completed_at=?
    WHERE capacity_day IS NOT NULL AND status='running' AND started_at<?`).bind(now(),now()-120).run();
}
async function pools(env,user) {
  const db=env.DB;
  const balance=(await db.prepare('SELECT COALESCE(SUM(credits),0) AS n FROM ledger_entries WHERE user_id=?').bind(user.id).first()).n;
  const rows=(await db.prepare(capacity).bind(now(),user.id).all()).results;
  const output=new Map();
  for (const row of rows) {
    const live=availability(row,env);
    const item=output.get(row.pool) || {id:row.pool,provider:row.provider,model:row.model,plan:row.plan,balance,available_nodes:0,available_tokens:0};
    if (live?.tokens>0) {
      item.available_nodes++;
      item.available_tokens=Math.min(Number.MAX_SAFE_INTEGER,item.available_tokens+live.tokens);
    }
    output.set(row.pool,item);
  }
  return [...output.values()];
}

export async function publicCapacity(env) {
  const rows=(await env.DB.prepare(capacity).bind(now(),'').all()).results;
  const live=rows.filter(row=>availability(row,env)?.tokens>0);
  return {as_of:now(),available_nodes:live.length,pools:new Set(live.map(row=>row.pool)).size,
    available_tokens:live.reduce((sum,row)=>sum+(row.unlimited?0:availability(row,env).tokens),0),
    has_unlimited:live.some(row=>row.unlimited)};
}

async function createCredential(env,user,input,respond,error) {
  const db=env.DB;
  const {provider,model,plan,scope,license,api_key:key,sharing_mode:mode,window_start:start,window_end:end,daily_cap:cap,
    timezone_name:zone,authorization_reference:reference,authorized_sharing:authorized,mimo_region:region='cn'} = input;
  if (!Object.hasOwn(mimoRegions,region)) return error(400,'INVALID_REGION','请选择有效的小米套餐集群');
  const config=Object.hasOwn(providers,provider) && providers[provider];
  const apiModel=config && Object.hasOwn(config.models,model) && config.models[model];
  const rate=rates.rates.find(r=>r.provider===provider && r.model===model);
  if (typeof apiModel!=='string' || !rate) return error(400,'UNSUPPORTED_PROVIDER_MODEL','该供应商或模型暂不支持托管调度');
  const unlimited=!!await db.prepare(`SELECT 1 FROM users u WHERE u.id=? AND ${administrator}`).bind(user.id).first();
  if (!['prepaid','billing','reserved','partner','personal-plan','team-plan','authorized-plan','free-tier'].includes(plan) ||
    !['network','workspace'].includes(scope) || !['personal-api','personal-authorized','organization-authorized'].includes(license) ||
    !['exclusive','shared'].includes(mode) || ![start,end].every(v=>Number.isInteger(v)&&v>=0&&v<1440) ||
    !Number.isSafeInteger(cap) || cap<1 || (!unlimited && cap>100000000) || typeof zone!=='string' || zone.length>80 ||
    typeof key!=='string' || !/^[!-~]{8,512}$/.test(key)) return error(400,'INVALID_CREDENTIAL','请检查密钥、时区、额度与共享配置');
  try { clock(zone); } catch { return error(400,'INVALID_TIMEZONE','时区无效'); }
  if (scope==='network' && authorized!==true) return error(403,'SHARING_REQUIRED','请确认供应商允许将此额度用于平台共享');
  const review = ['authorized-plan','free-tier','partner'].includes(plan) || (scope==='network' && plan==='personal-plan');
  if (reference != null && (typeof reference!=='string' || reference.length>128)) {
    return error(400,'INVALID_REFERENCE','授权编号最多 128 字');
  }
  if (plan==='free-tier' && !await db.prepare(`SELECT 1 FROM users u WHERE id=? AND ${pro}`).bind(user.id,now()).first()) {
    return error(403,'PRO_REQUIRED','免费 API 容量需要有效的 weavetoken Pro');
  }
  if (['personal-plan','team-plan'].includes(plan) &&
    ((provider==='Alibaba Cloud' && !key.startsWith('sk-sp-')) || (provider==='Xiaomi MiMo' && !/^(?:tp|ttp)-/.test(key)))) {
    return error(400,'PLAN_KEY_REQUIRED','请填写套餐专属 API 密钥');
  }
  const id='cred_'+randomUUID(), node='nod_'+randomUUID(), pool=[provider,model,plan].map(slug).join('/');
  const status=review?'review':'active';
  const encrypted=await seal(env,id,key);
  await db.batch([
    db.prepare("INSERT INTO nodes(id,user_id,token_hash,provider,model,plan,pool,license,scope,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,'active',?)")
      .bind(node,user.id,hash(randomUUID()),provider,model,plan,pool,license,scope,now()),
    db.prepare(`INSERT INTO hosted_credentials(id,node_id,user_id,key_ciphertext,protocol,base_url,api_model,window_start,window_end,
      timezone_offset,timezone_name,authorization_reference,sharing_mode,daily_cap,status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,0,?,?,?,?,?,?)`)
      .bind(id,node,user.id,encrypted,config.protocol,providerUrl(provider,key,region),apiModel,start,end,zone,
        reference?.trim() || '',mode,cap,status,now()),
  ]);
  return respond({id,pool,status,key_hint:review?'已加密，等待授权审核':'已加密'},201);
}

async function callProvider(env,row,prompt,maxTokens,nativeRequest) {
  let key;
  try { key=await open(env,row); } catch { throw new Error('供应商凭证无法解密，请重新托管密钥'); }
  // Never send a vaulted key to a user-provided URL or follow redirects.
  const region=row.base_url===mimoRegions.sgp?'sgp':'cn';
  const base=providerUrl(row.provider,key,region);
  if (row.base_url!==base || row.api_model!==providers[row.provider].models[row.model]) throw new Error('路由配置已失效');
  const mimoPlan=row.provider==='Xiaomi MiMo' && /^(?:tp|ttp)-/.test(key);
  if (nativeRequest && !mimoPlan && row.protocol!=='anthropic') throw new Error('供应商未配置 Anthropic 工具接口');
  const anthropic=row.protocol==='anthropic'||Boolean(nativeRequest);
  const endpoint=nativeRequest&&mimoPlan?base.replace(/\/v1$/,'/anthropic/v1')+'/messages':base+(anthropic?'/messages':'/chat/completions');
  const headers={'Content-Type':'application/json',...(mimoPlan?{'api-key':key}:anthropic?{'x-api-key':key,'anthropic-version':'2023-06-01'}:{Authorization:'Bearer '+key})};
  const mimo=row.provider==='Xiaomi MiMo';
  const outputKey=row.provider==='OpenAI'||mimo?'max_completion_tokens':'max_tokens';
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),25000);
  let response;
  try { response=await fetch(endpoint,{method:'POST',headers,redirect:'manual',signal:controller.signal,
    body:JSON.stringify(nativeRequest ? {...nativeRequest,model:row.api_model,max_tokens:maxTokens,stream:false} : {model:row.api_model,messages:[{role:'user',content:prompt}],[outputKey]:maxTokens,stream:false,...(mimo&&!mimoPlan?{thinking:{type:'disabled'}}:{})})});
  } catch (cause) {
    console.error('provider transport',row.provider,new URL(endpoint).hostname,cause.name,
      String(cause.message || '').replace(/[^a-zA-Z0-9 .:_-]/g,' ').slice(0,160));
    throw new Error(controller.signal.aborted ? '供应商响应超时' : '供应商网络连接失败');
  } finally { clearTimeout(timeout); }
  if (!response.ok && mimoPlan) {
    const failure = await response.json().catch(()=>null);
    const message = String(failure?.error?.message || failure?.message || '');
    if (/unsupported model/i.test(message)) throw new Error('供应商套餐不支持该模型，请选择套餐当前支持的模型并重新托管');
  }
  if (!response.ok) throw new Error(`供应商拒绝调用（HTTP ${response.status}）`);
  let result;
  try { result=await response.json(); } catch { throw new Error('供应商返回了无法解析的响应'); }
  if (result.model!==row.api_model) throw Object.assign(new Error('供应商返回的模型与申报不一致，已暂停此凭证并停止结算'),{code:'MODEL_MISMATCH'});
  const input=result.usage?.[anthropic?'input_tokens':'prompt_tokens'];
  const output=result.usage?.[anthropic?'output_tokens':'completion_tokens'];
  const content=anthropic?result.content?.filter(part=>part.type==='text').map(part=>part.text).join(''):result.choices?.[0]?.message?.content;
  if (typeof result.id!=='string'||!result.id||result.id.length>254||(nativeRequest ? !Array.isArray(result.content) : typeof content!=='string'||!content.trim())||
    ![input,output].every(value=>Number.isSafeInteger(value)&&value>=0)||input+output<1) throw new Error('供应商没有返回可核验的用量回执');
  return {id:result.id,input,output,content,native:nativeRequest?result:null};
}

function externalResponse(result,anthropic) {
  if (!anthropic) return result;
  const choice=result.choices[0];
  return {id:result.id,type:'message',role:'assistant',model:result.model,
    content:[{type:'text',text:choice.message.content}],stop_reason:choice.finish_reason==='length'?'max_tokens':'end_turn',stop_sequence:null,
    usage:{input_tokens:result.usage.prompt_tokens,output_tokens:result.usage.completion_tokens}};
}

function sendInference(result,anthropic,stream,respond) {
  const message=result.type==='message'?result:externalResponse(result,anthropic);
  if (!stream) return respond(message);
  const events=[];
  const emit=(type,data={})=>events.push(`event: ${type}\ndata: ${JSON.stringify({type,...data})}\n\n`);
  emit('message_start',{message:{...message,content:[],stop_reason:null,stop_sequence:null,usage:{...message.usage,output_tokens:0}}});
  message.content.forEach((block,index)=>{
    if (block.type==='text'||block.type==='tool_use') {
      const tool=block.type==='tool_use';
      emit('content_block_start',{index,content_block:tool?{...block,input:{}}:{...block,text:''}});
      emit('content_block_delta',{index,delta:tool?{type:'input_json_delta',partial_json:JSON.stringify(block.input)}:{type:'text_delta',text:block.text}});
    } else emit('content_block_start',{index,content_block:block});
    emit('content_block_stop',{index});
  });
  emit('message_delta',{delta:{stop_reason:message.stop_reason,stop_sequence:message.stop_sequence},usage:message.usage});
  emit('message_stop');
  return new Response(events.join(''),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store'}});
}

async function inference(request,env,user,input,respond,error,external) {
  const db=env.DB;
  const pool=external?input.model:input.pool;
  const anthropic=new URL(request.url).pathname==='/v1/messages';
  const message=Array.isArray(input.messages)&&input.messages.length===1&&input.messages[0]?.role==='user' ? input.messages[0].content : null;
  const nativeRequest=anthropic&&(input.stream===true||input.system||input.tools?.length||message===null)
    && Array.isArray(input.messages)&&input.messages.length
    ? Object.fromEntries(['messages','system','tools','tool_choice','stop_sequences','temperature','top_p'].filter(key=>input[key]!==undefined).map(key=>[key,input[key]]))
    : null;
  const stream=Boolean(nativeRequest&&input.stream===true);
  const prompt=nativeRequest ? JSON.stringify(nativeRequest) : !external ? input.prompt : Array.isArray(message)&&message.length>0&&message.every(block=>block?.type==='text'&&typeof block.text==='string')
    ? message.map(block=>block.text).join('\n') : message;
  const max=input.max_completion_tokens??input.max_tokens??512;
  const key=request.headers.get('Idempotency-Key') || (external ? randomUUID() : '');
  if (typeof pool!=='string'||pool.length>160||typeof prompt!=='string'||!prompt.trim()||
    !Number.isSafeInteger(max)||max<1||!key||key.length>128||(!nativeRequest&&(input.stream===true||(external&&(input.tools?.length||input.system))))) {
    return error(400,'INVALID_REQUEST','请选择容量池并提交单轮非流式文本请求');
  }
  await expireHosted(db);
  const prior=()=>db.prepare('SELECT * FROM inference_requests WHERE requester_id=? AND idempotency_key=?').bind(user.id,key).first();
  const replay=row=>{
    if (row.pool!==pool||row.prompt!==prompt||row.max_tokens!==max) return error(409,'KEY_CONFLICT','操作编号已用于另一请求');
    if (!external) return respond({id:row.id,status:row.status},201);
    if (row.status==='succeeded') return sendInference(JSON.parse(row.response_json),anthropic,stream,respond);
    return error(row.status==='running'?409:502,'INFERENCE_UNAVAILABLE',row.error||'请求仍在处理中');
  };
  const existing=await prior();
  if (existing) return replay(existing);
  const tokens=max+bytes(prompt).length+4096;
  if (!Number.isSafeInteger(tokens)) return error(400,'INVALID_REQUEST','请求额度超出可计量范围');
  const rows=(await db.prepare(capacity+' AND n.pool=? ORDER BY c.last_used,c.id LIMIT 50').bind(now(),user.id,pool).all()).results;
  const id='req_'+randomUUID();
  for (const row of rows) {
    const live=availability(row,env);
    const rate=rates.rates.find(r=>r.provider===row.provider&&r.model===row.model)?.acu_per_basis;
    if (!live||live.tokens<tokens||!Number.isSafeInteger(rate)||rate<1) continue;
    const reserve=Math.ceil(tokens*rate/1000);
    if (!Number.isSafeInteger(reserve)) return error(400,'INVALID_REQUEST','预占额度超出可计量范围');
    try {
      await db.prepare(`INSERT INTO inference_requests(id,requester_id,node_id,pool,prompt,max_tokens,reserved_credits,status,
        idempotency_key,created_at,started_at,capacity_reserved_tokens,rate_per_mille,rate_version,capacity_day)
        VALUES (?,?,?,?,?,?,?,'running',?,?,?,?,?,?,?)`).bind(id,user.id,row.node_id,pool,prompt,max,reserve,key,
          now(),now(),tokens,rate,rates.version,live.day).run();
    } catch(cause) {
      const concurrent=await prior();
      if (concurrent) return replay(concurrent);
      if (String(cause).includes('NO_CAPACITY')) continue;
      if (String(cause).includes('INSUFFICIENT_ACU')) return error(409,'INSUFFICIENT_ACU','可用 ACU 不足');
      throw cause;
    }
    let settling=false;
    try {
      const receipt=await callProvider(env,row,prompt,max,nativeRequest);
      const actual=Math.ceil((receipt.input+receipt.output)*rate/1000);
      if (actual>reserve || receipt.input+receipt.output>tokens) throw new Error('供应商用量超过预占额度，已停止结算');
      const result=receipt.native ? {...receipt.native,id} : {id,object:'chat.completion',created:now(),model:row.api_model,choices:[{index:0,message:{role:'assistant',content:receipt.content},finish_reason:'stop'}],
        usage:{prompt_tokens:receipt.input,completion_tokens:receipt.output,total_tokens:receipt.input+receipt.output}};
      settling=true;
      const posted=await db.prepare(`UPDATE inference_requests SET status='succeeded',response_json=?,actual_credits=?,
        provider_receipt=?,input_count=?,output_count=?,completed_at=? WHERE id=? AND status='running' RETURNING id`)
        .bind(JSON.stringify(result),actual,receipt.id,receipt.input,receipt.output,now(),id).first();
      if (!posted) return error(409,'REQUEST_EXPIRED','请求已超时退回预占 ACU');
      return external?sendInference(result,anthropic,stream,respond):respond({id,status:'succeeded'},201);
    } catch(cause) {
      const reason=/^(供应商|路由配置)/.test(cause.message)?cause.message:settling?'回执写入账本失败':'模型调用失败';
      const detail=reason+'，已退回预占 ACU';
      if (settling) console.error('hosted settlement failed',id,cause.name);
      const failed=db.prepare("UPDATE inference_requests SET status='failed',error=?,completed_at=? WHERE id=? AND status='running'").bind(detail,now(),id);
      if (cause.code==='MODEL_MISMATCH') {
        await db.batch([failed,db.prepare("UPDATE hosted_credentials SET status='invalid' WHERE id=?").bind(row.id)]);
      } else await failed.run();
      return external?error(502,'UPSTREAM_FAILED',detail):respond({id,status:'failed'},201);
    }
  }
  return error(409,'NO_CAPACITY','所选模型没有可用容量，请检查节点、时段和额度');
}

export async function accessAccount(request,env) {
  const bearer=request.headers.get('Authorization');
  const key=bearer ? bearer.match(/^Bearer (cm_live_[a-f0-9]{64})$/)?.[1] : request.headers.get('x-api-key');
  if (!/^cm_live_[a-f0-9]{64}$/.test(key || '')) return null;
  const user=await env.DB.prepare(`SELECT u.id,u.email FROM access_keys k JOIN users u ON u.id=k.user_id
    WHERE k.token_hash=? AND k.status='active'`).bind(hash(key)).first();
  return user && allowedEmail(user.email,env) ? user : null;
}

export async function hostedRouting(request,env,user,respond,error) {
  const db=env.DB, url=new URL(request.url), path=url.pathname;
  const external=path.startsWith('/v1/');
  const write=request.method==='POST';
  if (write&&!external&&request.headers.get('Origin')!==url.origin) return error(403,'ORIGIN_DENIED','仅允许本站请求');
  if (!write&&request.method!=='GET') return error(405,'METHOD_DENIED','请求方式不支持');
  const credentialStatus=path.match(/^\/api\/credentials\/(cred_[\w-]+)\/status$/)?.[1];
  const approval=path.match(/^\/api\/credentials\/(cred_[\w-]+)\/approve$/)?.[1];
  const requestId=path.match(/^\/api\/inference\/(req_[\w-]+)$/)?.[1];
  const revoke=path.match(/^\/api\/access-keys\/(key_[\w-]+)\/revoke$/)?.[1];
  if (!write) {
    if (path==='/api/credentials') {
      const list=await db.prepare(`SELECT c.id,n.pool,n.provider,n.model,n.plan,n.scope,n.license,c.status,c.daily_cap,c.used_tokens,c.last_used,
        ${administrator} AS unlimited FROM hosted_credentials c JOIN nodes n ON n.id=c.node_id JOIN users u ON u.id=c.user_id
        WHERE c.user_id=? ORDER BY c.created_at DESC LIMIT 100`).bind(user.id).all();
      const unlimited=!!await db.prepare(`SELECT 1 FROM users u WHERE u.id=? AND ${administrator}`).bind(user.id).first();
      return respond({credentials:list.results,unlimited});
    }
    if (path==='/api/credentials/review') {
      if (!await db.prepare(`SELECT 1 FROM users u WHERE u.id=? AND ${administrator}`).bind(user.id).first()) return error(403,'ADMIN_REQUIRED','需要运营管理权限');
      const list=await db.prepare(`SELECT c.id,c.authorization_reference,n.provider,n.model,n.plan,u.public_uid AS uid
        FROM hosted_credentials c JOIN nodes n ON n.id=c.node_id JOIN users u ON u.id=c.user_id
        WHERE c.status='review' ORDER BY c.created_at LIMIT 100`).all();
      return respond({credentials:list.results});
    }
    if (path==='/api/access-keys') {
      const list=await db.prepare('SELECT id,prefix,name,status,last_used,created_at FROM access_keys WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
      return respond({keys:list.results});
    }
    if (path==='/api/reserve-health') {
      const summary=await db.prepare(`SELECT COALESCE(SUM(credits),0) AS outstanding_acu,
        COALESCE(SUM(CASE WHEN kind='credit' AND receipt_id IS NOT NULL THEN credits END),0) AS verified_earned_acu,
        COALESCE(SUM(CASE WHEN kind IN ('signup_grant','pilot_credit','operations_budget') THEN credits END),0) AS promotional_issued_acu
        FROM ledger_entries`).first();
      const earned=await db.prepare(`SELECT pool,SUM(credits) AS amount FROM ledger_entries
        WHERE kind='credit' AND receipt_id IS NOT NULL GROUP BY pool`).all();
      const verified=new Map(earned.results.map(row=>[row.pool,row.amount]));
      const list=(await pools(env,user)).map(({balance,...pool})=>({...pool,verified_earned_acu:verified.get(pool.id)||0}));
      return respond({as_of:now(),summary,pools:list});
    }
    if (['/api/pools','/v1/models'].includes(path)) {
      await expireHosted(db);
      const list=await pools(env,user);
      return respond(external?{object:'list',data:list.filter(p=>p.available_nodes>0).map(p=>({id:p.id,object:'model',owned_by:p.provider}))}:{pools:list});
    }
    if (requestId) {
      await expireHosted(db);
      const row=await db.prepare('SELECT id,status,error,response_json FROM inference_requests WHERE id=? AND requester_id=?').bind(requestId,user.id).first();
      return row?respond({id:row.id,status:row.status,error:row.error,response:row.response_json?JSON.parse(row.response_json):null}):error(404,'REQUEST_MISSING','找不到该请求');
    }
    return error(405,'METHOD_DENIED','请求方式不支持');
  }
  if (revoke) {
    const row=await db.prepare("UPDATE access_keys SET status='revoked' WHERE id=? AND user_id=? RETURNING id").bind(revoke,user.id).first();
    return row?respond({ok:true}):error(404,'KEY_MISSING','找不到调用密钥');
  }
  let input;
  try {
    const raw=await request.text();
    if (!['/api/inference','/v1/chat/completions','/v1/messages'].includes(path) && raw.length>24000) return error(413,'BODY_TOO_LARGE','请求过大');
    input=JSON.parse(raw);
    if (!input||typeof input!=='object'||Array.isArray(input)) throw new Error();
  } catch { return error(400,'INVALID_JSON','请求格式不正确'); }
  if (path==='/api/credentials') return createCredential(env,user,input,respond,error);
  if (approval) {
    if (input.approved!==true) return error(400,'APPROVAL_REQUIRED','请确认已核验供应商授权');
    const row=await db.prepare(`UPDATE hosted_credentials SET status='active' WHERE id=? AND status='review' AND user_id<>?
      AND EXISTS (SELECT 1 FROM users u WHERE u.id=? AND ${administrator}) RETURNING id`).bind(approval,user.id,user.id).first();
    return row?respond({ok:true}):error(403,'REVIEW_DENIED','需要管理员审核他人待审授权');
  }
  if (credentialStatus) {
    if (typeof input.paused!=='boolean') return error(400,'INVALID_STATUS','状态无效');
    const status=input.paused?'paused':'active';
    const row=await db.prepare("UPDATE hosted_credentials SET status=? WHERE id=? AND user_id=? AND status IN ('active','paused') RETURNING id")
      .bind(status,credentialStatus,user.id).first();
    return row?respond({status}):error(404,'CREDENTIAL_MISSING','找不到可操作的凭证');
  }
  if (path==='/api/access-keys') {
    const name=typeof input.name==='string'?input.name.trim():'';
    if (!name||name.length>80) return error(400,'INVALID_NAME','请填写有效的密钥名称');
    const key='cm_live_'+randomBytes(32).toString('hex'), id='key_'+randomUUID();
    await db.prepare("INSERT INTO access_keys VALUES (?,?,?,?,?,'active',NULL,?)").bind(id,user.id,hash(key),key.slice(0,16),name,now()).run();
    return respond({id,api_key:key},201);
  }
  if (['/api/inference','/v1/chat/completions','/v1/messages'].includes(path)) return inference(request,env,user,input,respond,error,external);
  return error(405,'METHOD_DENIED','请求方式不支持');
}
