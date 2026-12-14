import { Injectable } from '@nestjs/common';
@Injectable()
export class BttyDeliveryClock { now(): Date { return new Date(); } }
