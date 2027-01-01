import {telegramPreviewOptions,telegramAttachmentName, telegramPlan, telegramLength, telegramMediaIssue, telegramSettingsIssue} from '@gitroom/helpers/utils/telegram-plan';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';

const photo = {mime:'image/jpeg'};
const video = {mime:'video/mp4'};
const pdf = {mime:'application/pdf'};

test.each(Array.from({length:11},(_,i)=>i))('G%02i preserves all positions and uses valid group sizes', n=>{
  const files = Array.from({length:n},(_,i)=>i%2 ? video : photo);
  const photos=telegramPlan(Array(n).fill(photo),'Текст');
  expect(photos.steps.map(s=>s.count)).toEqual([
    ...Array(Math.floor(n/10)).fill(10),...(n%10 || !n ? [n%10] : []),
  ]);
  if (n%10===1) expect(photos.steps[photos.steps.length-1].method).toBe('sendPhoto');
  const plan = telegramPlan(files,'Текст');
  expect(plan.issue).toBeUndefined();
  expect(plan.messages).toBe(n||1);
  expect(plan.steps.filter(s=>s.text)).toHaveLength(1);
  expect(plan.steps[0].text).toBe(true);
  expect(plan.steps.flatMap(s=>files.slice(s.start,s.start+s.count))).toEqual(files);
  for(const s of plan.steps) {
    expect(s.count).toBeLessThanOrEqual(10);
    expect(s.method).toBe(s.count>1 ? 'sendMediaGroup' : !s.count ? 'sendMessage'
      : files[s.start].mime==='video/mp4' ? 'sendVideo' : 'sendPhoto');
  }
  expect(plan.albums).toBe(Math.floor(n/10)+Number(n%10>1));
});

test.each([...Array.from({length:11},(_,i)=>i+11),30,100])('G%02i blocks excess attachments before planning',n=>{
  for(const files of [Array(n).fill(photo),Array.from({length:n},(_,i)=>i%2 ? photo : video),Array(n).fill(pdf)]){
    for(const text of ['Подпись','Я'.repeat(3000)]){
      expect(telegramPlan(files,text)).toMatchObject({issue:'MEDIA_COUNT',steps:[],messages:0,albums:0});
    }
  }
});

test('ten photos and 3000 characters create one album and one text message',()=>{
  expect(telegramPlan(Array(10).fill(photo),'я'.repeat(3000)).steps).toEqual([
    {method:'sendMediaGroup',start:0,count:10,text:false},
    {method:'sendMessage',start:10,count:0,text:true},
  ]);
});

test.each([1023,1024,1025,4095,4096,4097,5000])('L and M lengths %i use visible code points',length=>{
  const body='<p><b>'+'Я'.repeat(length-1)+'</b>&amp;</p>';
  const post=formatSocialPost(body,'html','telegram');
  expect(telegramLength(post.text)).toBe(length);
  for (const files of [[],[photo],[photo,video],[video],[pdf],[photo,pdf],Array(10).fill(photo)]) {
    const plan=telegramPlan(files,post.text);
    expect(plan.issue).toBe(length>4096 ? 'TEXT' : undefined);
    expect(plan.steps.filter(s=>s.text)).toHaveLength(1);
    expect(plan.steps.find(s=>s.text)?.method==='sendMessage').toBe(!files.length || length>1024);
    expect(plan.messages).toBe(files.length+Number(!files.length || length>1024));
  }
  for (const telegramMode of ['audio','voice','file']) {
    const audio=telegramPlan([{mime:'audio/mpeg'}],post.text,{telegramMode});
    expect(audio.issue).toBe(length>4096?'TEXT':undefined);
    expect(audio.steps.filter(step=>step.text)).toHaveLength(1);
    expect(audio.steps.at(-1)?.method==='sendMessage').toBe(length>1024);
  }
});

test('T08, T10 and T13 preserve nonbreaking spaces, nested items, links and emoji',()=>{
  const body='<ul><li>A&nbsp;B<ol start="3"><li><b>В</b></li><li>C</li></ol></li><li>Г</li></ul>';
  const post=formatSocialPost(body,'html','telegram');
  expect(post.text).toBe('• A\u00a0B\n  3. В\n  4. C\n• Г');
  expect(post.message).toContain('3. <b>В</b>');
  expect(telegramLength('👩🏽‍💻🇷🇺')).toBe(6);
  expect(telegramPlan([],'A'.repeat(4090)+'👩🏽‍💻🇷🇺').issue).toBeUndefined();
  expect(telegramPlan([photo],'A'.repeat(1018)+'👩🏽‍💻🇷🇺').steps).toHaveLength(1);
});

