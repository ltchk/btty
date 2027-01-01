// Run against the compiled local image, with no network or bot credentials.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const path = require('node:path');
const sharp = require('sharp');
const {createRelay} = require('../../../infra/local/telegram-relay.cjs');
const chat = {id:-1001,title:'Test',type:'channel',username:'test'};
const bot = {id:12345,is_bot:true};
const payload = {chatId:String(chat.id),botId:String(bot.id),title:chat.title,username:chat.username,text:'Проверка',parseMode:'html',silent:true};
const request = {chat:payload.chatId,botToken:'12345:synthetic-test-only-token',payload};

async function run(failure, body=request, inspect,route='send') {
  const calls=[];
  const relay=createRelay('local-test',async (url,options)=>{
    const method=url.split('/').pop();
    calls.push(method);
    if(method==='getMe' && failure==='offline')throw Error('offline');
    if(method==='getMe' && failure==='token')return Response.json({ok:false},{status:401});
    if(method==='getChat' && failure==='chat')return Response.json({ok:true,result:{...chat,id:-1002}});
    if(method==='getChatMember' && failure==='access')return Response.json({ok:false},{status:403});
    if(route==='effect'){
      const params=JSON.parse(options.body);
      if(method==='getChat' && params.chat_id==='-1002' && failure==='group-access')
        return Response.json({ok:false},{status:403});
      const group={id:-1002,type:'supergroup',linked_chat_id:chat.id};
      if(method==='getChat')return Response.json({ok:true,result:params.chat_id===String(group.id)
        ? group : {...chat,linked_chat_id:group.id}});
      if(method==='getChatMember')return Response.json({ok:true,result:{user:bot,status:'administrator',
        can_edit_messages:failure!=='rights',can_post_messages:true}});
      if(method==='getUpdates')return Response.json({ok:true,result:[{message:{chat:group,is_automatic_forward:true,message_id:12,
        forward_origin:{type:'channel',chat,message_id:failure==='wrong'?9:7}}}]});
      if(method==='pinChatMessage' || method==='sendMessage'){
        await inspect(method,params);
        return Response.json({ok:true,result:method==='pinChatMessage'?true:{chat:group,message_id:13,
          reply_to_message:{message_id:12}}});
      }
    }
    if(method.startsWith('send')){
      const silent=options.body instanceof FormData ? options.body.get('disable_notification')
        : JSON.parse(options.body).disable_notification;
      assert.equal(String(silent),'true');
      if (inspect) await inspect(method,options.body);
      if(failure==='short')return Response.json({ok:true,result:[{message_id:7,chat}]});
      if(failure==='timeout')throw new DOMException('timeout','TimeoutError');
      if(failure!==undefined)return Response.json({ok:false,parameters:{retry_after:27}},{status:failure});
      return Response.json({ok:true,result:{message_id:7,chat}});
    }
    const result={getMe:bot,getChat:chat,getChatMember:{user:bot,status:'administrator',can_post_messages:failure!=='rights'}};
    return Response.json({ok:true,result:result[method]});
  });
  await new Promise(resolve=>relay.listen(0,'127.0.0.1',resolve));
  try {
    const response=await fetch('http://127.0.0.1:'+relay.address().port+'/'+route,{
      method:'POST',headers:{authorization:'Bearer local-test'},body:JSON.stringify(body),
    });
    const data=response.status===400 ? {code:'BAD_REQUEST'} : await response.json();
    return {data,sends:calls.filter(m=>m.startsWith('send')).length};
  } finally {relay.close();}
}

test('S07 one silent message and all returned IDs',async()=>{
  assert.deepEqual(await run(),{data:{messageId:7,messageIds:[7]},sends:1});
});
for(const [scenario,code,sends] of [
  ['rights','RIGHTS',0],['chat','CHAT',0],['token','TOKEN',0],['access','ACCESS',0],['offline','UNAVAILABLE',0],
  [400,'REJECTED',1],[403,'ACCESS',1],[429,'BUSY',1],[503,'UNKNOWN',1],['timeout','UNKNOWN',1],
]){
  test('S09–S17 '+scenario+' stops at the failure with no automatic retry',async()=>{
    const result=await run(scenario);
    assert.equal(result.data.code,'BTTY_TELEGRAM_'+code);
    assert.equal(result.sends,sends);
    if(scenario===429)assert.equal(result.data.retryAfter,27);
  });
}

test('stage 3 · a keyboard and the selected link are sent with one text message',async()=>{
  const keyboard=[[{text:'Справка',url:'https://telegram.org/faq'}],[{text:'Telegram',url:'https://telegram.org/'}]];
  const linkPreview={url:'https://telegram.org/',show_above_text:true,prefer_small_media:true};
  const result=await run(undefined,{...request,payload:{...payload,keyboard,linkPreview}},(method,raw)=>{
    assert.equal(method,'sendMessage');
    const params=JSON.parse(raw);
    assert.deepEqual(params.reply_markup.inline_keyboard,keyboard);
    assert.deepEqual(params.link_preview_options,linkPreview);
  });
  assert.equal(result.sends,1);
});

