import { Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '@btty/cases/contracts';
import { BttyWorkspaceService } from '@btty/workspace/workspace.service';
import { BttySessionGuard } from './session.guard';
@Controller('/btty/v1')
@UseGuards(BttySessionGuard)
export class BttyWorkspaceController {
  constructor(private readonly workspace: BttyWorkspaceService) {}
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
