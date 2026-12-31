import { Body, Controller, Get, Headers, Param, Patch, Post, Query, Req, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { z } from 'zod';
import { BttyContentService } from '@btty/content/content.service';
import { quickPrompts } from '@btty/content/quick-commands';
import { BttyAssetsService } from '@btty/editorial/assets.service';
import { pageSchema,parse } from '@btty/cases/contracts';
import { BttySessionGuard } from './session.guard';
const uuid=(id:string)=>parse(z.string().uuid(),id);
const requestKey=(key:unknown)=>parse(z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/),key);
@Controller('/btty/v1/content')
@UseGuards(BttySessionGuard)
export class BttyContentController {
 constructor(private readonly content:BttyContentService,private readonly assets:BttyAssetsService){}
 @Get('/capabilities') capabilities(@Req() r:any){return this.content.accountCapabilities(r.org.id,r.user.id);}
 @Get('/quick-commands') quickCommands(@Req() r:any){return {scope:[r.org.id,r.user.id], prompts:quickPrompts};}
 @Post('/quick-command') quickCommand(@Req() r:any,@Body() b:unknown){return this.content.quickCommand(r.org.id,r.user.id,b);}
 @Get() list(@Req() r:any,@Query() q:unknown){return this.content.list(r.org.id,r.user.id,q);}
 @Post() create(@Req() r:any,@Headers('idempotency-key') key:unknown,@Body() b:unknown){return this.content.create(r.org.id,r.user.id,requestKey(key),b);}
 @Get('/:id') get(@Req() r:any,@Param('id') id:string){return this.content.get(r.org.id,r.user.id,uuid(id));}
 @Patch('/:id') patch(@Req() r:any,@Param('id') id:string,@Headers('idempotency-key') key:unknown,@Body() b:unknown){return this.content.patch(r.org.id,r.user.id,uuid(id),requestKey(key),b);}
 @Post('/:id/duplicate') duplicate(@Req() r:any,@Param('id') id:string,@Headers('idempotency-key') key:unknown,@Body() b:unknown){return this.content.duplicate(r.org.id,r.user.id,uuid(id),requestKey(key),b);}
 @Post('/:id/restore') restore(@Req() r:any,@Param('id') id:string,@Headers('idempotency-key') key:unknown,@Body() b:unknown){return this.content.restore(r.org.id,r.user.id,uuid(id),requestKey(key),b);}
 @Get('/:id/revisions/:revisionId') revision(@Req() r:any,@Param('id') id:string,@Param('revisionId') revisionId:string){return this.content.revisionView(r.org.id,r.user.id,uuid(id),uuid(revisionId));}
 @Get('/:id/history') history(@Req() r:any,@Param('id') id:string,@Query() q:unknown){const p=parse(pageSchema,q);return this.content.history(r.org.id,r.user.id,uuid(id),p.limit,p.offset);}
 @Get('/:id/assets') listAssets(@Req() r:any,@Param('id') id:string){return this.assets.listContent(r.org.id,r.user.id,uuid(id));}
 @Post('/:id/assets') registerAsset(@Req() r:any,@Param('id') id:string,@Body() b:unknown){return this.assets.registerContent(r.org.id,r.user.id,uuid(id),b);}
 @Post('/:id/article-pdf')
 @UseInterceptors(FileInterceptor('file',{storage:memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:0,parts:2}}))
 uploadPdf(@Req() r:any,@Param('id') id:string,@UploadedFile() file:Express.Multer.File){
   return this.assets.registerArticlePdf(r.org.id,r.user.id,uuid(id),file?.buffer);
 }
 @Post('/:id/post-document')
 @UseInterceptors(FileInterceptor('file',{storage:memoryStorage(),limits:{fileSize:50*1024*1024,files:1,fields:0,parts:2}}))
 uploadDocument(@Req() r:any,@Param('id') id:string,@UploadedFile() file:Express.Multer.File){
   return this.assets.registerPostDocument(r.org.id,r.user.id,uuid(id),file?.buffer,file?.originalname);
 }
 @Post('/:id/video-cover')
 @UseInterceptors(FileInterceptor('file',{storage:memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:0,parts:2}}))
 uploadCover(@Req() r:any,@Param('id') id:string,@UploadedFile() file:Express.Multer.File){
   return this.assets.registerVideoCover(r.org.id,r.user.id,uuid(id),file?.buffer);
 }
 @Get('/:id/asset-versions/:version/download') async download(@Req() r:any,@Param('id') id:string,@Param('version') v:string,@Res({passthrough:true}) res:any){
  const file=await this.assets.downloadContent(r.org.id,r.user.id,uuid(id),uuid(v));
  const name=file.originalName ? "; filename*=UTF-8''"+encodeURIComponent(file.originalName)
    .replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase()) : '';
  res.set({'Content-Type':file.mime,'Content-Length':file.size,'Content-Disposition':'attachment; filename="'+file.filename+'"'+name,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','ETag':'"'+file.sha256+'"'});return new StreamableFile(file.stream);
 }
}
