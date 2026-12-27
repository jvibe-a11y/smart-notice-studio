import test from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/generate.mjs';
const event = {httpMethod:'POST',headers:{'X-App-Access-Code':'a-long-testing-code-123'},body:JSON.stringify({prompt:'가상 학교 안내문'})};
test('server validates access, payload, handles API output, keeps keys private',async()=>{
 const savedFetch=global.fetch;
 delete process.env.GEMINI_API_KEY;delete process.env.APP_ACCESS_CODE;
 assert.equal((await handler(event)).statusCode,503);
 process.env.GEMINI_API_KEY='fake-unit-test-key'; process.env.APP_ACCESS_CODE='a-long-testing-code-123';
 assert.equal((await handler({...event,httpMethod:'GET'})).statusCode,405);
 assert.equal((await handler({...event,headers:{}})).statusCode,401);
 assert.equal((await handler({...event,body:'x'})).statusCode,400);
 assert.equal((await handler({...event,body:JSON.stringify({prompt:'a'.repeat(12001)})})).statusCode,400);
 global.fetch=async(url,opt)=>{assert.match(url,/^https:\/\/generativelanguage\.googleapis\.com/);assert.equal(opt.headers['x-goog-api-key'],'fake-unit-test-key');assert.equal(JSON.parse(opt.body).contents[0].parts[0].text,'가상 학교 안내문');return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'숨김',thought:true},{text:'가상 결과'}]},finishReason:'STOP'}]})}};
 try {
  const result=await handler(event);assert.equal(result.statusCode,200);assert.equal(JSON.parse(result.body).text,'가상 결과');assert.ok(!result.body.includes('fake-unit-test-key'));
  global.fetch=async()=>({ok:false,status:429});assert.equal((await handler(event)).statusCode,429);
  global.fetch=async()=>({ok:false,status:403});assert.equal((await handler(event)).statusCode,502);
 } finally {global.fetch=savedFetch;delete process.env.GEMINI_API_KEY;delete process.env.APP_ACCESS_CODE;}
});
