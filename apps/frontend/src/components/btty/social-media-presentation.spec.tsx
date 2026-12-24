import {telegramStoryIssues,telegramStoryWide,telegramStoryCount} from './social-media-presentation';
test('Telegram square/landscape files warn; portrait rounding is accepted',()=>{
 expect(telegramStoryIssues([{path:'square'}],{square:{width:1000,height:1000}})).toEqual([{tone:'warning',message:telegramStoryWide}]);
 expect(telegramStoryIssues([{path:'vertical'}],{vertical:{width:1080,height:1919}})).toEqual([]);
 expect(telegramStoryIssues([{path:'unknown'}],{})).toEqual([]);
});
test('multiple Story files are reported without deleting or reordering them',()=>{
 const media=[{path:'one'},{path:'two'}];const before=JSON.stringify(media);
 expect(telegramStoryIssues(media,{})).toEqual([{tone:'danger',message:telegramStoryCount}]);
 expect(JSON.stringify(media)).toBe(before);
});