test('stage 3 · anonymous quiz and venue are independent messages',async()=>{
  const poll={question:'Вопрос',options:['Да','Нет'],anonymous:true,quiz:true,correct:[1],explanation:'Объяснение'};
  const result=await run(undefined,{...request,method:'sendPoll',payload:{...payload,text:'',poll}},(method,raw)=>{
    assert.equal(method,'sendPoll');
    assert.deepEqual(JSON.parse(raw).correct_option_ids,[1]);
    assert.deepEqual(JSON.parse(raw).options,[{text:'Да'},{text:'Нет'}]);
  });
  assert.equal(result.sends,1);
  assert.equal((await run(undefined,{...request,method:'sendPoll',payload:{...payload,text:'',poll:{...poll,anonymous:false}}})).sends,0);
  const location={lat:55.75,lon:37.62,name:'Площадь',address:'Москва'};
  const place=await run(undefined,{...request,method:'sendVenue',payload:{...payload,text:'',location}},(method,raw)=>{
    assert.equal(method,'sendVenue');
    const body=JSON.parse(raw);
    assert.equal(body.latitude,55.75);
    assert.equal(body.longitude,37.62);
    assert.equal(body.title,'Площадь');
  });
  assert.equal(place.sends,1);
});

test('stage 3 · pin requires the channel right and never clears earlier pins',async()=>{
  const input={botToken:request.botToken,chat:request.chat,botId:payload.botId,action:'pin',messageId:7};
  const result=await run(undefined,input,(method,params)=>{
    assert.equal(method,'pinChatMessage');
    assert.equal(params.message_id,7);
    assert.equal(params.chat_id,chat.id);
  },'effect');
  assert.equal(result.data.done,true);
  assert.equal((await run('rights',input,assert.fail,'effect')).data.code,'BTTY_TELEGRAM_RIGHTS');
});

test('stage 3 · a reply requires an exact automatic forward in the linked discussion',async()=>{
  const input={botToken:request.botToken,chat:request.chat,botId:payload.botId,action:'comment',messageId:7,
    discussionId:'-1002',comment:'Комментарий'};
  const result=await run(undefined,input,(method,params)=>{
    assert.equal(method,'sendMessage');
    assert.equal(params.chat_id,-1002);
    assert.deepEqual(params.reply_parameters,{message_id:12,allow_sending_without_reply:false});
  },'effect');
  assert.equal(result.data.messageId,13);
  assert.equal((await run('wrong',input,assert.fail,'effect')).sends,0);
  assert.deepEqual(await run('group-access',input,assert.fail,'effect'),
    {data:{code:'BTTY_TELEGRAM_DISCUSSION'},sends:0});
  assert.equal((await run(undefined,{...input,discussionId:'-1003'},assert.fail,'effect')).sends,0);
  assert.equal((await run(undefined,{...input,discussionId:request.chat},assert.fail,'effect')).sends,0);
});

async function photoFixture(t) {
  const directory=await fs.mkdtemp('/btty-assets/telegram-test-');
  t.after(()=>fs.rm(directory,{recursive:true,force:true}));
  const photo=await sharp({create:{width:24,height:24,channels:3,background:'blue'}}).png().toBuffer();
  const sha256=createHash('sha256').update(photo).digest('hex');
  await fs.writeFile(path.join(directory,sha256),photo);
  return {organizationId:path.basename(directory),file:{sha256,mime:'image/png',byteSize:photo.length}};
}

test('S18 an incomplete album response preserves the confirmed ID',async t=>{
  const {organizationId,file}=await photoFixture(t);
  const result=await run('short',{...request,organizationId,media:[file,file]});
  assert.deepEqual(result,{data:{code:'BTTY_TELEGRAM_UNKNOWN',messageIds:[7]},sends:1});
});

test('S19 size, MIME and hash mismatches block the provider call',async t=>{
  const {organizationId,file}=await photoFixture(t);
  const wrongHash='a'.repeat(64);
  await fs.copyFile('/btty-assets/'+organizationId+'/'+file.sha256,'/btty-assets/'+organizationId+'/'+wrongHash);
  for(const mismatch of [{byteSize:file.byteSize+1},{mime:'image/jpeg'},{sha256:wrongHash}]){
    const result=await run(undefined,{...request,organizationId,media:[{...file,...mismatch}]});
    assert.deepEqual(result,{data:{code:'BTTY_TELEGRAM_MEDIA'},sends:0});
  }
});

test('file mode preserves the original multipart filename and every byte',async t=>{
  const {organizationId,file}=await photoFixture(t);
  const filename='Бэтти · тест №1 (а&б) + 2.png';
  const result=await run(undefined,{...request,organizationId,method:'sendDocument',media:[{...file,filename}]},async(method,form)=>{
    assert.equal(method,'sendDocument');
    const doc=form.get('document');
    assert.equal(doc.name,filename);
    assert.equal(createHash('sha256').update(Buffer.from(await doc.arrayBuffer())).digest('hex'),file.sha256);
  });
  assert.deepEqual(result,{data:{messageId:7,messageIds:[7]},sends:1});
});

test('a change of method or cover bytes cannot send a different publication',async t=>{
  const {organizationId,file}=await photoFixture(t);
  for(const [method,media] of [['sendVideoNote',[file]],['sendPhoto',[{...file,poster:file}]],['sendPhoto',[{...file,filename:'test.png'}]]]){
    const result=await run(undefined,{...request,organizationId,method,media});
    assert.equal(result.sends,0);
    assert.equal(result.data.code,'BTTY_TELEGRAM_MEDIA');
  }
});
