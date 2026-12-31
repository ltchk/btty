import { open, readFile, stat } from 'node:fs/promises';
import { EncodedPacketSink, StreamSource, Input, MP4 } from 'mediabunny';

async function pdf(file: string) {
  // PDF.js can recover damaged cross-reference tables. Require a real trailer
  // before parsing, and read every page's operator list without executing JS.
  const bytes = await readFile(file);
  const end = bytes.subarray(-4096).toString('latin1');
  const trailer = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(end);
  if (!trailer || !/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(bytes.toString('latin1',0,12))) throw Error();
  const offset = Number(trailer[1]);
  if (!Number.isSafeInteger(offset) || offset < 1 || offset >= bytes.length ||
      !/^(?:xref\s|\d+\s+\d+\s+obj\b)/.test(bytes.toString('latin1',offset,offset+64))) throw Error();
  const { getDocument } = require('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({data:new Uint8Array(bytes), stopAtErrors:true, isEvalSupported:false,
    disableFontFace:true, useSystemFonts:false, useWorkerFetch:false, maxImageSize:25_000_000,
    isOffscreenCanvasSupported:false, isImageDecoderSupported:false, verbosity:0});
  try {
    const doc = await task.promise;
    if (!doc.numPages || doc.numPages > 1000) throw Error();
    for (let n=1; n<=doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [x,y,w,h] = page.view;
      if (!page.view.every(Number.isFinite) || w<=x || h<=y) throw Error();
      await page.getOperatorList();
      page.cleanup();
    }
    return {pages:doc.numPages};
  } finally {
    await task.destroy();
  }
}

// Check the outer boxes independently of the demuxer's recovery logic.
// An incomplete mdat or a missing moov must fail even with a valid ftyp.
async function boxes(file:string, size:number) {
  const handle = await open(file,'r');
  const types = new Set<string>();
  try {
    for (let offset=0, count=0; offset<size;) {
      if (++count>10000) throw Error();
      const head = Buffer.alloc(16);
      const {bytesRead} = await handle.read(head,0,16,offset);
      if (bytesRead<8) throw Error();
      let length = head.readUInt32BE();
      const header = length===1 ? 16 : 8;
      if (length===1) {
        if (bytesRead<16) throw Error();
        length=Number(head.readBigUInt64BE(8));
      }
      if (!length) length=size-offset;
      if (!Number.isSafeInteger(length) || length<header || offset+length>size) throw Error();
      const type=head.toString('latin1',4,8);
      if (type==='mdat' && length===header) throw Error();
      types.add(type);
      offset+=length;
    }
  } finally {
    await handle.close();
  }
  if (!types.has('ftyp') || !types.has('moov') || !types.has('mdat')) throw Error();
}

async function video(file:string) {
  const {size} = await stat(file);
  await boxes(file,size);
  const handle = await open(file,'r');
  const source = new StreamSource({
    getSize:()=>size, maxCacheSize:8*1024**2, prefetchProfile:'fileSystem',
    async read(start,end) {
      if (end>size || end-start>32*1024**2) throw Error();
      const buffer=Buffer.alloc(end-start);
      const {bytesRead}=await handle.read(buffer,0,buffer.length,start);
      if (bytesRead!==buffer.length) throw Error();
      return buffer;
    },
  });
  const input = new Input({formats:[MP4], source});
  try {
    const track = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    if (!track?.codec || (audio && !audio.codec) || !track.codedWidth || !track.codedHeight ||
        track.codedWidth*track.codedHeight>64_000_000) throw Error();
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration<=0) throw Error();
    for (const stream of [track, audio]) {
      if (!stream) continue;
      const config = await stream.getDecoderConfig();
      if (!config || !config.codec) throw Error();
      const sink = new EncodedPacketSink(stream);
      let count=0, total=0;
      for await (const packet of sink.packets()) {
        if (++count>500000 || !packet.data.length || !Number.isFinite(packet.timestamp) ||
            !Number.isFinite(packet.duration) || packet.duration<0) throw Error();
        total+=packet.data.length;
        if (total>size) throw Error();
      }
      if (!count) throw Error();
    }
    return {width:track.displayWidth,height:track.displayHeight,duration,
      codec:track.codec,audioCodec:audio?.codec || null};
  } finally {
    input.dispose();
    await handle.close();
  }
}

export type MediaInspectionRequest = {file:string; mime:string};

if (process.send) {
  process.once('message', async ({file,mime}:MediaInspectionRequest)=>{
    try {
      const info = mime==='application/pdf' ? await pdf(file) : await video(file);
      process.send!({info},()=>process.exit(0));
    } catch {
      process.exit(1);
    }
  });
}
