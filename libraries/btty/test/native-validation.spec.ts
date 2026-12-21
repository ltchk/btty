import { nativeProviderMetadata } from '../src/content/native-validation';
import { writeFileSync,mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
describe('offline native publishing validation',()=>{
 it('reuses the native validator with dimensions of the bound immutable file only',async()=>{
  const file=path.join(mkdtempSync(path.join(tmpdir(),'btty-validator-')),'image');
  writeFileSync(file,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64'));
  const remoteRead=jest.fn(()=>{throw new Error('Remote reads forbidden');}),provider={identifier:'synthetic',scopes:[],getImageDimensions:remoteRead,async checkValidity([items]:any){const d=await this.getImageDimensions(items[0].path);return d.width===1&&d.height===1;}};
  const meta=nativeProviderMetadata(provider)!;expect(await meta.validate({body:'Text'},[{id:'immutable-1',mime:'image/png',byteSize:67,localPath:file}])).toBeNull();expect(remoteRead).not.toHaveBeenCalled();expect(provider.getImageDimensions).toBe(remoteRead);
 });
 it('does not resolve an unbound remote path and preserves provider failures',async()=>{
  const provider={identifier:'synthetic',scopes:[],async checkValidity(){await this.getImageDimensions('https://outside.invalid/image');return true;},getImageDimensions:jest.fn()};
  await expect(nativeProviderMetadata(provider)!.validate({body:'Text'},[])).rejects.toThrow('Unbound media');expect(provider.getImageDimensions).not.toHaveBeenCalled();
  expect(await nativeProviderMetadata({identifier:'synthetic',maxLength:()=>3,checkValidity:async()=>true})!.validate({body:'Too long'},[])).toBe('BTTY_PROVIDER_TEXT_LIMIT');
  expect(await nativeProviderMetadata({identifier:'synthetic',checkValidity:async()=>false})!.validate({body:'Text'},[])).toBe('BTTY_PROVIDER_MEDIA_INVALID');
 });
});
