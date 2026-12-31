import { BadRequestException } from '@nestjs/common';
import { fork } from 'node:child_process';
import { open, stat } from 'node:fs/promises';
import sharp from 'sharp';
import type { MediaInspectionRequest } from './media-inspection.worker';
import { TelegramMedia } from '@gitroom/helpers/utils/telegram-plan';

const { fileTypeFromBuffer } = require('file-type');
const fail = (code:string) => new BadRequestException({code});
const inspectionTimeout = 12_000;
let running = 0;

// Only the worker sees the untrusted document/container. No application
// credentials or inherited runtime flags are passed to it.
async function inspectContainer(file:string, mime:string, error:string): Promise<Partial<TelegramMedia>> {
  if (running>=2) throw fail('BTTY_MEDIA_VALIDATION_BUSY');
  running++;
  try {
    return await new Promise((resolve,reject)=>{
      const child=fork(require.resolve('./media-inspection.worker'),[],{
        env:{}, execArgv:['--max-old-space-size=192','--max-semi-space-size=4'],
        stdio:['ignore','ignore','ignore','ipc'],
      });
      const timer=setTimeout(()=>{
        child.kill('SIGKILL');
        reject(fail('BTTY_MEDIA_VALIDATION_TIMEOUT'));
      },inspectionTimeout);
      child.on('message',(message:any)=>{
        if (message?.info) resolve(message.info);
      });
      child.once('error',()=>reject(fail(error)));
      child.once('exit',()=>{
        clearTimeout(timer);
        reject(fail(error));
      });
      const request: MediaInspectionRequest = {file,mime};
      child.send(request);
    });
  } finally {
    running--;
  }
}

export async function inspectMedia(file:string, mime:string): Promise<TelegramMedia> {
  const {size} = await stat(file);
  const image = mime.startsWith('image/');
  const error = image ? 'BTTY_INVALID_IMAGE' : mime==='application/pdf' ? 'BTTY_INVALID_PDF'
    : mime.startsWith('audio/') ? 'BTTY_INVALID_AUDIO'
    : mime==='application/zip' ? 'BTTY_INVALID_ARCHIVE' : 'BTTY_INVALID_VIDEO';
  if (!size || size > (image ? 30 : mime==='video/mp4' ? 1024 : 50)*1024**2) throw fail('BTTY_MEDIA_TYPE_OR_SIZE');
  const handle=await open(file,'r');
  try {
    const header=Buffer.alloc(8192);
    const {bytesRead}=await handle.read(header,0,header.length,0);
    const actual=await fileTypeFromBuffer(header.subarray(0,bytesRead)).catch(():undefined=>undefined);
    const detected = actual?.mime==='audio/x-m4a' ? 'audio/mp4'
      : actual?.mime==='audio/ogg; codecs=opus' ? 'audio/ogg' : actual?.mime;
    if (detected!==mime) throw fail(error);
  } finally {
    await handle.close();
  }
  if (!image) return {mime,byteSize:size,...await inspectContainer(file,mime,error)};
  if(running>=2) throw fail('BTTY_MEDIA_VALIDATION_BUSY');
  running++;
  try {
    const decoder=sharp(file,{failOn:'warning', limitInputPixels:40_000_000, sequentialRead:true, animated:mime==='image/gif'});
    const {width,height,pages,orientation}=await decoder.metadata();
    if (!width || !height || orientation && (orientation<1 || orientation>8)) throw fail(error);
    // Force decoding of the actual pixel data rather than just reading the header.
    await decoder.timeout({seconds:8}).stats();
    const rotated=orientation && orientation>=5;
    const frameHeight= mime==='image/gif' && pages && pages>1 ? height/pages : height;
    if (!Number.isInteger(frameHeight)) throw fail(error);
    return {mime,byteSize:size,width:rotated?frameHeight:width,height:rotated?width:frameHeight, animated:(pages||1)>1};
  } catch {
    throw fail(error);
  } finally {
    running--;
  }
}