test('stage 3 · the keyboard goes on the text after an album and on a single photo itself',()=>{
  const button={label:'Открыть',url:'https://telegram.org/'};
  const settings={bttyTelegram:{button}};
  expect(telegramPlan([photo,video],'Текст',settings).steps).toEqual([
    {method:'sendMediaGroup',start:0,count:2,text:false},
    {method:'sendMessage',start:2,count:0,text:true},
  ]);
  expect(telegramPlan([photo],'Текст',settings).steps).toEqual([{method:'sendPhoto',start:0,count:1,text:true}]);
  expect(telegramPlan([photo,video],'',settings).issue).toBe('BUTTON');
  expect(telegramSettingsIssue({bttyTelegram:{button:{...button,url:'javascript:alert(1)'}}})).toBe('BUTTON');
  expect(telegramSettingsIssue({bttyTelegram:{button:{...button,rows:[[button],[button]]}}})).toBeUndefined();
  expect(telegramSettingsIssue({bttyTelegram:{button:{...button,rows:[Array(9).fill(button)]}}})).toBe('BUTTON');
});

test('stage 3 · plan and preview keep the selected link, poll and place in order',()=>{
  const link='https://telegram.org/';
  expect(telegramPreviewOptions({bttyLinkPreview:{enabled:false,url:link}})).toEqual({is_disabled:true});
  expect(telegramPreviewOptions({bttyLinkPreview:{enabled:true,url:link,above:true,size:'small'}}))
    .toEqual({url:link,show_above_text:true,prefer_small_media:true});
  const poll={question:'Вопрос',options:['Да','Нет'],anonymous:true,quiz:true,correct:[0],explanation:'Ответ'};
  const locationPoint={lat:55.75,lon:37.62,zoom:12,address:'Москва'};
  const settings={bttyTelegram:{poll,locationPoint,location:'Красная площадь'}};
  const plan=telegramPlan([photo],'Подпись',settings);
  expect(plan.issue).toBeUndefined();
  expect(plan.steps.map(step=>step.method)).toEqual(['sendPhoto','sendPoll','sendVenue']);
  expect(plan.messages).toBe(3);
  expect(telegramPlan([], '', {bttyTelegram:{poll}}).steps[0].method).toBe('sendPoll');
  expect(telegramPlan([], '', {bttyTelegram:{poll:{...poll,options:Array(13).fill('А')}}}).issue).toBe('POLL');
  expect(telegramPlan([], '', {bttyTelegram:{poll:{...poll,correct:[2]}}}).issue).toBe('POLL');
  expect(telegramPlan([], '', {bttyTelegram:{poll:{...poll,explanation:'a'.repeat(201)}}}).issue).toBe('POLL');
  expect(telegramPlan([], '', {bttyTelegram:{location:'Москва',locationPoint:{lat:91,lon:0}}}).issue).toBe('LOCATION');
});

test('a titled photo, video and PDF share a file album with one caption',()=>{
  const settings={bttyFileDetails:[{title:'Тестовое фото',description:'Описание'},null,null]};
  expect(telegramSettingsIssue(settings)).toBeUndefined();
  expect(telegramPlan([photo,video,pdf],'Текст',settings)).toMatchObject({
    documents:true,steps:[{method:'sendMediaGroup',start:0,count:3,text:true}],
  });
  expect(telegramAttachmentName('1.jpg','Тестовое фото')).toBe('Тестовое фото.jpg');
  expect(telegramAttachmentName('1.pdf','Счёт.pdf')).toBe('Счёт.pdf');
  expect(telegramSettingsIssue({bttyFileDetails:[{title:'../file',description:''}]})).toBe('EXTRA');
});

test('document albums keep the confirmed file behavior and stay limited to 10',()=>{
  expect(telegramPlan([video,pdf,photo],'тест')).toMatchObject({documents:true,albums:1,messages:3});
  expect(telegramPlan([pdf],'').steps[0].method).toBe('sendDocument');
  expect(telegramPlan([...Array(10).fill(photo),pdf],'').issue).toBe('MEDIA_COUNT');
  expect(telegramPlan([],' \n\u00a0').issue).toBe('TEXT');
});

