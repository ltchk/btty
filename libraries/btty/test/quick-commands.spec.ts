import {runQuickCommand} from '../src/content/quick-commands';

const key = process.env.BTTY_POLZA_API_KEY;
const org = process.env.BTTY_POLZA_ORG_ID;
const request = {command:'hashtags',text:'Яблони в саду. #Сад'};
const response = (content:string)=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}]}));
beforeEach(()=>{
  process.env.BTTY_POLZA_API_KEY='test-only';
  process.env.BTTY_POLZA_ORG_ID='org-a';
  jest.spyOn(global,'fetch').mockResolvedValue(response('{"tags":["#сад","#Яблони","#яблони","<b>","#Уход"]}'));
});
afterEach(()=>{
  jest.restoreAllMocks();
  if(key===undefined) delete process.env.BTTY_POLZA_API_KEY;
  else process.env.BTTY_POLZA_API_KEY=key;
  if(org===undefined) delete process.env.BTTY_POLZA_ORG_ID;
  else process.env.BTTY_POLZA_ORG_ID=org;
});

test('only the configured organization can send text, with no arbitrary model or URL',async()=>{
  await expect(runQuickCommand('org-b','actor',request)).rejects.toMatchObject({status:503});
  await expect(runQuickCommand('org-a','actor',{...request,model:'other'})).rejects.toMatchObject({status:422});
  await expect(runQuickCommand('org-a','actor',{...request,text:'  '})).rejects.toMatchObject({status:422});
  expect(fetch).not.toHaveBeenCalled();
});

test('hashtags exclude duplicate, existing and unsafe tags',async()=>{
  expect(await runQuickCommand('org-a','actor',request)).toEqual({text:'#Яблони #Уход'});
  const [url,options] = (fetch as jest.Mock).mock.calls[0];
  expect(url).toBe('https://polza.ai/api/v1/chat/completions');
  expect(options.redirect).toBe('error');
  const input = JSON.parse(options.body);
  expect(input.model).toBe('openai/gpt-4o-mini');
  expect(input.messages[1]).toEqual({role:'user',content:request.text});
});

test('custom prompts work with an empty post and edited presets retain their output contract',async()=>{
  const mocked = fetch as jest.Mock;
  mocked.mockResolvedValueOnce(response('Новый пост'));
  await expect(runQuickCommand('org-a','actor',{command:'custom',prompt:'Напиши о весне',text:''})).resolves.toEqual({text:'Новый пост'});
  expect(JSON.parse(mocked.mock.calls[0][1].body).messages[0].content).toContain('Напиши о весне');
  await expect(runQuickCommand('org-a','actor',{...request,prompt:'Теги о садоводстве'})).resolves.toEqual({text:'#Яблони #Уход'});
  expect(JSON.parse(mocked.mock.calls[1][1].body).messages[0].content).toContain('Теги о садоводстве');
  await expect(runQuickCommand('org-a','actor',{command:'custom',text:'Текст'})).rejects.toMatchObject({status:422});
  await expect(runQuickCommand('org-a','actor',{...request,prompt:'а'.repeat(4001)})).rejects.toMatchObject({status:422});
  expect(mocked).toHaveBeenCalledTimes(2);
});

test('provider errors are sanitized, not retried, and release the pending slot',async()=>{
  (fetch as jest.Mock).mockResolvedValueOnce(new Response('private response',{status:402}))
    .mockResolvedValueOnce(response('invalid json'));
  await expect(runQuickCommand('org-a','actor',request)).rejects.toMatchObject({status:402});
  await expect(runQuickCommand('org-a','actor',request)).rejects.toMatchObject({status:502});
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('a concurrent click cannot incur a second charge',async()=>{
  const job=runQuickCommand('org-a','actor',request);
  await expect(runQuickCommand('org-a','actor',request)).rejects.toMatchObject({status:429});
  await job;
  expect(fetch).toHaveBeenCalledTimes(1);
});
