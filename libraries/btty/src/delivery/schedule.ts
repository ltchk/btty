import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import {DeliveryPlan} from './contracts';

dayjs.extend(utc);
dayjs.extend(timezone);

export type ScheduledEffect = {
  commandId:string;
  plan:DeliveryPlan;
  number:number;
  dueAt:string;
};

// Each occurrence is anchored to the first local date, including month ends.
export function nextEffect(commandId:string,plan:DeliveryPlan,number:number,now:Date):ScheduledEffect|undefined {
  if(plan.deleteAt && number===1) return {commandId,plan,number,dueAt:new Date(plan.deleteAt).toISOString()};
  const {repeat,at,timeZone}=plan;
  if(!repeat || !at || (repeat.count && number>repeat.count)) return;
  const wall=dayjs.utc(at.slice(0,19));
  const current=dayjs(now).tz(timeZone);
  const passed=dayjs.utc(current.format('YYYY-MM-DDTHH:mm:ss')).diff(wall,repeat.unit);
  // Skip missed dates after downtime instead of releasing a burst of posts.
  number=Math.max(number,Math.floor(passed/repeat.interval));
  for(;!repeat.count || number<=repeat.count;number++){
    const local=wall.add(number*repeat.interval,repeat.unit);
    if(!local.isValid() || local.year()>9999 || (repeat.until && local.format('YYYY-MM-DD')>repeat.until)) return;
    const value=local.format('YYYY-MM-DDTHH:mm:ss');
    const due=dayjs.tz(value,timeZone);
    if(due.valueOf()>now.getTime() && due.format('YYYY-MM-DDTHH:mm:ss')===value)
      return {commandId,plan,number,dueAt:due.toISOString()};
  }
}
