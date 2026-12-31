import { BadRequestException, HttpException, StreamableFile, Res, Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '@btty/cases/contracts';
import { BttyWorkspaceService } from '@btty/workspace/workspace.service';
import { BttyPostActions } from '@btty/content/post-actions.service';
import { linkMetadata, previewImage } from '@btty/link-preview/metadata';
import { BttySessionGuard } from './session.guard';
@Controller('/btty/v1')
@UseGuards(BttySessionGuard)
export class BttyWorkspaceController {
  constructor(private readonly workspace: BttyWorkspaceService, private readonly actions:BttyPostActions) {}
  @Post('/link-preview') async linkPreview(@Req() r:any,@Body() input:unknown) {
    const {url}=parse(z.object({url:z.string().url().max(2048)}).strict(),input);
    try{return await linkMetadata(r.org.id,url);}catch(error){
      if((error as Error).message==='RATE_LIMIT')throw new HttpException('Too many requests',429);
      throw new BadRequestException({code:'BTTY_LINK_PREVIEW_URL_INVALID'});
    }
  }
  @Get('/link-preview/images/:id') linkImage(@Req() r:any,@Param('id') id:string,@Res({passthrough:true}) res:any) {
    const image=previewImage(r.org.id,parse(z.string().uuid(),id));
    res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'});
    if(!image){res.status(404);return;}
    res.type('image/webp');return new StreamableFile(image);
  }
  @Get('/calendar') calendar(@Req() r: any, @Query() q: unknown) {
    return this.workspace.calendar(r.org.id, q);
  }
  @Get('/workspace') overview(@Req() r: any) {
    return this.workspace.overview(r.org.id);
  }
  @Get('/home') home(@Req() r: any) {
    return this.workspace.home(r.org.id);
  }
  @Post('/projects') createProject(
    @Req() r: any,
    @Headers('idempotency-key') key: unknown,
    @Body() input: unknown
  ) {
    const { name } = parse(z.object({ name: z.string().trim().min(1).max(72) }).strict(), input);
    return this.workspace.createProject(r.user.id, parse(z.string().uuid(), key), name);
  }
  @Get('/catalog/materials') materials(@Req() r:any,@Query() q:unknown){return this.workspace.materials(r.org.id,q);}
  @Get('/catalog/posts') posts(@Req() r:any,@Query() q:unknown){return this.workspace.posts(r.org.id,q);}
  @Post('/catalog/posts/action') changePost(@Req() r:any,@Body() data:unknown){
    return this.actions.change(r.org.id,r.user.id,data);
  }
  @Get('/catalog/posts/:id/metrics') metrics(@Req() r:any,@Param('id') id:string) {
    return this.actions.metrics(r.org.id,r.user.id,parse(z.string().uuid(),id));
  }
  @Get('/catalog/cases') cases(@Req() r: any, @Query() q: unknown) {
    return this.workspace.cases(r.org.id, q);
  }
  @Get('/catalog/publications') publications(
    @Req() r: any,
    @Query() q: unknown
  ) {
    return this.workspace.publications(r.org.id, q);
  }
  @Get('/cases/:id/workbench') workbench(
    @Req() r: any,
    @Param('id') id: string
  ) {
    return this.workspace.workbench(r.org.id, parse(z.string().uuid(), id));
  }
  @Get('/cases/:id/revisions/:revisionId') revision(
    @Req() r: any,
    @Param('id') id: string,
    @Param('revisionId') revisionId: string
  ) {
    return this.workspace.revision(
      r.org.id,
      parse(z.string().uuid(), id),
      parse(z.string().uuid(), revisionId)
    );
  }
  @Get('/cases/:id/asset-usage') usage(@Req() r: any, @Param('id') id: string) {
    return this.workspace.assetUsage(r.org.id, parse(z.string().uuid(), id));
  }
}
