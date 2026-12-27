import { Injectable } from '@nestjs/common';
import type { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
// No social SDK, token, HTTP, fetch or native publishing-policy exception.
@Injectable()
export class BttyFakeProvider {
  readonly calls = new Map<string,number>();
  readonly effects = new Map<string,number>();
  async remove(command:{id:string;mode:string;recipientKey:string},externalId:string) {
    if(command.mode!=='FAKE' || !command.recipientKey.startsWith('fake:') || externalId!=='fake:'+command.id)
      throw new Error('BTTY_FAKE_ONLY');
    this.effects.delete(command.id);
  }
  async send(command:any,attempt:any,target:any,post?:ReturnType<typeof formatSocialPost>) {
    if (command.mode!=='FAKE' || target.mode!=='FAKE' || !target.recipientKey.startsWith('fake:')) throw new Error('BTTY_FAKE_ONLY');
    if(post && post.format==='text' && post.message!==post.text)throw new Error('BTTY_INVALID_PLAIN_TEXT');
    this.calls.set(command.id,(this.calls.get(command.id)||0)+1);
    if (target.simulation==='safe_error' || target.simulation==='reject_once' && attempt.number===1) return {outcome:'FAILED_SAFE' as const,errorCode:'FAKE_REJECTED',retryStatus:'SAFE_TO_RETRY'};
    if (target.simulation==='timeout_before') return {outcome:'UNKNOWN' as const,errorCode:'FAKE_TIMEOUT',retryStatus:'RECONCILE_REQUIRED'};
    if (target.simulation==='slow_success') await new Promise(resolve=>setTimeout(resolve,200));
    this.effects.set(command.id,(this.effects.get(command.id)||0)+1);
    if (target.simulation==='timeout_after') return {outcome:'UNKNOWN' as const,errorCode:'FAKE_TIMEOUT',retryStatus:'RECONCILE_REQUIRED'};
    return {outcome:'SENT' as const,externalId:'fake:'+command.id,remoteUrl:'https://btty-fake.invalid/publications/'+command.id,retryStatus:'NONE'};
  }
}
