import { parseFragment } from 'parse5';

export interface SocialPostNode {
  nodeName: string;
  tagName?: string;
  value?: string;
  attrs?: ReadonlyArray<{ name: string; value: string }>;
  childNodes?: readonly SocialPostNode[];
  source?: Text;
}

type Run = { node: Text; start: number; end: number };
type Piece = { text: string; html: string; runs: Run[] };

const ignored = new Set(['script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'svg', 'img']);
const blocks = new Set(['p', 'div', 'section', 'article', 'blockquote', 'pre', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const platforms = new Set(['telegram', 'max', 'vk', 'vkontakte', 'instagram', 'instagram-standalone',
  'threads', 'youtube', 'tiktok', 'tiktok-business', 'ok', 'odnoklassniki', 'wordpress']);
const inlineTags: Record<string, string> = {
  b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', del: 's', code: 'code',
};

export function tableCellColors(backgroundColor?: string): { backgroundColor?: string; color?: string } {
  if (!backgroundColor || !/^#[0-9a-f]{6}$/i.test(backgroundColor)) return {};
  const [red, green, blue] = [1, 3, 5].map(offset => {
    const channel = parseInt(backgroundColor.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return { backgroundColor, color: luminance > 0.179 ? '#000000' : '#ffffff' };
}

export function supportsSocialPostLayout(platform: string) {
  return platforms.has(platform);
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function combine(parts: Piece[], separator = ''): Piece {
  const result: Piece = { text: '', html: '', runs: [] };
  for (const part of parts) {
    if (separator && result.text && part.text) {
      // A trailing <br> already supplies one of the block's line breaks.
      const before = result.text.endsWith('\n\n') ? 2 : result.text.endsWith('\n') ? 1 : 0;
      const after = part.text.startsWith('\n\n') ? 2 : part.text.startsWith('\n') ? 1 : 0;
      const gap = separator.slice(before + after);
      result.text += gap;
      result.html += gap;
    }
    const offset = result.text.length;
    result.text += part.text;
    result.html += part.html;
    for (const run of part.runs) {
      result.runs.push({ node: run.node, start: run.start + offset, end: run.end + offset });
    }
  }
  return result;
}

function wrap(part: Piece, tag: string, attrs = ''): Piece {
  return { ...part, html: '<' + tag + attrs + '>' + part.html + '</' + tag + '>' };
}

function attribute(node: SocialPostNode, name: string) {
  return node.attrs?.find(attr => attr.name === name)?.value;
}

// Source nodes are optional. The editor uses them to locate the first excess
// character after inserted separators and list markers, without changing DOM.
export function layoutSocialPost(nodes: readonly SocialPostNode[], platform: string) {
  const wordpress = platform === 'wordpress';
  const telegram = platform === 'telegram';
  const rich = telegram || wordpress || platform === 'max';

  function inline(node: SocialPostNode, withinCode = false): Piece {
    const tag = node.tagName || '';
    if (node.nodeName === '#text') {
      const text = telegram ? node.value || '' : (node.value || '').replace(/\u00a0/g, ' ');
      return { text, html: escapeHtml(text), runs: node.source && text ? [{ node: node.source, start: 0, end: text.length }] : [] };
    }
    if (tag === 'br') return { text: '\n', html: wordpress ? '<br>' : '\n', runs: [] };
    if (ignored.has(tag) || !node.childNodes) return { text: '', html: '', runs: [] };
    const part = combine(node.childNodes.map(child => inline(child, withinCode || tag === 'code')));
    if (!part.text || withinCode) return part;
    if (tag === 'a') {
      const url = attribute(node, 'href') || '';
      if (!/^(https?:\/\/|mailto:)[^\s<>"']+$/i.test(url)) return part;
      if (rich) return wrap(part, 'a', ' href="' + escapeHtml(url) + '"');
      // Keep the destination available on networks with text-only captions.
      if (part.text !== url) return combine([part, { text: ' ' + url, html: '', runs: [] }]);
    }
    if (!rich) return part;
    if (telegram && (tag === 'tg-spoiler' || tag === 'span' && attribute(node, 'data-btty-spoiler') !== undefined)) {
      return wrap(part, 'tg-spoiler');
    }
    const mark = inlineTags[tag];
    return mark ? wrap(part, mark) : part;
  }

  function list(node: SocialPostNode, depth = 0): Piece {
    const ordered = node.tagName === 'ol';
    const rawStart = attribute(node, 'start') || '';
    const start = /^-?\d+$/.test(rawStart) && Number.isSafeInteger(Number(rawStart)) ? Number(rawStart) : 1;
    const items: Piece[] = [];
    for (const child of node.childNodes || []) {
      if (child.tagName !== 'li') continue;
      const nodes = child.childNodes || [];
      const parts: Piece[] = [];
      let line: Piece[] = [];
      function flush() {
        const value = combine(line);
        if (value.text.trim()) parts.push(value);
        line = [];
      }
      for (const n of nodes) {
        if (telegram && (n.tagName === 'ol' || n.tagName === 'ul')) {
          flush();
          parts.push(list(n, depth + 1));
        } else line.push(inline(n));
      }
      flush();
      const item = combine(parts, '\n');
      if (!item.text.trim()) continue;
      const prefix = '  '.repeat(depth) + (ordered ? (start + items.length) + '. ' : '• ');
      const row = combine([{ text: prefix, html: wordpress ? '' : prefix, runs: [] }, item]);
      items.push(wordpress ? wrap(row, 'li') : row);
    }
    const result = combine(items, '\n');
    return wordpress ? wrap(result, ordered ? 'ol' : 'ul', ordered && start !== 1 ? ' start="' + start + '"' : '') : result;
  }

  // Article-only blocks are encoded in canonical HTML. Reconstruct the
  // permitted markup instead of forwarding arbitrary classes or attributes.
  function wordpressBlock(node:SocialPostNode,kind:string):Piece {
    const children=node.childNodes||[];
    const empty:Piece={text:'',html:'',runs:[]};
    if(kind==='delimiter'&&node.tagName==='hr') return {...empty,html:'<hr>'};
    if(kind==='checklist'&&node.tagName==='ul') {
      const rows=children.filter(n=>n.tagName==='li').map(n=>wrap(inline(n),'li'));
      return wrap(combine(rows,'\n'),'ul',' class="btty-article-checklist"');
    }
    if(kind==='table'&&node.tagName==='table') {
      const rows=children.filter(n=>n.tagName==='tbody').flatMap(n=>n.childNodes||[])
        .filter(row=>row.tagName==='tr').map(row=>wrap(combine((row.childNodes||[])
          .filter(cell=>cell.tagName==='th'||cell.tagName==='td')
          .map(cell=>{
            const attrs=['colspan','rowspan'].map(name=>{
              const span=Number(attribute(cell,name));
              return Number.isInteger(span)&&span>1&&span<=1000?' '+name+'="'+span+'"':'';
            }).join('');
            const classes=(attribute(cell,'class')??'').split(/\s+/);
            const horizontal=classes.find(name=>/^has-text-align-(left|center|right)$/.test(name));
            const vertical=classes.find(name=>/^has-vertical-align-(top|middle|bottom)$/.test(name));
            const background=classes.find(name=>/^btty-cell-bg-[0-9a-f]{6}$/i.test(name));
            const colors=tableCellColors(background&&'#'+background.slice('btty-cell-bg-'.length));
            const names=[horizontal,vertical,background].filter(Boolean).join(' ');
            const rules=[
              horizontal&&'text-align:'+horizontal.slice('has-text-align-'.length),
              vertical&&'vertical-align:'+vertical.slice('has-vertical-align-'.length),
              colors.backgroundColor&&'background-color:'+colors.backgroundColor,
              colors.color&&'color:'+colors.color,
            ].filter(Boolean).join(';');
            const style=names?' class="'+names+'" style="'+rules+'"':'';
            return wrap(inline(cell),cell.tagName!,attrs+style);
          }),'\t'),'tr'));
      return wrap(wrap(wrap(combine(rows,'\n'),'tbody'),'table'),'figure',' class="wp-block-table"');
    }
    if(node.tagName!=='p')return empty;
    if(kind==='file'){
      const link=children.find(n=>n.tagName==='a');
      const id=link&&attribute(link,'data-btty-asset-version');
      if(id&&/^[a-f0-9-]{36}$/i.test(id)&&attribute(link!,'href')==='https://btty-assets.invalid/'+id){
        const label=combine((link!.childNodes||[]).map(child=>inline(child)));
        return wrap(wrap(label,'a',' href="https://btty-assets.invalid/'+id+'" data-btty-asset-version="'+id+'" download'),'p',' class="wp-block-file"');
      }
      return wrap(inline(node),'p',' class="wp-block-file"');
    }
    const spans=children.filter(n=>n.tagName==='span');
    if(kind==='spoiler'&&spans.length===2) {
      return wrap(combine([wrap(inline(spans[0]),'summary'),inline(spans[1])],'\n'),'details');
    }
    if(kind!=='gallery')return empty;
    const classes=(attribute(node,'class')||'').split(/\s+/);
    const background=classes.find(c=>/^btty-bg-(gray|cream|blue|dark)$/.test(c));
    const colors:Record<string,string>={'btty-bg-gray':'#e2e5e9','btty-bg-cream':'#f6ebd0','btty-bg-blue':'#d5ecff','btty-bg-dark':'#20252c'};
    const style=[background?'background-color:'+colors[background]+';padding:18px':'',
      classes.includes('btty-border')?'border:1px solid #9aa4af':''].filter(Boolean).join(';');
    const images=children.flatMap((child,index)=>{
      if(child.tagName!=='img'&&child.tagName!=='a')return [];
      const id=attribute(child,'data-btty-asset-version')||'';
      const url='https://btty-assets.invalid/'+id;
      if(!/^[a-f0-9-]{36}$/i.test(id)||attribute(child,child.tagName==='img'?'src':'href')!==url)return [];
      const attrs=' src="'+url+'" data-btty-asset-version="'+id+'"';
      const alt=escapeHtml(attribute(child,'alt')||'');
      const title=attribute(child,'title');
      const image=child.tagName==='img'?'<img'+attrs+' alt="'+alt+'"'+(title?' title="'+escapeHtml(title)+'"':'')+
        (classes.includes('btty-stretch')?' style="width:100%"':'')+'>':'<video controls preload="metadata"'+attrs+'></video>';
      const caption=spans[index+1] && inline(spans[index+1]);
      return [image+(caption?.text?wrap(caption,'figcaption').html:'')];
    });
    if(!images.length)return empty;
    const caption=spans.length?inline(spans[0]):empty;
    const body=images.length===1?images[0]:images.map(img=>'<figure class="wp-block-image">'+img+'</figure>').join('');
    const gallery=images.length>1?'wp-block-gallery has-nested-images':'wp-block-image';
    return wrap({...caption,html:body+(caption.text?wrap(caption,'figcaption').html:'')},'figure',
      ' class="'+gallery+'"'+(style?' style="'+style+'"':''));
  }

  const parts: Piece[] = [];
  let pending: Piece[] = [];
  const flush = () => {
    const part = combine(pending);
    if (part.text.trim()) parts.push(wordpress ? wrap(part, 'p') : part);
    pending = [];
  };
  for (const node of nodes) {
    const tag = node.tagName || '';
    const article=(attribute(node,'class')||'').match(/^btty-article-(gallery|table|checklist|file|spoiler|delimiter)(?:\s|$)/);
    if(article){
      flush();
      if(wordpress)parts.push(wordpressBlock(node,article[1]));
      continue;
    }
    if (!blocks.has(tag)) {
      pending.push(inline(node));
      continue;
    }
    flush();
    if (tag === 'ul' || tag === 'ol') {
      const part = list(node);
      if (part.text) parts.push(part);
      continue;
    }
    const part = combine((node.childNodes || []).map(child => inline(child, tag === 'pre')));
    if (!part.text.trim()) continue;
    if (wordpress) parts.push(wrap(part, tag === 'section' || tag === 'article' || tag === 'div' ? 'p' : tag));
    else if (rich && /^h[1-6]$/.test(tag)) parts.push(wrap(part, 'b'));
    else if (rich && (tag === 'pre' || tag === 'blockquote')) parts.push(wrap(part, tag));
    else parts.push(part);
  }
  flush();

  // A single paragraph gap, even if an old draft contains spacer blocks.
  const result = combine(parts, '\n\n');
  return { text: result.text, message: rich ? result.html : result.text, format: rich ? 'html' as const : 'text' as const, runs: result.runs };
}

export function formatSocialPost(body: string, format: string, platform: string) {
  if (format !== 'html') {
    const text = body.replace(/\n+$/, '');
    return { text, message: text, format: 'text' as const };
  }
  const { text, message, format: outputFormat } = layoutSocialPost(parseFragment(body).childNodes, platform);
  return { text, message, format: outputFormat };
}
