import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { BttyReviewService } from '@btty/delivery/review.service';
import { BttyDeliveryService } from '@btty/delivery/delivery.service';
import { parse,pageSchema } from '@btty/cases/contracts';
import { BttySessionGuard } from './session.guard';
const uuid=(id:string)=>parse(z.string().uuid(),id);
@Controller('/btty/v1')
@UseGuards(BttySessionGuard)
export class BttyDeliveryController {
  constructor(private readonly review:BttyReviewService,private readonly delivery:BttyDeliveryService) {}
  @Patch('/cases/:caseId/publications/:id/target') configure(@Req() r:any,@Param('caseId') c:string,@Param('id') id:string,@Body() b:unknown){return this.review.configure(r.org.id,r.user.id,uuid(c),uuid(id),b);}
  @Patch('/content/:contentId/publications/:id/target') configureContent(@Req() r:any,@Param('contentId') c:string,@Param('id') id:string,@Body() b:unknown){return this.review.configureContent(r.org.id,r.user.id,uuid(c),uuid(id),b);}
  @Get('/content/:id/delivery-history') contentHistory(@Req() r:any,@Param('id') id:string,@Query() q:unknown){const p=parse(pageSchema,q);return this.delivery.contentHistory(r.org.id,r.user.id,uuid(id),p.limit,p.offset);}
  @Post('/review/preview') preview(@Req() r:any,@Body() b:unknown){return this.review.preview(r.org.id,r.user.id,b);}
  @Post('/review/confirm') confirm(@Req() r:any,@Body() b:unknown){return this.review.confirm(r.org.id,r.user.id,b);}
  @Get('/publications/:id/review-history') history(@Req() r:any,@Param('id') id:string,@Query() q:unknown){const p=parse(pageSchema,q);return this.review.history(r.org.id,uuid(id),p.limit,p.offset);}
  @Post('/dispatch/confirm') dispatch(@Req() r:any,@Body() b:unknown){return this.delivery.confirm(r.org.id,r.user.id,b);}
  @Post('/dispatch/telegram/confirm') telegram(@Req() r:any,@Body() b:unknown){return this.delivery.confirm(r.org.id,r.user.id,b,true);}
  @Get('/publications/:id/dispatches') commands(@Req() r:any,@Param('id') id:string,@Query() q:unknown){const p=parse(pageSchema,q);return this.delivery.list(r.org.id,uuid(id),p.limit,p.offset);}
  @Get('/dispatch/:id') get(@Req() r:any,@Param('id') id:string){return this.delivery.command(r.org.id,uuid(id));}
  @Post('/dispatch/:id/cancel') cancel(@Req() r:any,@Param('id') id:string,@Body() b:unknown){return this.delivery.action(r.org.id,r.user.id,uuid(id),b,'CANCEL');}
  @Post('/dispatch/:id/publish-now') publishNow(@Req() r:any,@Param('id') id:string,@Body() b:unknown){return this.delivery.action(r.org.id,r.user.id,uuid(id),b,'PUBLISH_NOW');}
  @Post('/dispatch/:id/reschedule') reschedule(@Req() r:any,@Param('id') id:string,@Body() b:unknown){return this.delivery.action(r.org.id,r.user.id,uuid(id),b,'RESCHEDULE');}
  @Post('/dispatch/:id/retry') retry(@Req() r:any,@Param('id') id:string,@Body() b:unknown){return this.delivery.action(r.org.id,r.user.id,uuid(id),b,'RETRY');}
}
