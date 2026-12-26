import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import sharp from 'sharp';
import { ValidationMedia } from './capabilities.service';
import { countLength } from '@gitroom/helpers/utils/count.length';
// Reuse native pure validators, never post/auth/fetch. The inspected TikTok
// validator reads image dimensions: on this private facade only, resolve those
// reads to our immutable local files, never a user URL or provider SDK.
export function nativeProviderMetadata(provider:any){
 if(!provider)return null;
 return {identifier:provider.identifier,scopes:provider.scopes||[],validate:async(content:any,media:ValidationMedia[]):Promise<string|null>=>{
  const settings=content.settings||{};
  if(provider.dto){const instance=plainToInstance(provider.dto,settings,{enableImplicitConversion:false});if((await validate(instance as object,{skipMissingProperties:false})).length)return 'BTTY_PROVIDER_SETTINGS_INVALID';}
  const limit=provider.maxLength?.(settings);
  if(typeof limit==='number'&&countLength(provider.identifier,content.body)>limit)return 'BTTY_PROVIDER_TEXT_LIMIT';
  const paths=new Map(media.map(m=>['btty-media://'+m.id+(m.mime==='video/mp4'?'.mp4':'.image'),m.localPath]));
  const facade=Object.create(provider);
  facade.getImageDimensions=async(key:string)=>{const file=paths.get(key);if(!file)throw new Error('Unbound media');const d=await sharp(file).metadata();if(!d.width||!d.height)throw new Error('Missing dimensions');return {width:d.width,height:d.height};};
  const validity=await facade.checkValidity([media.map(m=>({path:[...paths.keys()].find(k=>k.startsWith('btty-media://'+m.id)),alt:'',mime:m.mime}))],settings,[]);
  return validity===true?null:'BTTY_PROVIDER_MEDIA_INVALID';
 }};
}
