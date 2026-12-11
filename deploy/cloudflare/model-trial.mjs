import { liveCatalog } from './live-catalog.mjs';

export async function runModelTrial(request, env, respond, error) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return error(403,'ORIGIN_DENIED','仅允许本站请求');
  const body = await request.text();
  if (body.length > 12000) return error(413,'BODY_TOO_LARGE','请求过大');
  let input;
  try { input = JSON.parse(body); } catch { return error(400,'INVALID_JSON','请求格式不正确'); }
  const { model, prompt, key, freeOnly } = input || {};
  if (typeof key !== 'string' || !/^sk-or-[a-zA-Z0-9_-]{16,200}$/.test(key)) return error(400,'INVALID_ROUTER_KEY','请输入有效的 OpenRouter 密钥');
  if (typeof model !== 'string' || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) return error(400,'INVALID_REQUEST','请选择模型并输入 1–2000 字的内容');
  const catalog = await liveCatalog(env);
  const route = catalog.catalog.find(row => row.route_model === model);
  if (freeOnly === true && (!model.endsWith(':free') || route?.input_price_per_million !== 0 ||
    route?.output_price_per_million !== 0)) {
    return error(400,'FREE_ROUTE_REQUIRED','请选择目录中标为免费的指定模型');
  }
  if (!route) return error(400,'MODEL_NOT_IN_CATALOG','此模型不在当前可试跑目录');
  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions',{
      method:'POST', redirect:'error', signal:AbortSignal.timeout(25000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({model,messages:[{role:'user',content:prompt}],max_tokens:128,stream:false,
        modalities:['text'],provider:{allow_fallbacks:false,require_parameters:true}}),
    });
    if (!upstream.ok) {
      const messages = {401:'密钥无效',402:'OpenRouter 余额不足',403:'当前密钥或地区无权调用',429:'上游限流，请稍后再试'};
      return error(502,'MODEL_PROVIDER_REJECTED',messages[upstream.status] || 'OpenRouter 未接受这次请求');
    }
    const result = await upstream.json();
    const text = result.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) return error(502,'MODEL_EMPTY_RESPONSE','上游未返回文本，可能已产生用量');
    const usage = result.usage || {};
    return respond({model:result.model || model,text,usage:{input:usage.prompt_tokens ?? null,output:usage.completion_tokens ?? null}});
  } catch { return error(502,'MODEL_PROVIDER_UNAVAILABLE','暂时无法取得上游响应，请先在 OpenRouter 检查本次用量'); }
}
