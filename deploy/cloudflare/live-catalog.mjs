import seed from './catalog-seed.json' with {type:'json'};
import baseline from './catalog.json' with {type:'json'};
const source = 'https://openrouter.ai/api/v1/models';
const names = {openai:'OpenAI',anthropic:'Anthropic',google:'Google',deepseek:'DeepSeek',qwen:'Alibaba Cloud','x-ai':'xAI',mistralai:'Mistral',cohere:'Cohere',minimax:'MiniMax',moonshotai:'Moonshot AI','z-ai':'Zhipu AI',xiaomi:'Xiaomi MiMo',baidu:'Baidu AI Cloud',bytedance:'Volcano Ark',nvidia:'NVIDIA',meta:'Meta','meta-llama':'Meta'};
export function mergeCatalog(data, time) {
  if (!Array.isArray(data) || !data.length || data.length > 20000) throw new Error('Invalid model catalog');
  const result={...baseline, catalog:[...baseline.catalog], hosted_models:Object.fromEntries(
    Object.entries(baseline.hosted_models).map(([name,models])=>[name,[...models]])
  )};
  const catalogKeys=new Set(result.catalog.map(item=>JSON.stringify([item.provider,item.api_model])));
  const hostedKeys=new Set(Object.entries(result.hosted_models).flatMap(([provider,items])=>items.map(item=>JSON.stringify([provider,item.api_model]))));
  for(const entry of data) {
    if(typeof entry.id!=='string' || entry.id.length>200 || typeof entry.name!=='string') continue;
    if(entry.architecture?.output_modalities && !entry.architecture.output_modalities.includes('text')) continue;
    const [prefix,...rest]=entry.id.split('/');
    if(!rest.length || !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(prefix) || Object.hasOwn(Object.prototype,prefix)) continue;
    const provider=Object.hasOwn(names,prefix)?names[prefix]:prefix;
    const api_model=rest.join('/');
    const model=entry.name.slice(0,160);
    const input=Number(entry.pricing?.prompt), output=Number(entry.pricing?.completion);
    const priced=typeof entry.pricing?.prompt==='string' && entry.pricing.prompt.trim() && typeof entry.pricing?.completion==='string' && entry.pricing.completion.trim() && Number.isFinite(input) && Number.isFinite(output) && input>=0 && output>=0 && input<1 && output<1;
    const key=JSON.stringify([provider,api_model]);
    // OpenRouter 报价仅作为路由报价参考，不冒充直连供应商实际账单。
    const item={provider,model,api_model,currency:'USD',status:'reference_only',source_url:source,
      input_price_per_million:priced?input*1e6:null,output_price_per_million:priced?output*1e6:null,
      reference_acu_per_thousand:priced?Math.max(1,Math.round(((input*3+output)/4)*1e9)):null,
      price_source:'openrouter_route',route_model:entry.id,verified_for_settlement:false};
    if(!catalogKeys.has(key)) { result.catalog.push(item); catalogKeys.add(key); }
    else {
      const index=result.catalog.findIndex(row=>row.provider===provider && row.api_model===api_model);
      result.catalog[index]={...result.catalog[index],route_model:entry.id};
    }
    const models=result.hosted_models[provider] ||= [];
    if(!hostedKeys.has(key)) { models.push({name:model,api_model,modality:'text',reference_only:true}); hostedKeys.add(key); }
  }
  result.live_sync={source_url:source,synced_at:time,refresh_seconds:21600,status:'current',pricing_note:'OpenRouter 路由参考报价；未核验直接供应商价格，不自动用于结算',reference_formula:'max(1, round((输入单价×3+输出单价)/4×1000))；单价单位 USD/百万 token'};
  return result;
}
export async function liveCatalog(env) {
  const key='live-model-catalog-v2';
  try {
    const row=await env.DB?.prepare('SELECT payload, synced_at FROM model_catalog_cache WHERE id=?').bind(key).first();
    if(row) {
      const result=JSON.parse(row.payload);
      result.rates=baseline.rates;
      for (const [provider,models] of Object.entries(baseline.hosted_models)) {
        const published=new Set(models.map(model=>model.api_model));
        result.hosted_models[provider]=[...models,...(result.hosted_models[provider]||[]).filter(model=>!published.has(model.api_model))];
      }
      if(Date.now()/1000-row.synced_at>43200) result.live_sync.status='stale';
      return result;
    }
  } catch { /* 数据库短暂不可用时保留随版本发布的目录。 */ }
  return {...seed,live_sync:{...seed.live_sync,status:Date.now()/1000-seed.live_sync.synced_at>43200?'stale':'snapshot'}};
}
export async function refreshCatalog(env) {
  const response=await fetch(source,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(!response.ok) throw new Error('Model source unavailable');
  const payload=await response.json();
  const now=Math.floor(Date.now()/1000), result=mergeCatalog(payload.data,now);
  await env.DB.prepare('INSERT OR REPLACE INTO model_catalog_cache(id,payload,synced_at) VALUES (?,?,?)').bind('live-model-catalog-v2',JSON.stringify(result),now).run();
  return result;
}
