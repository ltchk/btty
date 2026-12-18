import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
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