test('E07, E20, E21 and file limits distinguish corruption, compatibility and size',()=>{
  expect(telegramMediaIssue({mime:'image/webp'})).toBeUndefined();
  expect(telegramMediaIssue({mime:'image/webp',animated:true})).toBe('ANIMATION');
  expect(telegramMediaIssue({...photo,width:960,height:48})).toBeUndefined();
  expect(telegramMediaIssue({...photo,width:960,height:47})).toBe('PHOTO_RATIO');
  expect(telegramMediaIssue({...photo,width:5000,height:5000})).toBeUndefined();
  expect(telegramMediaIssue({...photo,width:6200,height:3801})).toBe('PHOTO_DIMENSIONS');
  expect(telegramMediaIssue({...video,codec:'hevc'})).toBe('VIDEO_CODEC');
  expect(telegramMediaIssue({...video,duration:0})).toBe('VIDEO_DURATION');
  for(const file of [photo,video,pdf]){
    const limit=(file===photo ? 10 : 50)*1024**2;
    expect(telegramMediaIssue({...file,byteSize:limit})).toBeUndefined();
    expect(telegramMediaIssue({...file,byteSize:limit+1})).toBe(file===photo ? 'PHOTO_SIZE' : 'FILE_SIZE');
  }
});

test('do not silently discard settings or additional actions',()=>{
  expect(telegramSettingsIssue({disable_sound:true,pin:false})).toBeUndefined();
  expect(telegramSettingsIssue({send_in_circle:true})).toBeUndefined();
  expect(telegramPlan([photo],'тест',{send_in_circle:true}).issue).toBe('CIRCLE');
  expect(telegramSettingsIssue({pin:true})).toBe('PIN');
  for(const field of ['button','location','firstComment','poll','repost','link'])
    expect(telegramSettingsIssue({}, {[field]:'saved'})).toBeDefined();
});

test.each([59,60,61])('video note at %i seconds with independent text',duration=>{
  const media={...video,width:320,height:320,duration,codec:'avc',audioCodec:'aac'};
  const plan=telegramPlan([media],'Кружок',{send_in_circle:true});
  expect(plan.steps.map(step=>step.method)).toEqual(duration<=60?['sendVideoNote','sendMessage']:['sendVideo']);
  expect(plan.steps.filter(step=>step.text)).toHaveLength(1);
  expect(plan.fallback).toBe(duration>60?'NOTE_DURATION':undefined);
  expect(telegramPlan([{...media,width:640}],'',{send_in_circle:true}).fallback).toBe('NOTE_SHAPE');
  expect(telegramPlan([{...media,duration:60,byteSize:10485761}],'',{send_in_circle:true}).fallback).toBe('NOTE_SIZE');
});

test('file mode preserves order and supports formats outside the native player',()=>{
  const files=[photo,{mime:'image/gif'},pdf,{mime:'audio/ogg',codec:'opus'},{mime:'video/mp4',codec:'hevc'}];
  const plan=telegramPlan(files,'Файлы');
  expect(plan).toMatchObject({documents:true,messages:5,steps:[{method:'sendMediaGroup',start:0,count:5,text:true}]});
  expect(telegramPlan([files[4]],'').issue).toBe('VIDEO_CODEC');
  expect(telegramPlan([files[4]],'',{telegramMode:'file'}).steps[0].method).toBe('sendDocument');
  expect(telegramPlan([{mime:'application/zip'}],'').steps[0].method).toBe('sendDocument');
  expect(telegramPlan([{mime:'text/plain'}],'').steps[0].method).toBe('sendDocument');
  const gif={mime:'image/gif'};
  expect(telegramPlan([gif],'').steps[0].method).toBe('sendAnimation');
  for (const other of [photo,video,gif]) {
    expect(telegramPlan([gif,other],'').issue).toBe('GIF_GROUP');
    expect(telegramPlan([other,gif],'',{telegramMode:'file'})).toMatchObject({
      documents:true,steps:[{method:'sendMediaGroup',count:2}],
    });
  }
  expect(telegramPlan([{...video,audioCodec:'aac'}],'',{telegramMode:'animation'}).issue).toBe('ANIMATION_VIDEO');
  expect(telegramPlan([{...video,audioCodec:null}],'',{telegramMode:'animation'}).steps[0].method).toBe('sendAnimation');
});

test('audio, voice and file are explicit and type checked',()=>{
  const tracks=[{mime:'audio/mpeg'},{mime:'audio/mp4',codec:'aac'}];
  expect(telegramPlan(tracks,'',{telegramMode:'audio'}).steps[0].method).toBe('sendMediaGroup');
  expect(telegramPlan([tracks[0]],'',{telegramMode:'audio'}).steps[0].method).toBe('sendAudio');
  expect(telegramPlan([{mime:'audio/ogg',codec:'opus'}],'',{telegramMode:'voice'}).steps[0].method).toBe('sendVoice');
  expect(telegramPlan(tracks,'',{telegramMode:'voice'}).issue).toBe('VOICE');
  expect(telegramPlan([{mime:'audio/ogg',codec:'vorbis'}],'',{telegramMode:'voice'}).issue).toBe('AUDIO_CODEC');
  expect(telegramPlan([{mime:'audio/flac'}],'',{telegramMode:'audio'}).issue).toBe('MUSIC');
});
