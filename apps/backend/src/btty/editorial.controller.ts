import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res, StreamableFile, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { BttyEditorialService } from '@btty/editorial/editorial.service';
import { BttyAssetsService } from '@btty/editorial/assets.service';
import { platforms } from '@btty/editorial/platforms';
import { pageSchema, parse } from '@btty/cases/contracts';
import { expectedSchema } from '@btty/editorial/contracts';
import { BttySessionGuard } from './session.guard';
const uuid = (id: string) => parse(z.string().uuid(), id);

@Controller('/btty/v1')
@UseGuards(BttySessionGuard)
export class BttyEditorialController {
  constructor(private readonly service: BttyEditorialService, private readonly assets: BttyAssetsService) {}
  @Get('/platforms') platforms() { return platforms(); }
  @Post('/imports') import(@Req() r: any, @Body() b: unknown) { return this.service.import(r.org.id, r.user.id, b); }
  @Get('/cases/:caseId/publications') list(@Req() r: any, @Param('caseId') c: string) { return this.service.list(r.org.id, uuid(c)); }
  @Post('/cases/:caseId/publications') create(@Req() r: any, @Param('caseId') c: string, @Body() b: unknown) { return this.service.create(r.org.id, r.user.id, uuid(c), b); }
  @Get('/cases/:caseId/publications/:id') get(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string) { return this.service.get(r.org.id, uuid(c), uuid(id)); }
  @Patch('/cases/:caseId/publications/:id') edit(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Body() b: unknown) { return this.service.edit(r.org.id, r.user.id, uuid(c), uuid(id), b); }
  @Post('/cases/:caseId/publications/:id/restore') restore(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Body() b: unknown) { return this.service.edit(r.org.id, r.user.id, uuid(c), uuid(id), b, true); }
  @Get('/cases/:caseId/publications/:id/history') history(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Query() q: unknown) { const p = parse(pageSchema,q); return this.service.history(r.org.id, uuid(c), uuid(id), p.limit, p.offset); }
  @Post('/cases/:caseId/publications/:id/sync-jobs') start(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Body() b: unknown) { return this.service.startSync(r.org.id, r.user.id, uuid(c), uuid(id), b); }
  @Get('/cases/:caseId/publications/:id/sync-jobs') jobs(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Query() q: unknown) { const p = parse(pageSchema,q); return this.service.jobs(r.org.id, uuid(c), uuid(id), p.limit, p.offset); }
  @Get('/cases/:caseId/publications/:id/sync-jobs/:jobId') job(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Param('jobId') j: string) { return this.service.job(r.org.id, uuid(c), uuid(id), uuid(j)); }
  @Post('/cases/:caseId/publications/:id/sync-jobs/:jobId/result') finish(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Param('jobId') j: string, @Body() b: unknown) { return this.service.finishSync(r.org.id, r.user.id, uuid(c), uuid(id), uuid(j), b); }
  @Post('/cases/:caseId/publications/:id/postiz-link') bind(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Body() b: unknown) { return this.service.bind(r.org.id, r.user.id, uuid(c), uuid(id), b); }
  @Get('/cases/:caseId/publications/:id/postiz-link') link(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string) { return this.service.link(r.org.id, uuid(c), uuid(id)); }
  @Get('/cases/:caseId/assets') listAssets(@Req() r: any, @Param('caseId') c: string) { return this.assets.list(r.org.id, uuid(c)); }
  @Post('/cases/:caseId/assets') register(@Req() r: any, @Param('caseId') c: string, @Body() b: unknown) { return this.assets.register(r.org.id, r.user.id, uuid(c), b); }
  @Post('/cases/:caseId/assets/:id/archive') archive(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Body() b: unknown) { return this.assets.archive(r.org.id, uuid(c), uuid(id), parse(expectedSchema,b).expectedVersion); }
  @Get('/cases/:caseId/asset-versions/:id/download') async download(@Req() r: any, @Param('caseId') c: string, @Param('id') id: string, @Res({passthrough:true}) res: any) {
    const f = await this.assets.download(r.org.id, uuid(c), uuid(id));
    res.set({ 'Content-Type': f.mime, 'Content-Length': f.size, 'Content-Disposition': 'attachment; filename="'+f.filename+'"', 'X-Content-Type-Options':'nosniff', 'Cache-Control':'private, no-store', 'ETag':'"'+f.sha256+'"' });
    return new StreamableFile(f.stream);
  }
}
