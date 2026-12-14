import { Body, Controller, Get, Headers, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { BttyCasesService } from '@btty/cases/cases.service';
import { pageSchema, parse } from '@btty/cases/contracts';
import { BttySessionGuard, csrfFor } from './session.guard';
import { z } from 'zod';

@Controller('/btty/v1')
@UseGuards(BttySessionGuard)
export class BttyCasesController {
  constructor(private readonly cases: BttyCasesService) {}
  @Get('/session')
  session(@Req() req: any) { return { role: req.bttyRole, csrfToken: csrfFor(req) }; }
  @Get('/cases')
  list(@Req() req: any, @Query() query: unknown) {
    const page = parse(pageSchema, query); return this.cases.list(req.org.id, page.limit, page.offset);
  }
  @Post('/cases')
  create(@Req() req: any, @Headers('idempotency-key') key: unknown, @Body() body: unknown) {
    const safeKey = parse(z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/), key);
    return this.cases.create(req.org.id, req.user.id, safeKey, body);
  }
  @Get('/cases/:id')
  get(@Req() req: any, @Param('id') id: string) { return this.cases.get(req.org.id, parse(z.string().uuid(), id)); }
  @Patch('/cases/:id')
  update(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.cases.update(req.org.id, req.user.id, parse(z.string().uuid(), id), body);
  }
  @Get('/cases/:id/history')
  history(@Req() req: any, @Param('id') id: string, @Query() query: unknown) {
    const p = parse(pageSchema, query); return this.cases.history(req.org.id, parse(z.string().uuid(), id), p.limit, p.offset);
  }
  @Post('/cases/:id/restore')
  restore(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.cases.update(req.org.id, req.user.id, parse(z.string().uuid(), id), body, true);
  }
  @Get('/cases/:id/master')
  master(@Req() req: any, @Param('id') id: string) { return this.cases.master(req.org.id, parse(z.string().uuid(), id)); }
  @Patch('/cases/:id/master')
  saveMaster(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.cases.updateMaster(req.org.id, req.user.id, parse(z.string().uuid(), id), body);
  }
  @Get('/cases/:id/master/history')
  masterHistory(@Req() req: any, @Param('id') id: string, @Query() query: unknown) {
    const p = parse(pageSchema, query); return this.cases.history(req.org.id, parse(z.string().uuid(), id), p.limit, p.offset, true);
  }
  @Post('/cases/:id/master/restore')
  restoreMaster(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.cases.updateMaster(req.org.id, req.user.id, parse(z.string().uuid(), id), body, true);
  }
}
