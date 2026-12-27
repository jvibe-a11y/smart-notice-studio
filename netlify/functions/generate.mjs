import { timingSafeEqual, createHash } from 'node:crypto';

const reply = (statusCode, payload) => ({
  statusCode, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}, body:JSON.stringify(payload),
});
const digest = value => createHash('sha256').update(value).digest();
export async function handler(event) {
  if (event.httpMethod !== 'POST') return reply(405,{error:'POST 요청만 허용합니다.'});
  const secret = (process.env.APP_ACCESS_CODE || '').trim();
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!secret || secret.length < 16 || !key) return reply(503,{error:'운영자가 Netlify 환경 변수(APP_ACCESS_CODE 및 GEMINI_API_KEY)를 설정해야 합니다.'});
  const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([k,v])=>[k.toLowerCase(),v]));
  const access = headers['x-app-access-code'] || '';
  if (typeof access !== 'string' || access.length > 512 || !timingSafeEqual(digest(access),digest(secret))) return reply(401,{error:'AI 생성 접속 암호가 맞지 않아요.'});
  if (event.isBase64Encoded || typeof event.body !== 'string' || Buffer.byteLength(event.body,'utf8') > 65000) return reply(400,{error:'요청 크기 또는 형식이 올바르지 않아요.'});
  let body;
  try { body=JSON.parse(event.body); } catch {return reply(400,{error:'요청 형식이 올바르지 않아요.'});}
  const prompt = typeof body?.prompt==='string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length>12000) return reply(400,{error:'프롬프트는 1~12,000자 사이로 입력해 주세요.'});
  const model=(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  if (!/^gemini-[a-zA-Z0-9._-]{1,80}$/.test(model)) return reply(503,{error:'운영자가 Gemini 모델 설정을 확인해야 합니다.'});
  try {
    const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:4096}}),
      signal:AbortSignal.timeout(22000)
    });
    if(!res.ok){
      if(res.status===429) return reply(429,{error:'Gemini 사용량 한도에 도달했어요. 잠시 후 다시 시도해 주세요.'});
      if([401,403].includes(res.status)) return reply(502,{error:'Gemini API 키나 프로젝트 권한을 확인해 주세요.'});
      if(res.status===404) return reply(502,{error:'Gemini 모델을 사용할 수 없어요. 운영자가 GEMINI_MODEL을 확인해 주세요.'});
      if(res.status===400) return reply(400,{error:'Gemini가 요청을 처리하지 못했어요. 프롬프트를 확인해 주세요.'});
      return reply(502,{error:'Gemini 응답 오류예요. 잠시 후 다시 시도해 주세요.'});
    }
    const data=await res.json();
    const c=data.candidates?.[0];
    const text=c?.content?.parts?.filter(p=>typeof p.text==='string'&&!p.thought).map(p=>p.text).join('\n').trim();
    if(!text) return reply(422,{error:'Gemini 응답에 안내문이 없어요. 입력을 다시 확인해 주세요.'});
    return reply(200,{text,finishReason:c.finishReason || 'STOP'});
  } catch { return reply(502,{error:'Gemini 연결이 지연되거나 실패했어요. 다시 시도해 주세요.'}); }
}
