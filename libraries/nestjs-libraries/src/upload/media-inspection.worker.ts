import { open, readFile, stat } from 'node:fs/promises';
import { EncodedPacketSink, StreamSource, Input, MP4, QTFF, MP3, OGG, FLAC, WAVE } from 'mediabunny';
import sharp from 'sharp';
const {crc32} = require('node:zlib');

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

const audioFormats = {
  'audio/mpeg': MP3, 'audio/mp4': MP4, 'audio/ogg': OGG, 'audio/flac': FLAC, 'audio/wav': WAVE,
};

async function audioMetadata(input:Input, mime:string) {
  const tags = await input.getMetadataTags();
  const clean = (value?:string)=>{
    if (!value) return;
    // RIFF INFO tags have no encoding flag. Accept UTF-8 only when it round-trips.
    if (mime==='audio/wav' && !/[^\x00-\xff]/.test(value)) {
      const raw=Buffer.from(value,'latin1');
      if (require('node:buffer').isUtf8(raw)) value=raw.toString('utf8');
    }
    return value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,128);
  };
  const title=clean(tags.title), performer=clean(tags.artist);
  const image=tags.images?.find(i=>i.kind==='coverFront') || tags.images?.[0];
  let artwork:string|undefined;
  if (image && image.data.byteLength<=2*1024**2 && ['image/jpeg','image/png'].includes(image.mimeType)) {
    const data=await sharp(image.data,{limitInputPixels:8_000_000,failOn:'warning'})
      .resize(160,160,{fit:'inside',withoutEnlargement:true}).jpeg().toBuffer().catch(()=>null);
    if(data) artwork='data:image/jpeg;base64,'+data.toString('base64');
  }
  return {title,performer,artwork};
}

async function container(file:string,mime:string) {
  const {size} = await stat(file);
  const audioFormat=audioFormats[mime as keyof typeof audioFormats];
  if (mime==='video/mp4' || mime==='video/quicktime' || mime==='audio/mp4') await boxes(file,size);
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
  const input = new Input({formats:[audioFormat || (mime==='video/quicktime' ? QTFF : MP4)], source});
  try {
    const track = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    if (audio && (!audio.codec || !Number.isFinite(audio.sampleRate) || audio.sampleRate<=0 ||
      !Number.isInteger(audio.numberOfChannels) || audio.numberOfChannels<=0)) throw Error();
    if (audioFormat) {
      if (!audio || track || audio.codec!=='mp3' && mime==='audio/mpeg' ||
        audio.codec!=='opus' && mime==='audio/ogg' || audio.codec!=='flac' && mime==='audio/flac') throw Error();
    } else if (!track?.codec || !track.codedWidth || !track.codedHeight ||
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
    if (!track) return {duration,codec:audio!.codec,...await audioMetadata(input,mime)};
    return {width:track.displayWidth,height:track.displayHeight,duration,
      codec:track.codec,audioCodec:audio?.codec || null};
  } finally {
    input.dispose();
    await handle.close();
  }
}

// Validate the archive without writing any files. Bound inflated data as well as input.
async function archive(file:string) {
  const zip = await require('yauzl').openPromise(file,{lazyEntries:true,autoClose:false,validateEntrySizes:true});
  let unpacked=0;
  try {
    if (!zip.entryCount || zip.entryCount>2000) throw Error();
    for await (const entry of zip.eachEntry()) {
      if (!entry.canDecodeFileData() || (entry.externalFileAttributes>>>28)===10) throw Error();
      unpacked+=entry.uncompressedSize;
      if (unpacked>128*1024**2) throw Error();
      const stream=await zip.openReadStreamPromise(entry);
      let crc=0;
      for await (const chunk of stream) crc=crc32(chunk,crc);
      if (crc!==entry.crc32) throw Error();
    }
    return {entries:zip.entryCount};
  } finally {
    zip.close();
  }
}

export type MediaInspectionRequest = {file:string; mime:string};

if (process.send) {
  process.once('message', async ({file,mime}:MediaInspectionRequest)=>{
    try {
      const info = mime==='application/pdf' ? await pdf(file) : mime==='application/zip' ? await archive(file) : await container(file,mime);
      process.send!({info},()=>process.exit(0));
    } catch {
      process.exit(1);
    }
  });
}
