import { Controller, Get, Param, Res, StreamableFile } from '@nestjs/common';
import { z } from 'zod';
import { BttyPostActions } from '@btty/content/post-actions.service';
import { parse } from '@btty/cases/contracts';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';

const uuid = (id:string) => parse(z.string().uuid(),id);
const escape = (text:string) => text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

@Controller('/btty-share')
export class BttySharedPostController {
  constructor(private readonly actions:BttyPostActions) {}

  @Get('/:id')
  async preview(@Param('id') id:string,@Res() res:any) {
    const post=await this.actions.shared(uuid(id));
    const text=post.format==='html' ? formatSocialPost(post.body,post.format,'telegram').text : post.body;
    const media=post.media.map(({id:asset,mime}: {id:string;mime:string})=>{
      const src='/api/btty-share/'+id+'/'+asset;
      return mime==='video/mp4' ? '<video controls playsinline src="'+src+'"></video>' : '<img alt="" src="'+src+'">';
    });
    res.set({
      'Content-Security-Policy':"default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      'Referrer-Policy':'no-referrer','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    });
    res.type('html').send(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
      <meta name="robots" content="noindex,nofollow"><title>Бэтти</title>
      <style>body{margin:28px auto;max-width:612px;padding:0 16px;font:14px/1.4 system-ui;color:#d1d6dc;background:#1b1e23}
      article{background:#262b31;padding:18px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}
      img,video{display:block;width:100%;margin-top:12px;border-radius:6px}</style>
      <article>${escape(text || post.title)}${media.join('')}</article></html>`);
  }

  @Get('/:id/:asset')
  async media(@Param('id') id:string,@Param('asset') asset:string,@Res({passthrough:true}) res:any) {
    const file=await this.actions.shared(uuid(id),uuid(asset));
    res.set({'Content-Type':file.mime,'Content-Length':String(file.size),'X-Content-Type-Options':'nosniff',
      'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
    return new StreamableFile(file.stream);
  }
}
