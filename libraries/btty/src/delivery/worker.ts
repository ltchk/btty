import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BttyDeliveryService } from './delivery.service';
@Injectable()
export class BttyFakeDispatchWorker implements OnModuleInit,OnModuleDestroy {
  private timer?:ReturnType<typeof setInterval>;private running=false;private readonly log=new Logger('BttyFakeDispatchWorker');
  constructor(private readonly delivery:BttyDeliveryService) {}
  onModuleInit(){this.timer=setInterval(()=>void this.tick(),500);this.timer.unref();}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
  private async tick(){if(this.running)return;this.running=true;try{await this.delivery.pump();}catch{this.log.warn('Fake dispatch check failed; commands remain fail-closed.');}finally{this.running=false;}}
}
